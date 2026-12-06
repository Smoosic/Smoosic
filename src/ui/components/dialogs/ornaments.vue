<script setup lang="ts">
import dialogContainer from './dialogContainer.vue';
import { DialogButtonDefinition } from '../../buttons/button';
import buttonGroup from './buttonGroup.vue';
import selectComp from './select.vue';
import toggle from './toggle.vue';
import { SelectOption } from '../../common';

interface Props {
  domId: string,
  basic: DialogButtonDefinition[],
  jazz: DialogButtonDefinition[],
  options: { available: boolean, version: number, accidentalAbove: string, accidentalBelow: string, delayed: boolean },
  accidentalOptions: SelectOption[],
  accidentalAboveCb: (value: string) => Promise<void>,
  accidentalBelowCb: (value: string) => Promise<void>,
  delayedCb: (value: boolean) => Promise<void>,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, basic, jazz, options, accidentalOptions, accidentalAboveCb, accidentalBelowCb, delayedCb,
  commitCb, cancelCb } = { ...props };
const getId = (str: string) => {
  return `${domId}-${str}`;
}
// each select gets its own copy of the options
const accidentals = () => accidentalOptions.map((opt) => ({ ...opt }));
</script>
<template>
  <dialogContainer :domId="domId" :commitCb="commitCb" :cancelCb="cancelCb" label="Ornaments">
    <div class="row nw-40">
      <buttonGroup :label="'Basic'" :buttonDefs="basic" :domId="getId('shape-buttons')"
        :commonClasses="'btn btn-sm btn-outline-dark me-2'" />
    </div>
    <div class="row nw-40">
      <buttonGroup :label="'Jazz'" :buttonDefs="jazz" :domId="getId('head-buttons')"
        :commonClasses="'btn btn-sm btn-outline-dark me-2'" />
    </div>
    <div v-if="options.available" :key="options.version" class="row nw-40 mt-2" :id="getId('ornament-options')">
      <div class="col col-12 text-start mb-1">Trill, mordent and turn</div>
      <div class="col col-4">
        <selectComp :domId="getId('accidental-above')" label="Accidental above" :initialValue="options.accidentalAbove"
          :selections="accidentals()" :changeCb="accidentalAboveCb" />
      </div>
      <div class="col col-4">
        <selectComp :domId="getId('accidental-below')" label="Accidental below" :initialValue="options.accidentalBelow"
          :selections="accidentals()" :changeCb="accidentalBelowCb" />
      </div>
      <div class="col col-4 checkbox-input-toggle-div">
        <toggle :domId="getId('delayed')" :label="'Delayed'" :initialValue="options.delayed" :changeCb="delayedCb" />
      </div>
    </div>
  </dialogContainer>
</template>
