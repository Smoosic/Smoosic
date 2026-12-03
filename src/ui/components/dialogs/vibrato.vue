<script setup lang="ts">
import toggle from './toggle.vue';
import dialogContainer from './dialogContainer.vue';

interface Props {
  domId: string,
  label: string,
  initialPosition?: { top: number, left: number },
  harsh: boolean,
  updateHarshCb: (harsh: boolean) => void,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>,
  removeCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, label, commitCb, cancelCb, removeCb } = { ...props };
const getId = (str: string) => {
  return `${domId}-${str}`;
}
</script>
<template>
  <dialogContainer :domId="domId" :label="label" :commitCb="commitCb" :cancelCb="cancelCb" :removeCb="removeCb"
    :initialPosition="initialPosition" :classes="'text-center mw-40 nw-40'">
    <div class="row justify-content-start mb-2">
      <div class="checkbox-input-toggle-div">
        <toggle :domId="getId('harsh')" :label="'Harsh'" :initialValue="harsh"
          :changeCb="(value: boolean) => updateHarshCb(value)" />
      </div>
    </div>
  </dialogContainer>
</template>
