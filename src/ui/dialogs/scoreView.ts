// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { ViewMapEntry } from '../../render/sui/scoreView';
import { SuiDialogParams, InstallDialog } from './dialog';
import { reactive, watch, ref } from 'vue';
import { replaceVueRoot, modalContainerId } from '../common';
import viewStavesApp from '../components/dialogs/viewStaves.vue';
import { SmoScorePreferences } from '../../smo/data/scoreModifiers';

export const SuiScoreViewDialogVue = (parameters: SuiDialogParams) => {
  const currentView: ViewMapEntry[] = reactive(parameters.view.getView());
  const score = parameters.view.storeScore;
  let changed = false;
  const getViewMap = () => currentView
  const preferences = reactive(new SmoScorePreferences(parameters.view.score.preferences));
  
  const getPreferences = () => preferences;
  watch(preferences, async (newVal, oldVal) => {
    await parameters.view.updateScorePreferences(newVal);    
  });
  watch(currentView, async () => {
    changed = true;
  });
  // For staves with guitar tablature: whether the music stave above the tab is shown
  const musicStaves: Record<number, boolean> = reactive({});
  score.staves.forEach((staff, ix) => {
    if (staff.tabStaves.length) {
      musicStaves[ix] = !staff.tabStaves.every((ts) => ts.hideMusicStave);
    }
  });
  const originalMusicStaves = { ...musicStaves };
  const getMusicStaves = () => musicStaves;
  const rootId = replaceVueRoot(modalContainerId);
  const appParams = {
    domId: rootId,
    getViewMap,
    getPreferences,
    getMusicStaves,
    label: 'View Staves',
    score
  };

  const cancelCb = async () => {
  }
  const commitCb = async () => {
    for (const key of Object.keys(musicStaves)) {
      const ix = parseInt(key, 10);
      if (musicStaves[ix] !== originalMusicStaves[ix]) {
        await parameters.view.setMusicStaveHidden(ix, !musicStaves[ix]);
      }
    }
    if (changed) {
      parameters.view.setView(currentView);
      await parameters.view.refreshViewport();
    }
  }
  InstallDialog({ root: rootId, app: viewStavesApp, appParams, dialogParams: parameters, commitCb, cancelCb });
}
