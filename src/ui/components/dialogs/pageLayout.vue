<script setup lang="ts">
import { ref, Ref, watch, reactive } from 'vue';
import selectComp from './select.vue';
import numberInputApp from './numberInput.vue';
import { SelectOption } from '../../common';
import { SmoPageLayout } from '../../../smo/data/scoreModifiers';
import dialogContainer from './dialogContainer.vue';
interface Props {
  domId: string,
  label: string,
  getValues: () => { currentLayout: SmoPageLayout, applyTo: Ref<string> },
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { currentLayout, applyTo } = props.getValues();
const domId: string = props.domId;

const applyToOptions: SelectOption[] = [
  { label: 'Score', value: 'all' },
  { label: 'All Remaining', value: 'remaining' },
  { label: 'Page', value: 'page' }
];
type numberParams = 'leftMargin' | 'rightMargin' | 'topMargin' | 'bottomMargin' | 'interGap' | 'intraGap';

const updateLayout = (param: numberParams) => {
  const cb = async (value: number) => {
    (currentLayout as any)[param] = value;
  }
  return cb;
}
const updateApplyTo = (value: string) => {
  applyTo.value = value;
}
const getId = (str: string) => {
  return `${domId}-${str}`;
}

</script>
<template>
  <dialogContainer :domId="domId" label="Page Layout" :commitCb="props.commitCb" :cancelCb="props.cancelCb">
    <div class="row mb-2 align-items-center">
      <div class="col col-6">
        <numberInputApp :domId="getId('left-margin')" :initialValue="currentLayout.leftMargin" :precision="0"
          :changeCb="updateLayout('leftMargin')" label="Left Margin" />
      </div>
      <div class="col col-6">
        <numberInputApp :domId="getId('right-margin')" :initialValue="currentLayout.rightMargin" :precision="0"
          :changeCb="updateLayout('rightMargin')" label="Right Margin"/>
      </div>
    </div>
    <div class="row mb-2 align-items-center">
      <div class="col col-6">
        <numberInputApp :domId="getId('top-margin')" :initialValue="currentLayout.topMargin" :precision="0"
          :changeCb="updateLayout('topMargin')" label="Top Margin"/>
      </div>
      <div class="col col-6">
        <numberInputApp :domId="getId('bottom-margin')" :initialValue="currentLayout.bottomMargin" :precision="0"
          :changeCb="updateLayout('bottomMargin')" label="Bottom Margin"/>
      </div>
    </div>
    <div class="row mb-2 align-items-center">
      <div class="col col-6">
        <numberInputApp :domId="getId('inter-gap')" :initialValue="currentLayout.interGap" :precision="0"
          :changeCb="updateLayout('interGap')" label="Inter-System Gap"/>
      </div>
      <div class="col col-6">
        <numberInputApp :domId="getId('intra-gap')" :initialValue="currentLayout.intraGap" :precision="0"
          :changeCb="updateLayout('intraGap')" label="Intra-System Gap" />
      </div>
    </div>
    <div class="row mb-2">
      <div class="col col-12">
        <selectComp :domId="getId('apply-to-select')" label="Apply To" :selections="applyToOptions" :initialValue="applyTo"
          :changeCb="updateApplyTo" />
      </div>
    </div>
  </dialogContainer>
</template>