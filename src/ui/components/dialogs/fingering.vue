<script setup lang="ts">
import dialogContainer from './dialogContainer.vue';
import selectComp from './select.vue';
import { SelectOption } from '../../common';

interface FingeringRow {
  finger: string,
  fingerPosition: string,
  stringNumber: string,
  stringPosition: string
}
interface Props {
  domId: string,
  label: string,
  pitchLabels: string[],
  rows: FingeringRow[],
  fingerOptions: SelectOption[],
  stringOptions: SelectOption[],
  positionOptions: SelectOption[],
  updateCb: (pitchIndex: number, field: keyof FingeringRow, value: string) => void,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, label, pitchLabels, rows, fingerOptions, stringOptions, positionOptions, updateCb, commitCb, cancelCb } = { ...props };
const getId = (str: string) => {
  return `${domId}-${str}`;
}
// each select gets its own copy of its options
const copy = (options: SelectOption[]) => options.map((opt) => ({ ...opt }));
</script>
<template>
  <dialogContainer :domId="domId" :label="label" :commitCb="commitCb" :cancelCb="cancelCb"
    :classes="'text-center mw-40 nw-40'">
    <div v-if="pitchLabels.length === 0" class="row mb-2">
      <div class="col col-12 text-start">
        <span :id="getId('no-pitches')">Select a note with pitches.</span>
      </div>
    </div>
    <div v-for="(pitchLabel, ix) in pitchLabels" :key="ix" class="row mb-2 align-items-end">
      <div class="col col-2 text-start">
        <span :id="getId('label-' + ix)">{{ pitchLabel }}</span>
      </div>
      <div class="col col-2">
        <selectComp :domId="getId('finger-' + ix)" label="Finger" :initialValue="rows[ix].finger"
          :selections="copy(fingerOptions)" :changeCb="(value: string) => updateCb(ix, 'finger', value)" />
      </div>
      <div class="col col-3">
        <selectComp :domId="getId('finger-position-' + ix)" label="Position" :initialValue="rows[ix].fingerPosition"
          :selections="copy(positionOptions)" :changeCb="(value: string) => updateCb(ix, 'fingerPosition', value)" />
      </div>
      <div class="col col-2">
        <selectComp :domId="getId('string-' + ix)" label="String" :initialValue="rows[ix].stringNumber"
          :selections="copy(stringOptions)" :changeCb="(value: string) => updateCb(ix, 'stringNumber', value)" />
      </div>
      <div class="col col-3">
        <selectComp :domId="getId('string-position-' + ix)" label="Position" :initialValue="rows[ix].stringPosition"
          :selections="copy(positionOptions)" :changeCb="(value: string) => updateCb(ix, 'stringPosition', value)" />
      </div>
    </div>
  </dialogContainer>
</template>
