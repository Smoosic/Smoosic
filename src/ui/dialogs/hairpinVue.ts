// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoStaffHairpin } from '../../smo/data/staffModifiers';
import hairpinComp from '../components/dialogs/hairpin.vue';
import { replaceVueRoot, modalContainerId } from '../common';

export type SmoHairpinNumberParams = 'xOffsetLeft' | 'xOffsetRight' | 'yOffset' | 'height' | 'position';

/**
 * Hairpin (crescendo/decrescendo) properties dialog.  Each edit is applied to the score as it is
 * made; Cancel puts back the hairpin as it was when the dialog opened.
 * @category SuiDialog
 */
export const SuiHairpinAttributesDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const hairpin = parameters.modifier as SmoStaffHairpin;
  const backup = new SmoStaffHairpin(hairpin);
  backup.attrs.id = hairpin.attrs.id;
  backup.associatedStaff = hairpin.associatedStaff;
  let changed = false;

  const updateFieldCb = async (param: SmoHairpinNumberParams, value: number) => {
    const current = new SmoStaffHairpin(hairpin);
    hairpin[param] = value;
    changed = true;
    await view.addOrUpdateStaffModifier(current, hairpin);
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.addOrUpdateStaffModifier(hairpin, backup);
    }
  };
  const removeCb = async () => {
    await view.removeStaffModifier(hairpin);
  };

  const appParams = {
    domId: rootId,
    label: 'Hairpin Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    height: hairpin.height,
    yOffset: hairpin.yOffset,
    xOffsetRight: hairpin.xOffsetRight,
    xOffsetLeft: hairpin.xOffsetLeft,
    updateFieldCb
  };

  InstallDialog({
    root: rootId,
    app: hairpinComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
