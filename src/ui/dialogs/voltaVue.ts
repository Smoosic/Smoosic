// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoVolta } from '../../smo/data/measureModifiers';
import voltaComp from '../components/dialogs/volta.vue';
import { replaceVueRoot, modalContainerId } from '../common';

export type SmoVoltaNumberParam = 'startBar' | 'endBar' | 'xOffsetStart' | 'xOffsetEnd' | 'yOffset' | 'number';

/**
 * Volta (aka 2nd ending) properties dialog.  Each edit is applied to the score as it is made;
 * Cancel puts back the volta as it was when the dialog opened.
 * @category SuiDialog
 */
export const SuiVoltaAttributeDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const volta = parameters.modifier as SmoVolta;
  const backup = new SmoVolta(volta);
  let changed = false;

  const updateFieldCb = (param: SmoVoltaNumberParam, value: number) => {
    volta[param] = value;
    view.updateEnding(volta);
    changed = true;
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.updateEnding(backup);
    }
  };
  const removeCb = async () => {
    await view.removeEnding(volta);
  };

  const appParams = {
    domId: rootId,
    label: 'Volta Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    number: volta.number,
    xOffsetStart: volta.xOffsetStart,
    xOffsetEnd: volta.xOffsetEnd,
    yOffset: volta.yOffset,
    updateFieldCb
  };

  InstallDialog({
    root: rootId,
    app: voltaComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
