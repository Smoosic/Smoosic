// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoTempo, SmoTempoNumberAttribute, SmoTempoStringAttribute, SmoTempoBooleanAttribute } from '../../smo/data/measureModifiers';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { SuiComponentAdapter } from './adapter';
import { SmoMeasure } from '../../smo/data/measure';

declare var $: any;
/**
 * Manage tempo map for the score
 * @category SuiDialog
 */
export class SuiTempoAdapter extends SuiComponentAdapter {
  SmoTempo: SmoTempo;
  backup: SmoTempo;
  applyToAllVal: boolean = false;  
  applyToSelection: boolean = false;
  edited: boolean = false;
  measure: SmoMeasure;
  constructor(view: SuiScoreViewOperations, measure: SmoMeasure) {
    super(view);
    this.measure = measure;
    this.SmoTempo = new SmoTempo(measure.tempo);
    this.backup = new SmoTempo(this.SmoTempo);
  }
  writeNumber(param: SmoTempoNumberAttribute, value: number) {
    this.SmoTempo[param] = value;
    this.view.updateTempoScore(this.measure, this.SmoTempo, this.applyToAll, this.applyToSelection);
    this.edited = true;
  }
  writeBoolean(param: SmoTempoBooleanAttribute, value: boolean) {
    this.SmoTempo[param] = value;
    this.view.updateTempoScore(this.measure, this.SmoTempo, this.applyToAll, this.applyToSelection);
    this.edited = true;
  }
  writeString(param: SmoTempoStringAttribute, value: string) {
    (this.SmoTempo as any)[param] = value;
    this.view.updateTempoScore(this.measure, this.SmoTempo, this.applyToAll, this.applyToSelection);
    this.edited = true;
  }
  async remove() {
    await this.view.removeTempo(this.measure, this.SmoTempo, this.applyToAll, this.applyToSelection);
  }
  async cancel() {
    await this.view.updateTempoScore(this.measure, this.backup, this.applyToAll, this.applyToSelection);
  }
  get applyToAll() {
    return this.applyToAllVal;
  }
  set applyToAll(val: boolean) {
    this.applyToAllVal = val;
    this.view.updateTempoScore(this.measure, this.SmoTempo, this.applyToAll, this.applyToSelection);
    this.edited = true;
  }
  async commit(){
  }
  get tempoText() {
    return this.SmoTempo.tempoText;
  }
  set tempoText(value: string) {
    this.writeString('tempoText', value);
  }
  get tempoMode() {
    return this.SmoTempo.tempoMode;
  }
  set tempoMode(value: string) {
    this.writeString('tempoMode', value);
  }
  get customText() {
    return this.SmoTempo.customText;
  }
  set customText(value: string) {
    this.writeString('customText', value);
  }
  get bpm() {
    return this.SmoTempo.bpm;
  }
  set bpm(value: number) {
    this.writeNumber('bpm', value);
  }
  get display() {
    return this.SmoTempo.display;
  }
  set display(value: boolean) {
    this.writeBoolean('display', value);
  }
  get beatDuration() {
    return this.SmoTempo.beatDuration;
  }
  set beatDuration(value: number) {
    this.writeNumber('beatDuration', value);
  }
  get yOffset() {
    return this.SmoTempo.yOffset;
  }
  set yOffset(value: number) {
    this.writeNumber('yOffset', value);
  }
}
