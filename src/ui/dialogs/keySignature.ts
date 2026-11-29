// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { SuiComponentAdapter } from './adapter';
import { SmoMeasure } from '../../smo/data/measure';
import { SmoOperation } from '../../smo/xform/operations';

declare var $: any;
/**
 * @category SuiDialog
 */
export class SuiKeySignatureAdapter extends SuiComponentAdapter {
  keySignature: string;
  applyToAll: boolean = false;  
  applyToSelections: boolean = false;
  applyToRemaining: boolean = false;
  edited: boolean = false;
  measure: SmoMeasure;
  constructor(view: SuiScoreViewOperations, measure: SmoMeasure) {
    super(view);
    this.measure = measure;
    this.keySignature = measure.keySignature;
  }

  async cancel() {
  }
  applySelections(selections: SmoSelection[]) {
    this.view.groupUndo(true);
    this.view.modifyColumnsSelectionsNoWait('keySignature', selections, (score, selection) => {
      SmoOperation.addKeySignature(score, selection, this.keySignature);
    });
    this.view.groupUndo(false);
  }
  async apply() {
    let minSel = this.view.tracker.getExtremeSelection(-1).selector.measure;
    let maxSel = minSel;
    let maxMeasure = this.view.score.staves[0].measures.length - 1;
    if (this.applyToAll) {
      minSel = 0;
      maxSel = maxMeasure;
    } else if (this.applyToRemaining) {
      maxSel = maxMeasure;
    } else {
      maxSel = this.view.tracker.getExtremeSelection(1).selector.measure;
    }
    const selections = SmoSelection.getMeasuresBetween(this.view.score, 
      SmoSelector.measureSelector(0, minSel), SmoSelector.measureSelector(0, maxSel));
    this.applySelections(selections);
    await this.view.updatePromise();
  }
  get applyTo() {
    if (this.applyToAll) {
      return 'all';
    }
    if (this.applyToRemaining) {
      return 'remaining';
    }
    return 'selections';
  }
  set applyTo(val: string) {
    const orig = this.applyTo;
    if (orig === val) {
      return;
    }
    this.applyToAll = false;
    this.applyToRemaining = false;
    this.applyToSelections = false;
    if (val === 'all') {
      this.applyToAll = true;
    } else if (val === 'remaining') {
      this.applyToRemaining = true;
    } else {
      this.applyToSelections = true;
    }
  }
  async commit(){
    await this.apply();
  }
  get key() {
    return this.keySignature;
  }
  set key(value: string) {
    this.keySignature = value;
  }
}
