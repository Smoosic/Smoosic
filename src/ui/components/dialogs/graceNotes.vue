<script setup lang="ts">
import collapsableText from './collapsableText.vue';
import dialogContainer from './dialogContainer.vue';
import { GraceNoteModeState } from '../../dialogs/gracenote';
interface Props {
  domId: string,
  state: GraceNoteModeState,
  addGraceNoteCb: () => Promise<void>,
  removeGraceNoteCb: () => Promise<void>,
  slashGraceNoteCb: () => Promise<void>,
  moveLeftCb: () => Promise<void>,
  moveRightCb: () => Promise<void>,
  slurToNoteCb: () => Promise<void>,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, addGraceNoteCb, removeGraceNoteCb, slashGraceNoteCb, moveLeftCb, moveRightCb, slurToNoteCb,
  commitCb, cancelCb } = { ...props };
const state = props.state;
const getId = (str: string) => {
  return `${domId}-${str}`;
}
const buttonClass = 'btn btn-sm btn-outline-dark';
const lines: string[] = [];
lines.push(`<p class="text-muted">While a grace note is selected, the keys act on it: pitch letters, intervals (chords), lengths and dots, beams, Delete.</p>`);
lines.push(`<p class="text-muted">The left and right arrows move between the grace notes; Shift with an arrow selects more. Lines &gt; Slur slurs the selected grace notes.</p>`);
lines.push(`<p class="text-muted">Shift-G adds a grace note, Alt-G removes one. Escape or Close ends grace note mode.</p>`);
</script>
<template>
  <dialogContainer :domId="domId" :label="'Grace Notes'" :commitCb="commitCb" :cancelCb="cancelCb" :closeOnly="true">
    <div class="row mb-2 ms-2 align-items-center">
      <div class="col-auto btn-group" role="group">
        <button type="button" :class="buttonClass" :id="getId('previous-grace')" title="Previous Grace Note"
          :disabled="!state.canMoveLeft" @click.prevent="moveLeftCb"><span class="icon-arrow-left"></span></button>
        <button type="button" :class="buttonClass" :id="getId('next-grace')" title="Next Grace Note"
          :disabled="!state.canMoveRight" @click.prevent="moveRightCb"><span class="icon-arrow-right"></span></button>
        <button type="button" :class="buttonClass" :id="getId('add-grace')" title="Add Grace Note"
          @click.prevent="addGraceNoteCb"><span class="icon-plus"></span></button>
        <button type="button" :class="buttonClass" :id="getId('remove-grace')" title="Remove Grace Notes"
          :disabled="!state.hasGraceNotes" @click.prevent="removeGraceNoteCb"><span class="icon-cross"></span></button>
      </div>
      <div class="col-auto ms-2 text-muted" :id="getId('position')">{{ state.position }}</div>
    </div>
    <div class="row mb-2 ms-2 align-items-center">
      <div class="col-auto">
        <button type="button" :class="buttonClass" :id="getId('slur-to-note')" :disabled="!state.selected"
          @click.prevent="slurToNoteCb">Slur to note</button>
      </div>
      <div class="col-auto">
        <button type="button" :class="buttonClass" :id="getId('slash-grace')" :disabled="!state.selected"
          @click.prevent="slashGraceNoteCb"><span class="icon icon-smo icon-grace_slash me-1"></span>Slash</button>
      </div>
    </div>
    <collapsableText :domId="getId('grace-note-help')" :lines="lines" :initialState="false" />
  </dialogContainer>
</template>
