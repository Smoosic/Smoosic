// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoRehearsalMark } from '../../smo/data/measureModifiers';
import rehearsalMarkComp from '../components/dialogs/rehearsalMark.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * Properties dialog for an existing SmoRehearsalMark. Opened by the modifier factory when the
 * rehearsal mark is selected (specs/025-rehearsal-mark-dialog). Each edit is applied to the score
 * as it is made; Cancel puts back the mark as it was when the dialog opened. Position is
 * intentionally not editable.
 * @category SuiDialog
 */
export const SuiRehearsalMarkDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const mark = parameters.modifier as SmoRehearsalMark;
  const backup = new SmoRehearsalMark(mark.serialize());
  // the view finds the mark in the score by id, so the backup must carry the live mark's id
  backup.attrs.id = mark.attrs.id;
  let changed = false;

  const updateFieldCb = (param: 'symbol' | 'cardinality' | 'increment', value: string | boolean) => {
    if (param === 'increment') {
      mark.increment = value as boolean;
    } else if (param === 'cardinality') {
      mark.cardinality = value as string;
      // a measure-number mark is not part of a series, so turn auto-increment off
      if (value === SmoRehearsalMark.cardinalities.measureNumber) {
        mark.increment = false;
      }
    } else {
      mark.symbol = value as string;
    }
    changed = true;
    view.updateRehearsalMark(mark);
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.updateRehearsalMark(backup);
    }
  };
  const removeCb = async () => {
    await view.removeRehearsalMark(mark);
  };

  const appParams = {
    domId: rootId,
    label: 'Rehearsal Mark Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    symbol: mark.symbol,
    cardinality: mark.cardinality,
    increment: mark.increment,
    updateFieldCb
  };

  InstallDialog({
    root: rootId,
    app: rehearsalMarkComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
