// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoTabTie, SmoTabTieKind } from '../../smo/data/staffModifiers';
import tabTieComp from '../components/dialogs/tabTie.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * Tab tie properties dialog: the kind of tie (hammer-on, pull-off, slide or tap) and its text.
 * Each edit is applied to the score as it is made; Cancel puts back the tie as it was when the
 * dialog opened.
 * @category SuiDialog
 */
export const SuiTabTieDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const tie = parameters.modifier as SmoTabTie;
  const backup = new SmoTabTie(tie.serialize() as any);
  backup.attrs.id = tie.attrs.id;
  backup.associatedStaff = tie.associatedStaff;
  let changed = false;

  const updateKindCb = async (kind: SmoTabTieKind) => {
    const current = new SmoTabTie(tie.serialize() as any);
    tie.kind = kind;
    changed = true;
    await view.addOrUpdateStaffModifier(current, tie);
  };
  const updateTextCb = async (text: string) => {
    const current = new SmoTabTie(tie.serialize() as any);
    tie.text = text.trim();
    changed = true;
    await view.addOrUpdateStaffModifier(current, tie);
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.addOrUpdateStaffModifier(tie, backup);
    }
  };
  const removeCb = async () => {
    await view.removeStaffModifier(tie);
  };

  const appParams = {
    domId: rootId,
    label: 'Tab Tie Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    kind: tie.kind,
    text: tie.text,
    updateKindCb,
    updateTextCb
  };

  InstallDialog({
    root: rootId,
    app: tabTieComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
