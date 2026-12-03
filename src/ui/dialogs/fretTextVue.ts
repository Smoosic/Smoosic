// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { SmoFretTextEntry } from '../../smo/data/noteModifiers';
import { Pitch } from '../../smo/data/common';
import fretTextComp from '../components/dialogs/fretText.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * A pitch as the dialog labels it, e.g. 'C#4'
 */
const pitchLabel = (pitch: Pitch): string =>
  `${pitch.letter.toUpperCase()}${pitch.accidental && pitch.accidental !== 'n' ? pitch.accidental : ''}${pitch.octave}`;

/**
 * Fret text dialog: for each pitch of the first selected note, text to draw on the tab stave
 * instead of the fret number, such as 'x' for a muted string.  OK applies it to all the selected notes.
 * @category SuiDialog
 */
export const SuiFretTextDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const first = view.tracker.selections.find((sel) => sel.note !== null && !sel.note.isRest());
  const pitches = first ? first.note!.pitches : [];
  const texts: string[] = pitches.map((_, ix) => first?.note?.fretText?.textFor(ix) ?? '');

  const updateTextCb = (pitchIndex: number, text: string) => {
    texts[pitchIndex] = text;
  };
  const commitCb = async () => {
    const entries: SmoFretTextEntry[] = [];
    texts.forEach((text, pitchIndex) => {
      if (text.trim().length) {
        entries.push({ pitchIndex, text: text.trim() });
      }
    });
    await view.setFretText(entries);
  };
  const cancelCb = async () => {
  };

  const appParams = {
    domId: rootId,
    label: 'Fret Text',
    pitchLabels: pitches.map(pitchLabel),
    texts: [...texts],
    updateTextCb
  };

  InstallDialog({
    root: rootId,
    app: fretTextComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb
  });
};
