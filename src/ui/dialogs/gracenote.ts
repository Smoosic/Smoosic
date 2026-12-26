// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { reactive } from 'vue';
import { SuiDialogParams, InstallDialog } from './dialog';
import { replaceVueRoot, modalContainerId } from '../common';
import { SmoSelector } from '../../smo/xform/selections';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { boxAround, topClearOf } from '../../render/sui/graceSelection';
import graceNotes from '../components/dialogs/graceNotes.vue';

/** the space left between the dialog and the bar it is moved away from */
const dialogGap = 12;
/** a dialog is put in the middle of the page a moment after it is mounted (Draggable): look after that */
const placedAfter = 30;

/**
 * A dialog opens in the middle of the page.  When the grace notes it is for are there, it lies over
 * them: the pitch that was clicked to open it can't be seen, or clicked again to close it.  Then the
 * dialog is moved under the bar they are in, or above it when there is no room under it.
 * @param rootId the id of the element the dialog is mounted in
 */
const keepGraceNotesInView = (view: SuiScoreViewOperations, rootId: string) => {
  const current = view.tracker.getSelectedGraceIndices();
  const dialog = document.getElementById(`attr-modal-dialog-${rootId}`);
  const note = current?.selection.note;
  const bar = current?.selection.measure.svg.logicalBox;
  if (!dialog || !note || !bar) {
    return;
  }
  // across, the note with its grace notes; down, the whole height of their bar
  const across = boxAround([note.logicalBox, ...note.graceNotes.map((gg) => gg.logicalBox)]);
  if (!across) {
    return;
  }
  const pageMap = view.renderer.pageMap;
  const scroll = view.tracker.scroller.scrollState;
  const notes = pageMap.svgToClient(across);
  const measure = pageMap.svgToClient(bar);
  const keep = { x: notes.x - scroll.x, y: measure.y - scroll.y, width: notes.width, height: measure.height };
  const rect = dialog.getBoundingClientRect();
  const area = view.tracker.scroller.selector.getBoundingClientRect();
  const top = topClearOf({ x: rect.left, y: rect.top, width: rect.width, height: rect.height }, keep, area.top, area.bottom, dialogGap);
  if (top === null) {
    return;
  }
  // The dialog's top counts from the element it is positioned in.  Dragging it afterwards places
  // it by the mouse, as before.
  const origin = dialog.offsetParent ? dialog.offsetParent.getBoundingClientRect().top : 0;
  dialog.style.top = `${top - origin}px`;
}

/**
 * What the grace note dialog shows: which buttons are enabled
 * @category SuiDialog
 */
export interface GraceNoteModeState {
  /** a grace note is selected */
  selected: boolean,
  /** the note has grace notes */
  hasGraceNotes: boolean,
  /** the left arrow can move: a grace note is selected and it isn't the first */
  canMoveLeft: boolean,
  /** the right arrow can move: a grace note is selected and it isn't the last */
  canMoveRight: boolean,
  /** e.g. '2 of 3', or '' */
  position: string
}

interface GraceNoteModeSession {
  view: SuiScoreViewOperations,
  state: GraceNoteModeState,
  /** the note the grace notes are on */
  anchor: SmoSelector | null,
  /** opened from the menu before any grace note was selected */
  waiting: boolean,
  close: () => Promise<void>
}

/**
 * The (modeless) grace note dialog.  Grace note mode is on while grace notes are selected: the view
 * operations act on them, with or without the dialog.  The dialog opens when a pitch of a grace note
 * is selected, or from the Notes menu, and the key bindings keep working while it's open.  It stays
 * open while grace notes are selected, until it is closed.
 * The event handler calls {@link SuiGraceNoteMode.sync} after each key and click.
 * @category SuiDialog
 */
export class SuiGraceNoteMode {
  static session: GraceNoteModeSession | null = null;
  /** the dialog is being opened (a grace note is being added first) */
  static opening: boolean = false;

