// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoVibrato } from '../../smo/data/staffModifiers';
import vibratoComp from '../components/dialogs/vibrato.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * Vibrato properties dialog.  Each edit is applied to the score as it is made; Cancel puts back
 * the vibrato as it was when the dialog opened.
 * @category SuiDialog
 */
export const SuiVibratoDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const vibrato = parameters.modifier as SmoVibrato;
  const backup = new SmoVibrato(vibrato.serialize());
  backup.attrs.id = vibrato.attrs.id;
  backup.associatedStaff = vibrato.associatedStaff;
  let changed = false;

  const updateHarshCb = async (harsh: boolean) => {
    const current = new SmoVibrato(vibrato.serialize());
    vibrato.harsh = harsh;
    changed = true;
    await view.addOrUpdateStaffModifier(current, vibrato);
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.addOrUpdateStaffModifier(vibrato, backup);
    }
  };
  const removeCb = async () => {
    await view.removeStaffModifier(vibrato);
  };

  const appParams = {
    domId: rootId,
    label: 'Vibrato Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    harsh: vibrato.harsh,
    updateHarshCb
  };

  InstallDialog({
    root: rootId,
    app: vibratoComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
