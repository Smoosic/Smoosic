// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoPedalMarking } from '../../smo/data/staffModifiers';
import { SmoSelection } from '../../smo/xform/selections';
import { UndoBuffer } from '../../smo/xform/undo';
import { addOrReplacePedalMarking } from '../menus/staffModifier';
import pedalMarkingComp from '../components/dialogs/pedalMarking.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * Organ pedal marking properties dialog.  Each edit is applied to the score as it is made;
 * Cancel puts back the marking as it was when the dialog opened.
 * @category SuiDialog
 */
export const SuiPedalMarkingDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const pedalMarking = parameters.modifier as SmoPedalMarking;
  const backup = new SmoPedalMarking(pedalMarking.serialize());
  backup.attrs.id = pedalMarking.attrs.id;
  backup.associatedStaff = pedalMarking.associatedStaff;
  view.groupUndo(true);

  // Every field write redraws the marking's full measure range, not just the modifier itself.
  const redrawPedalMarking = async () => {
    const redraw = SmoSelection.getMeasuresBetween(view.score, pedalMarking.startSelector,
      pedalMarking.endSelector
    );
    view.undoStaffModifier('pedal marking', backup, UndoBuffer.bufferSubtypes.UPDATE);
    await addOrReplacePedalMarking(view, pedalMarking);
    view._renderChangedMeasures(redraw);
    await view.updatePromise();
  };
  const updateBooleanCb = async (param: 'bracket' | 'startMark' | 'releaseMark', value: boolean) => {
    pedalMarking[param] = value;
    await redrawPedalMarking();
  };
  const updateTextCb = async (param: 'depressText' | 'releaseText', value: string) => {
    pedalMarking[param] = value.trim();
    await redrawPedalMarking();
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    await addOrReplacePedalMarking(view, backup);
  };
  const removeCb = async () => {
    await view.removeStaffModifier(pedalMarking);
  };

  const appParams = {
    domId: rootId,
    label: 'Pedal Marking Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    bracket: pedalMarking.bracket,
    startMark: pedalMarking.startMark,
    releaseMark: pedalMarking.releaseMark,
    depressText: pedalMarking.depressText,
    releaseText: pedalMarking.releaseText,
    updateBooleanCb,
    updateTextCb
  };

  InstallDialog({
    root: rootId,
    app: pedalMarkingComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
