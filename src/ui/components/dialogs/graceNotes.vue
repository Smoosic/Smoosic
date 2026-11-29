<script setup lang="ts">
import collapsableText from './collapsableText.vue';
import dialogContainer from './dialogContainer.vue';
import { ref, Ref } from 'vue';
interface Props {
  domId: string,
  addGraceNoteCb: () => Promise<void>,
  removeGraceNoteCb: () => Promise<void>,
  slashGraceNoteCb: () => Promise<void>,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, addGraceNoteCb, removeGraceNoteCb, slashGraceNoteCb, commitCb, cancelCb } = { ...props };
const getId = (str) => {
  return `${domId}-${str}`;
}
const buttonClass = 'btn btn-outline-secondary mx-3 float-start no-vertical-padding';
const rowClass = 'row mb-3 align-items-center';
const lines: string[] = [];
lines.push(`<p class="text-muted">Use hot keys shift-G to add, alt-G to remove.</p>`);
lines.push(`<p class="text-muted">Use hot key alt-L to select grace notes.</p>`);
</script>
<template>
  <dialogContainer :domId="domId" :label="'Grace Notes'" :commitCb="commitCb" :cancelCb="cancelCb">
    <div :class="rowClass">
      <div class="col col-6">
        <span class="float-end" :for="getId('add-button')">Add Grace Note</span>
      </div>
      <div class="col col-6">
        <button :id="getId('add-button')" @click.prevent="addGraceNoteCb" :class="buttonClass">
          <span class="icon icon-smo icon-grace_note  me-2 h4"></span>
          <span class="ms-2">shift-G</span>
        </button>
      </div>
    </div>
    <div :class="rowClass">
      <div class="col col-6">
        <span class="float-end" :for="getId('remove-button')">Remove Grace Note</span>
      </div>
      <div class="col col-6">
        <button :id="getId('remove-button')" @click.prevent="removeGraceNoteCb" :class="buttonClass">
          <span class="icon icon-smo icon-grace_remove me-2 h4"></span>
          <span class="ms-2">alt-G</span>
        </button>
      </div>
    </div>
    <div :class="rowClass">
      <div class="col col-6">
        <span class="float-end" :for="getId('slash-button')">Toggle Slash</span>
      </div>
      <div class="col col-6">
        <button :id="getId('slash-button')" @click.prevent="slashGraceNoteCb" :class="buttonClass">
          <div class="col align-self-start">
            <span class="icon icon-smo icon-grace_slash  me-2 h4"></span>
            <span class="ms-2"></span>
          </div>
        </button>
      </div>
    </div>
    <collapsableText :domId="getId('grace-note-help')" :lines="lines" :initialState="false" />
  </dialogContainer>
</template>