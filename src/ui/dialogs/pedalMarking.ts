// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoPedalMarking } from '../../smo/data/staffModifiers';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { addOrReplacePedalMarking } from '../menus/staffModifier';
import { SuiComponentAdapter } from './adapter';

declare var $: any;

/**
 * Organ pedal markings
 * @category SuiDialog
 */
export class SuiPedalMarkingAdapter extends SuiComponentAdapter {
  backup: SmoPedalMarking;
  pedalMarking: SmoPedalMarking;
  changed: boolean = false;
  constructor(view: SuiScoreViewOperations, bracket: SmoPedalMarking) {
    super(view);
    this.pedalMarking = bracket;
    this.view = view;
    this.backup = new SmoPedalMarking(this.pedalMarking.serialize());
    this.backup.attrs.id = bracket.attrs.id;
    this.backup.associatedStaff = bracket.associatedStaff;
    this.view.groupUndo(true);
  }
  async cancel() {
    await addOrReplacePedalMarking(this.view, this.backup);
  }
  async remove() {
    await this.view.removeStaffModifier(this.pedalMarking);
  }
  async commit() {
    return;
  }
  get depressText() {
    return this.pedalMarking.depressText;
  }
  set depressText(val: string) {
    this.pedalMarking.depressText = val.trim();
  }
  get releaseText() {
    return this.pedalMarking.releaseText;
  }
  set releaseText(val: string) {
    this.pedalMarking.releaseText = val.trim();
  }
  get bracket() {
    return this.pedalMarking.bracket;
  }
  set bracket(val: boolean) {
    this.pedalMarking.bracket = val;
  }
  get startMark() {
    return this.pedalMarking.startMark;
  }
  set startMark(val: boolean) {
    this.pedalMarking.startMark = val;
  }
  get releaseMark() {
    return this.pedalMarking.releaseMark;
  }
  set releaseMark(val: boolean) {
    this.pedalMarking.releaseMark = val;
  }
}
