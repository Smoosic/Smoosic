<script setup lang="ts">
import { toRef, ref } from 'vue';
interface Props {
  commitCb: ()=>void,
  cancelCb: () => void,
  removeCb?: () => void,
  enable?: Boolean,
  enableCancelRemove?: Boolean,
  /** show one Close button (which calls commitCb) instead of OK and Cancel */
  closeOnly?: Boolean
}
const props = defineProps<Props>();
const enable =  props.enable !== undefined ? toRef(props, 'enable') : ref(true);
const enableCancelRemove = props.enableCancelRemove !== undefined ? toRef(props, 'enableCancelRemove') : ref(true);
const commitCb = props.commitCb;
const cancelCb = props.cancelCb;
const removeCb = props.removeCb;

</script>
<template>
  <div class="buttonContainer">
    <button v-if="closeOnly" class="close-button button-left btn btn-primary" :disabled="!enable" @click.prevent="commitCb">Close</button>
    <button v-if="!closeOnly" class="ok-button button-left btn btn-primary" :disabled="!enable" @click.prevent="commitCb">OK</button>
    <button v-if="!closeOnly" class="cancel-button button-center btn btn-secondary" :disabled="!enableCancelRemove" @click.prevent="cancelCb">Cancel</button>
    <button v-if="removeCb" class="button-center btn btn-secondary" :disabled="!enableCancelRemove" @click.prevent="removeCb">Remove</button>
  </div>
</template>