// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { SmoFingering, SmoFingeringEntry } from '../../smo/data/noteModifiers';
import { Pitch } from '../../smo/data/common';
import fingeringComp from '../components/dialogs/fingering.vue';
import { replaceVueRoot, modalContainerId, SelectOption } from '../common';

/**
 * A pitch as the dialog labels it, e.g. 'C#4'
 */
const pitchLabel = (pitch: Pitch): string =>
  `${pitch.letter.toUpperCase()}${pitch.accidental && pitch.accidental !== 'n' ? pitch.accidental : ''}${pitch.octave}`;

/**
 * One row of the dialog, as text for the selects
 * @internal
 */
export interface FingeringRow {
  finger: string,
  fingerPosition: string,
  stringNumber: string,
  stringPosition: string
}

/**
 * Fingering dialog: for each pitch of the first selected note, lowest first, a finger number and a
 * string number, each with a position.  OK applies the rows to all the selected notes, by pitch position.
 * @category SuiDialog
 */
export const SuiFingeringDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const first = view.tracker.selections.find((sel) => sel.note !== null && !sel.note.isRest());
  const pitches = first ? first.note!.pitches : [];
  const rows: FingeringRow[] = pitches.map((_, ix) => {
    const entry = first?.note?.fingering?.entryFor(ix);
    return {
      finger: entry?.finger ?? '',
      fingerPosition: String(entry?.fingerPosition ?? SmoFingering.positions.auto),
      stringNumber: String(entry?.stringNumber ?? 0),
      stringPosition: String(entry?.stringPosition ?? SmoFingering.positions.auto)
    };
  });
  const fingerOptions: SelectOption[] = SmoFingering.fingers.map((finger) => ({ label: finger === '' ? 'None' : finger, value: finger }));
  const stringOptions: SelectOption[] = [{ label: 'None', value: '0' }];
  for (let i = 1; i <= SmoFingering.maxString; ++i) {
    stringOptions.push({ label: String(i), value: String(i) });
  }
  const positionLabels: Record<string, string> = { auto: 'Default', above: 'Above', below: 'Below', left: 'Left', right: 'Right' };
  const positionOptions: SelectOption[] = Object.keys(SmoFingering.positions).map((key) =>
    ({ label: positionLabels[key], value: String(SmoFingering.positions[key]) }));

  const updateCb = (pitchIndex: number, field: keyof FingeringRow, value: string) => {
    rows[pitchIndex][field] = value;
  };
  const commitCb = async () => {
    const entries: Partial<SmoFingeringEntry>[] = rows.map((row, pitchIndex) => ({
      pitchIndex,
      finger: row.finger,
      fingerPosition: parseInt(row.fingerPosition, 10),
      stringNumber: parseInt(row.stringNumber, 10),
      stringPosition: parseInt(row.stringPosition, 10)
    }));
    await view.setFingering(entries);
  };
  const cancelCb = async () => {
  };

  const appParams = {
    domId: rootId,
    label: 'Fingering',
    pitchLabels: pitches.map(pitchLabel),
    rows: rows.map((row) => ({ ...row })),
    fingerOptions,
    stringOptions,
    positionOptions,
    updateCb
  };

  InstallDialog({
    root: rootId,
    app: fingeringComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb
  });
};
