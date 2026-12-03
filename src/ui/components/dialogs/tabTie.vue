<script setup lang="ts">
import selectComp from './select.vue';
import dialogContainer from './dialogContainer.vue';
import { SelectOption } from '../../common';
import { SmoTabTieKind } from '../../../smo/data/staffModifiers';

interface Props {
  domId: string,
  label: string,
  initialPosition?: { top: number, left: number },
  kind: SmoTabTieKind,
  text: string,
  updateKindCb: (kind: SmoTabTieKind) => void,
  updateTextCb: (text: string) => void,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>,
  removeCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, label, commitCb, cancelCb, removeCb } = { ...props };
const getId = (str: string) => {
  return `${domId}-${str}`;
}
const kindOptions: SelectOption[] = [
  { value: 'hammerOn', label: 'Hammer-on' },
  { value: 'pullOff', label: 'Pull-off' },
  { value: 'slideUp', label: 'Slide up' },
  { value: 'slideDown', label: 'Slide down' },
  { value: 'tap', label: 'Tap' }
];
</script>
<template>
  <dialogContainer :domId="domId" :label="label" :commitCb="commitCb" :cancelCb="cancelCb" :removeCb="removeCb"
    :initialPosition="initialPosition" :classes="'text-center mw-40 nw-40'">
    <div class="row mb-2">
      <div class="col col-12">
        <selectComp :domId="getId('kind')" :label="'Kind'" :selections="kindOptions"
          :initialValue="kind" :changeCb="(value: string) => updateKindCb(value as SmoTabTieKind)" />
      </div>
    </div>
    <div class="row mb-2">
      <div class="col col-9">
        <input type="text" class="form-control" :id="getId('text')" :value="text" placeholder="H, P"
          @change="($event) => updateTextCb(($event.target as HTMLInputElement).value)">
      </div>
      <div class="col col-3 text-start">
        <span :id="getId('text-label')">Text</span>
      </div>
    </div>
  </dialogContainer>
</template>
