<script setup lang="ts">
import { reactive } from 'vue';
import dialogContainer from './dialogContainer.vue';

interface BendStep {
  type: number,
  text: string
}
interface Props {
  domId: string,
  label: string,
  steps: BendStep[],
  upType: number,
  downType: number,
  updateStepsCb: (steps: BendStep[]) => void,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, label, upType, downType, updateStepsCb, commitCb, cancelCb } = { ...props };
const steps: BendStep[] = reactive(props.steps.map((step) => ({ ...step })));
const getId = (str: string) => {
  return `${domId}-${str}`;
}
const changed = () => {
  updateStepsCb(steps.map((step) => ({ ...step })));
}
const setType = (ix: number, value: string) => {
  steps[ix].type = parseInt(value, 10);
  changed();
}
const setText = (ix: number, value: string) => {
  steps[ix].text = value;
  changed();
}
const addStep = () => {
  // a bend usually goes up, then releases back down
  const last = steps.length ? steps[steps.length - 1] : null;
  steps.push(last && last.type === upType ? { type: downType, text: '' } : { type: upType, text: 'Full' });
  changed();
}
const removeStep = (ix: number) => {
  steps.splice(ix, 1);
  changed();
}
</script>
<template>
  <dialogContainer :domId="domId" :label="label" :commitCb="commitCb" :cancelCb="cancelCb"
    :classes="'text-center mw-40 nw-40'">
    <div v-for="(step, ix) in steps" :key="ix" class="row mb-2">
      <div class="col col-4">
        <select class="form-select" :id="getId('type-' + ix)" :value="String(step.type)"
          @change="($event) => setType(ix, ($event.target as HTMLSelectElement).value)">
          <option :value="String(upType)">Up</option>
          <option :value="String(downType)">Down</option>
        </select>
      </div>
      <div class="col col-5">
        <input type="text" class="form-control" :id="getId('text-' + ix)" :value="step.text" placeholder="Full, 1/2"
          @input="($event) => setText(ix, ($event.target as HTMLInputElement).value)">
      </div>
      <div class="col col-3">
        <button type="button" class="btn btn-outline-secondary" :id="getId('remove-' + ix)"
          @click="removeStep(ix)">Remove</button>
      </div>
    </div>
    <div v-if="steps.length === 0" class="row mb-2">
      <div class="col col-12 text-start">
        <span :id="getId('no-steps')">No steps: OK removes the bend.</span>
      </div>
    </div>
    <div class="row mb-2">
      <div class="col col-12 text-start">
        <button type="button" class="btn btn-outline-secondary" :id="getId('add')" @click="addStep()">Add step</button>
      </div>
    </div>
  </dialogContainer>
</template>
