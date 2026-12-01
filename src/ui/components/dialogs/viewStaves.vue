<script setup lang="ts">
import { reactive, Ref, ref, watch } from 'vue';
import { SmoScore } from '../../../smo/data/score';
import { ViewMapEntry } from '../../../render/sui/scoreView';
import dialogContainer from './dialogContainer.vue';
import toggle from './toggle.vue';
import { SmoScorePreferences } from '../../../smo/data/scoreModifiers';
interface Props {
  domId: string,
  label: string,
  score: SmoScore,
  getViewMap: () => ViewMapEntry[],
  getPreferences: () => SmoScorePreferences,
  /** for staves with guitar tablature, by staff index: whether the music stave above the tab is shown */
  getMusicStaves: () => Record<number, boolean>,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { label, domId, score, getViewMap, getPreferences, getMusicStaves, commitCb, cancelCb } = props;
const viewMap = getViewMap();
const preferences = getPreferences();
const musicStaves = getMusicStaves();
const hasTab = (ix: number) => typeof (musicStaves[ix]) === 'boolean';
const getDomId = () => {
  return `attr-modal-dialog-${domId}`;
}
const getStaffId = (str: string, staffId: number) => {
  return `${domId}-${staffId}-${str}`;
}
const getId = (str: string) => {
  return `${domId}-${str}`;
}
const toggleStave = async (ix: number) => {
  // viewMap[ix].show = !viewMap[ix].show;
}

</script>
<template>
  <dialogContainer :domId="domId" :commitCb="commitCb" :cancelCb="cancelCb" :label="label">
    <div class="row nw-30">
      <div class="col col-6 text-end">
        <h4 class="h5">Stave</h4>
      </div>
      <div class="col col-6 text-start">
        <h4 class="h5">Visible</h4>
      </div>
    </div>
    <div class="row">
      <div class="col col-12">
        <toggle :domId="getId('horizontalDisplay')" :label="'Horizontal Display'" :initialValue="preferences.horizontalDisplay"
          :changeCb="(value: boolean) => { preferences.horizontalDisplay = value }" />
      </div>
    </div>

    <div v-for="(stave, ix) in viewMap" class="row">
      <div class="col col-6 text-end ">{{ score.staves[ix].partInfo.partName }}</div>
      <div class="col col-6 text-start">
        <toggle :domId="getStaffId('group-checkbox', ix)" :label="''" :initialValue="viewMap[ix].show"
          :changeCb="(value: boolean) => { viewMap[ix].show = value; toggleStave(ix); }" />
      </div>
      <div v-if="hasTab(ix)" class="col col-6 text-end small">Music stave above the tab</div>
      <div v-if="hasTab(ix)" class="col col-6 text-start">
        <toggle :domId="getStaffId('music-stave-checkbox', ix)" :label="''" :initialValue="musicStaves[ix]"
          :changeCb="(value: boolean) => { musicStaves[ix] = value; }" />
      </div>
    </div>
  </dialogContainer>
</template>