// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoScoreInfo } from '../../smo/data/scoreModifiers';

import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { SuiDialogParams, InstallDialog } from './dialog';
import { reactive, watch, ref } from 'vue';
import { replaceVueRoot, modalContainerId } from '../common';
import scoreInfoApp from '../components/dialogs/scoreInfo.vue';

declare var $: any;
export const SuiScoreIdentificationDialogVue = (parameters: SuiDialogParams) => {
  const scoreInfo = reactive(parameters.view.score.scoreInfo);
  const backup = JSON.parse(JSON.stringify(scoreInfo));
  const getScoreInfo = () => scoreInfo;
  const rootId = replaceVueRoot(modalContainerId);
  const appParams = {
    initialValue: scoreInfo,
    domId: rootId,
    label: 'Score Information',
    getScoreInfo
  };
  const commitCb = async() => {
    await parameters.view.updateScoreInfo(scoreInfo);
  }
  // The fields edit the score's own scoreInfo (through `reactive`), so Cancel must put back the
  // copy taken when the dialog opened whenever anything differs from it.
  const cancelCb = async() => {
    if (JSON.stringify(scoreInfo) !== JSON.stringify(backup)) {
      await parameters.view.updateScoreInfo(backup);
    }
  }
  InstallDialog({ root: rootId, app: scoreInfoApp, appParams, dialogParams: parameters, commitCb, cancelCb });
}
