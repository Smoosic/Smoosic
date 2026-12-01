<script setup lang="ts">
import dialogContainer from './dialogContainer.vue';

interface Props {
  domId: string,
  label: string,
  pitchLabels: string[],
  texts: string[],
  updateTextCb: (pitchIndex: number, text: string) => void,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, label, pitchLabels, texts, updateTextCb, commitCb, cancelCb } = { ...props };
const getId = (str: string) => {
  return `${domId}-${str}`;
}
</script>
<template>
  <dialogContainer :domId="domId" :label="label" :commitCb="commitCb" :cancelCb="cancelCb"
    :classes="'text-center mw-40 nw-40'">
    <div class="row mb-2">
      <div class="col col-12 text-start">
        <span :id="getId('help')">Text to show on the tab instead of the fret number, such as x for a muted string.
          Leave blank for the fret number.</span>
      </div>
    </div>
    <div v-if="pitchLabels.length === 0" class="row mb-2">
      <div class="col col-12 text-start">
        <span :id="getId('no-pitches')">Select a note with pitches.</span>
      </div>
    </div>
    <div v-for="(pitchLabel, ix) in pitchLabels" :key="ix" class="row mb-2">
      <div class="col col-9">
        <input type="text" class="form-control" :id="getId('text-' + ix)" :value="texts[ix]"
          @input="($event) => updateTextCb(ix, ($event.target as HTMLInputElement).value)">
      </div>
      <div class="col col-3 text-start">
        <span :id="getId('label-' + ix)">{{ pitchLabel }}</span>
      </div>
    </div>
  </dialogContainer>
</template>
