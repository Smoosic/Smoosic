// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { getModifierDialogPosition } from './adapter';
import { SmoStaffTextBracket, SmoTextBracketNumberType, SmoTextBracketStringType } from '../../smo/data/staffModifiers';
import textBracketComp from '../components/dialogs/textBracket.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * Text bracket properties dialog.  Each edit is applied to the score as it is made; Cancel puts
 * back the bracket as it was when the dialog opened.
 * @category SuiDialog
 */
export const SuiTextBracketDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const bracket = parameters.modifier as SmoStaffTextBracket;
  const backup = new SmoStaffTextBracket(bracket);
  backup.attrs.id = bracket.attrs.id;
  backup.associatedStaff = bracket.associatedStaff;
  let changed = false;

  const updateNumberCb = async (param: SmoTextBracketNumberType, value: number) => {
    const current = new SmoStaffTextBracket(bracket);
    bracket[param] = parseInt(value.toString(), 10);
    changed = true;
    await view.addOrUpdateStaffModifier(current, bracket);
  };
  const updateTextCb = async (param: SmoTextBracketStringType, value: string) => {
    const current = new SmoStaffTextBracket(bracket);
    bracket[param] = value;
    changed = true;
    await view.addOrUpdateStaffModifier(current, bracket);
  };
  const commitCb = async () => {
  };
  const cancelCb = async () => {
    if (changed) {
      await view.removeTextBracket(bracket);
      await view.addOrReplaceTextBracket(backup);
    }
  };
  const removeCb = async () => {
    await view.removeStaffModifier(bracket);
  };

  const appParams = {
    domId: rootId,
    label: 'Text Bracket Properties',
    initialPosition: getModifierDialogPosition(view, parameters.modifier),
    line: bracket.line,
    position: bracket.position,
    text: bracket.text,
    superscript: bracket.superscript,
    updateNumberCb,
    updateTextCb
  };

  InstallDialog({
    root: rootId,
    app: textBracketComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb,
    removeCb
  });
};
