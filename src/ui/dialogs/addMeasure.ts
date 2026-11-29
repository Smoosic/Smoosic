// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { replaceVueRoot, modalContainerId } from '../common';
import addMeasuresApp from '../../ui/components/dialogs/addMeasures.vue';
import { ref, Ref } from 'vue';
import { SuiDialogParams, InstallDialog } from './dialog';

/**
 * Insert some number of measures
 * @category SuiDialog
 */
export const SuiInsertMeasuresVue =  async (parameters: SuiDialogParams) => {
  let numberMeasures = ref(1);
  let append = ref(false);
  const getNumberMeasures = (): Ref<number> => {
    return numberMeasures;
  }
  const getAppend = (): Ref<boolean> => {
    return append;
  }
  const commitCb = async () => {
    await parameters.view.addMeasures(append.value, numberMeasures.value);
  }
  const cancelCb = async () => {

  }
  const rootId = replaceVueRoot(modalContainerId);
  const appParams = {
    domId: rootId,
    label: 'Insert Measures',
    getNumberMeasures,
    getAppend,
    commitCb,
    cancelCb
  };
  InstallDialog({
    app: addMeasuresApp,
    appParams,
    root: rootId,
    dialogParams: parameters,
    commitCb,
    cancelCb
  });
}
