// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoTie, TieLine } from '../../smo/data/staffModifiers';
import { SmoNote } from '../../smo/data/note';
import { SmoSelection } from '../../smo/xform/selections';
import tieComp from '../components/dialogs/tie.vue';
import { replaceVueRoot, modalContainerId, SelectOption } from '../common';

export type TieNumber = 'tie_spacing' | 'cp1' | 'cp2' | 'first_x_shift' | 'last_x_shift' | 'y_shift';

/**
 * One row of the tie dialog: which pitch of the first chord is tied to which pitch of the
 * second.  -1 means no line for that row.
 * @category SuiDialog
 */
export interface TieLineRow {
  from: number,
  to: number
}

/** 'No Line' plus one choice for each pitch of the note, by pitch index */
const pitchOptions = (note: SmoNote | null): SelectOption[] => {
  const options: SelectOption[] = [{ value: '-1', label: 'No Line' }];
  if (!note) {
    return options;
  }
  note.pitches.forEach((pitch, index) => {
    let label = pitch.letter.toUpperCase();
    if (pitch.accidental !== 'n') {
      label += pitch.accidental;
    }
    label += pitch.octave;
    options.push({ value: String(index), label });
  });
  return options;
};

/**
 * Tie properties dialog: the shape of the tie, and which pitches of the two chords are tied
 * together.  Each edit is applied to the score as it is made; Cancel puts back the tie as it
 * was when the dialog opened.
 * @category SuiDialog
 */
export const SuiTieAttributesDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const tie = parameters.modifier as SmoTie;
  const backup = new SmoTie(tie);
  // Same id, so the view can find the tie to replace or remove
  backup.attrs.id = tie.attrs.id;
  backup.associatedStaff = tie.associatedStaff;
  let changed = false;

  const fromNote = SmoSelection.noteFromSelector(view.score, tie.startSelector)?.note ?? null;
  const toNote = SmoSelection.noteFromSelector(view.score, tie.endSelector)?.note ?? null;
  // One row per pitch of the bigger chord, filled in from the tie's current lines
  const rowCount = (fromNote && toNote) ? Math.max(fromNote.pitches.length, toNote.pitches.length) : 0;
  const lineRows: TieLineRow[] = [];
  for (let i = 0; i < rowCount; ++i) {
    const line = tie.lines[i];
    lineRows.push(line ? { from: line.from, to: line.to } : { from: -1, to: -1 });
  }

  const updateNumberCb = (param: TieNumber, value: number) => {
    tie[param] = value;
    changed = true;
    view.addOrUpdateStaffModifier(backup, tie);
  };
  /** a row's pitch changed: the tie's lines are the rows that have both pitches chosen */
  const updateLineCb = (row: number, side: 'from' | 'to', value: number) => {
    lineRows[row][side] = value;
    const lines: TieLine[] = lineRows.filter((r) => r.from >= 0 && r.to >= 0)
      .map((r) => ({ from: r.from, to: r.to }));
    tie.lines = lines;
    changed = true;
    view.addOrUpdateStaffModifier(backup, tie);
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.addOrUpdateStaffModifier(backup, backup);
    }
  };
  const removeCb = async () => {
    await view.removeStaffModifier(backup);
  };

  const appParams = {
    domId: rootId,
    label: 'Tie Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    cp1: tie.cp1,
    cp2: tie.cp2,
    first_x_shift: tie.first_x_shift,
    last_x_shift: tie.last_x_shift,
    y_shift: tie.y_shift,
    tie_spacing: tie.tie_spacing,
    fromOptions: pitchOptions(fromNote),
    toOptions: pitchOptions(toNote),
    lineRows: lineRows.map((r) => ({ ...r })),
    updateNumberCb,
    updateLineCb
  };

  InstallDialog({
    root: rootId,
    app: tieComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
