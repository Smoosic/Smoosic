// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
import { SuiDialogParams, InstallDialog } from './dialog';
import { SmoBend, SmoBendStep } from '../../smo/data/noteModifiers';
import bendComp from '../components/dialogs/bend.vue';
import { replaceVueRoot, modalContainerId } from '../common';

/**
 * Bend dialog: the steps of a guitar bend, each up or down with a label such as 'Full' or '1/2'.
 * It starts from the first selected note's bend; OK applies it to all the selected notes.
 * @category SuiDialog
 */
export const SuiBendDialogVue = (parameters: SuiDialogParams) => {
  const rootId = replaceVueRoot(modalContainerId);
  const view = parameters.view;
  const first = view.tracker.selections.find((sel) => sel.note !== null && !sel.note.isRest());
  let steps: SmoBendStep[] = first?.note?.bend ? JSON.parse(JSON.stringify(first.note.bend.phrase)) : [];
  if (!steps.length) {
    steps = [{ type: SmoBend.bendTypes.UP, text: 'Full' }];
  }

  const updateStepsCb = (newSteps: SmoBendStep[]) => {
    steps = JSON.parse(JSON.stringify(newSteps));
  };
  const commitCb = async () => {
    await view.setBend(steps.map((step) => ({ type: step.type, text: step.text.trim() })));
  };
  const cancelCb = async () => {
  };

  const appParams = {
    domId: rootId,
    label: 'Bend',
    steps: JSON.parse(JSON.stringify(steps)),
    upType: SmoBend.bendTypes.UP,
    downType: SmoBend.bendTypes.DOWN,
    updateStepsCb
  };

  InstallDialog({
    root: rootId,
    app: bendComp,
    appParams,
    dialogParams: parameters,
    commitCb,
    cancelCb
  });
};