  static isOpen(): boolean {
    return SuiGraceNoteMode.session !== null;
  }
  /**
   * Update the dialog for the current selection, or close it when no grace note is selected any
   * more, unless the dialog was opened from the menu and the same note is still selected.
   */
  static async sync(): Promise<void> {
    const session = SuiGraceNoteMode.session;
    if (!session) {
      return;
    }
    const tracker = session.view.tracker;
    const current = tracker.getSelectedGraceIndices();
    if (current) {
      session.anchor = JSON.parse(JSON.stringify(current.selection.selector));
      session.waiting = false;
    } else {
      const same = session.waiting && session.anchor !== null && tracker.selections.length === 1 &&
        SmoSelector.sameNote(tracker.selections[0].selector, session.anchor);
      if (!same) {
        await SuiGraceNoteMode.close();
        return;
      }
    }
    SuiGraceNoteMode.refresh();
  }
  /**
   * Set the button state from the selection
   */
  static refresh() {
    const session = SuiGraceNoteMode.session;
    if (!session) {
      return;
    }
    const tracker = session.view.tracker;
    const current = tracker.getSelectedGraceIndices();
    const note = current ? current.selection.note : (tracker.selections[0]?.note ?? null);
    const count = note ? note.graceNotes.length : 0;
    session.state.selected = current !== null;
    session.state.hasGraceNotes = count > 0;
    session.state.canMoveLeft = current !== null && current.indices[0] > 0;
    session.state.canMoveRight = current !== null && current.indices[current.indices.length - 1] < count - 1;
    session.state.position = current ? `${current.indices.map((ix) => ix + 1).join(', ')} of ${count}` : '';
  }
  /**
   * Close the dialog.  A selected grace note stays selected, with no pitch selected.
   */
  static async close(): Promise<void> {
    const session = SuiGraceNoteMode.session;
    if (!session) {
      return;
    }
    await session.close();
  }
}

/**
 * Open the grace note dialog.  If it's already open, it's refreshed.
 * @category SuiDialog
 */
export const SuiGraceNoteDialog = async (parameters: SuiDialogParams) => {
  if (SuiGraceNoteMode.session || SuiGraceNoteMode.opening) {
    SuiGraceNoteMode.refresh();
    return;
  }
  const view = parameters.view;
  // Opened on one note with no grace note selected: select its first grace note, or add one if it has
  // none, so the dialog opens in grace note mode
  if (!view.tracker.isGraceNoteSelected() && view.tracker.selections.length === 1) {
    SuiGraceNoteMode.opening = true;
    try {
      if (parameters.startPromise) {
        await parameters.startPromise;
      }
      const selection = view.tracker.selections[0];
      if (selection.note && selection.note.graceNotes.length > 0) {
        view.tracker.selectGraceNotes(selection.selector, [0]);
      } else if (selection.note) {
        await view.addGraceNote();
      }
    } finally {
      SuiGraceNoteMode.opening = false;
    }
  }
  const state: GraceNoteModeState = reactive({
    selected: false, hasGraceNotes: false, canMoveLeft: false, canMoveRight: false, position: ''
  });
  const afterChange = async () => {
    await SuiGraceNoteMode.sync();
  }
  const addGraceNoteCb = async () => {
    await view.addGraceNote();
    await afterChange();
  }
  const removeGraceNoteCb = async () => {
    await view.removeGraceNote();
    await afterChange();
  }
  const slashGraceNoteCb = async () => {
    await view.slashGraceNotes();
    await afterChange();
  }
  const moveLeftCb = async () => {
    await view.moveGraceNoteSelection(-1);
    await afterChange();
  }
  const moveRightCb = async () => {
    await view.moveGraceNoteSelection(1);
    await afterChange();
  }
  const slurToNoteCb = async () => {
    await view.slurGraceNoteToNote();
    await afterChange();
  }
  // The dialog goes and the pitch that opened it is deselected.  The grace note stays selected, so
  // the keys still act on it; Escape then goes back to the note.
  const endSession = async () => {
    SuiGraceNoteMode.session = null;
    view.tracker.setGracePitchIndex(-1);
  }
  // Each change is its own undo step, so Close and Escape don't undo anything
  const commitCb = endSession;
  const cancelCb = endSession;
  const rootId = replaceVueRoot(modalContainerId);
  const tracker = view.tracker;
  const current = tracker.getSelectedGraceIndices();
  const anchorSelection = current ? current.selection : tracker.selections[0];
  const session: GraceNoteModeSession = {
    view,
    state,
    anchor: anchorSelection ? JSON.parse(JSON.stringify(anchorSelection.selector)) : null,
    waiting: current === null,
    close: async () => { }
  };
  SuiGraceNoteMode.session = session;
  SuiGraceNoteMode.refresh();
  const appParams: any = {
    domId: rootId, state, addGraceNoteCb, removeGraceNoteCb, slashGraceNoteCb, moveLeftCb, moveRightCb, slurToNoteCb
  };
  InstallDialog({
    root: rootId,
    app: graceNotes,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    modeless: true,
    // another dialog took its place: the selection stays as it is, with no pitch selected, so the
    // next key doesn't open this dialog again
    replacedCb: () => { SuiGraceNoteMode.session = null; view.tracker.setGracePitchIndex(-1); }
  }).then(() => {
    window.setTimeout(() => keepGraceNotesInView(view, rootId), placedAfter);
  });
  // InstallDialog sets appParams.commitCb to its own close, which also unmounts the dialog
  session.close = async () => {
    if (appParams.commitCb) {
      await appParams.commitCb();
    } else {
      await endSession();
    }
  };
}
