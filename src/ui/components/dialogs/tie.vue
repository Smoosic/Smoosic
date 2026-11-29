<script setup lang="ts">
import numberInputApp from './numberInput.vue';
import selectComp from './select.vue';
import dialogContainer from './dialogContainer.vue';
import { SelectOption } from '../../common';
import { TieNumber, TieLineRow } from '../../dialogs/tieVue';

interface Props {
  domId: string,
  label: string,
  initialPosition?: { top: number, left: number },
  cp1: number,
  cp2: number,
  first_x_shift: number,
  last_x_shift: number,
  y_shift: number,
  tie_spacing: number,
  fromOptions: SelectOption[],
  toOptions: SelectOption[],
  lineRows: TieLineRow[],
  updateNumberCb: (param: TieNumber, value: number) => void,
  updateLineCb: (row: number, side: 'from' | 'to', value: number) => void,
  commitCb: () => Promise<void>,
  cancelCb: () => Promise<void>,
  removeCb: () => Promise<void>
}
const props = defineProps<Props>();
const { domId, label, commitCb, cancelCb, removeCb } = { ...props };
const getId = (str: string) => {
  return `${domId}-${str}`;
}
// each select component marks its own options active, so give each one its own copy
const copyOptions = (options: SelectOption[]) => options.map((o) => ({ ...o }));
const rowOptions = props.lineRows.map(() => ({ from: copyOptions(props.fromOptions), to: copyOptions(props.toOptions) }));
</script>
<template>
  <dialogContainer :domId="domId" :label="label" :commitCb="commitCb" :cancelCb="cancelCb" :removeCb="removeCb"
    :initialPosition="initialPosition" :classes="'text-center mw-40 nw-40'">
    <div class="row mb-2" v-for="(row, ix) in lineRows" :key="ix">
      <div class="col col-6">
        <selectComp :domId="getId(`line-${ix + 1}-from`)" :label="'From Note'" :selections="rowOptions[ix].from"
          :initialValue="String(row.from)" :changeCb="(value: string) => updateLineCb(ix, 'from', parseInt(value, 10))" />
      </div>
      <div class="col col-6">
        <selectComp :domId="getId(`line-${ix + 1}-to`)" :label="'To Note'" :selections="rowOptions[ix].to"
          :initialValue="String(row.to)" :changeCb="(value: string) => updateLineCb(ix, 'to', parseInt(value, 10))" />
      </div>
    </div>
    <div class="group">
      <div class="grow-row">
        <numberInputApp :domId="getId('cp1')" :initialValue="cp1" :precision="0" :minValue="-1000" :maxValue="1000" label="Control Point 1"
          :changeCb="(value: number) => updateNumberCb('cp1', value)" :inline="true" />
        <numberInputApp :domId="getId('cp2')" :initialValue="cp2" :precision="0" :minValue="-1000" :maxValue="1000" label="Control Point 2"
          :changeCb="(value: number) => updateNumberCb('cp2', value)" :inline="true" />
      </div>
    </div>
    <div class="group">
      <div class="grow-row">
        <numberInputApp :domId="getId('first-x-shift')" :initialValue="first_x_shift" :precision="0" :minValue="-1000" :maxValue="1000" label="X Offset 1"
          :changeCb="(value: number) => updateNumberCb('first_x_shift', value)" :inline="true" />
        <numberInputApp :domId="getId('last-x-shift')" :initialValue="last_x_shift" :precision="0" :minValue="-1000" :maxValue="1000" label="X Offset 2"
          :changeCb="(value: number) => updateNumberCb('last_x_shift', value)" :inline="true" />
      </div>
    </div>
    <div class="group">
      <div class="grow-row">
        <numberInputApp :domId="getId('y-shift')" :initialValue="y_shift" :precision="0" :minValue="-1000" :maxValue="1000" label="Y Offset"
          :changeCb="(value: number) => updateNumberCb('y_shift', value)" :inline="true" />
        <numberInputApp :domId="getId('tie-spacing')" :initialValue="tie_spacing" :precision="0" label="Tie Spacing"
          :changeCb="(value: number) => updateNumberCb('tie_spacing', value)" :inline="true" />
      </div>
    </div>
  </dialogContainer>
</template>
