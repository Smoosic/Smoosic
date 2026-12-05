// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { reactive } from 'vue';
import { SuiDialogParams, InstallDialog } from './dialog';
import { replaceVueRoot, modalContainerId } from '../common';
import { SmoSelector } from '../../smo/xform/selections';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import graceNotes from '../components/dialogs/graceNotes.vue';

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
 * Grace note mode: on while grace notes are selected, shown by the (modeless) grace note dialog.  The
 * key bindings keep working while it's open, and the view operations act on the selected grace notes.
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
   * Update the dialog for the current selection, or close it when grace note mode has ended:
   * when no grace note is selected, unless the dialog was opened from the menu and the same note is
   * still selected.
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
   * End grace note mode: close the dialog and select the note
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
 * Open the grace note dialog, which shows grace note mode.  If it's already open, it's refreshed.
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
  const endSession = async () => {
    SuiGraceNoteMode.session = null;
    await view.endGraceNoteMode();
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
    // another dialog took its place: grace note mode ends, and the selection stays as it is
    replacedCb: () => { SuiGraceNoteMode.session = null; }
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
