// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoStaffTextBracket, SmoTextBracketNumberType, SmoTextBracketStringType} from '../../smo/data/staffModifiers';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { SuiComponentAdapter } from './adapter';

declare var $: any;

/**
 * I think this is not used currently.  Allow the user to choose bracket settings for a 
 * staff group.
 * @category SuiDialog
 */
export class SuiTextBracketAdapter extends SuiComponentAdapter {
  backup: SmoStaffTextBracket;
  bracket: SmoStaffTextBracket;
  changed: boolean = false;
  constructor(view: SuiScoreViewOperations, bracket: SmoStaffTextBracket) {
    super(view);
    this.bracket = bracket;
    this.view = view;
    this.backup = new SmoStaffTextBracket(this.bracket);
    this.backup.attrs.id = bracket.attrs.id;
    this.backup.associatedStaff = bracket.associatedStaff;
  }
  async cancel() {
    if (this.changed) {
      await this.view.removeTextBracket(this.bracket);
      await this.view.addOrReplaceTextBracket(this.backup);
    }
  }
  async remove() {
    await this.view.removeStaffModifier(this.bracket);
  }
  async commit() {
  }
  async updateValue(param: SmoTextBracketNumberType, val: number) {
    const current = new SmoStaffTextBracket(this.bracket);
    this.bracket[param] = parseInt(val.toString(), 10);
    await this.view.addOrUpdateStaffModifier(current, this.bracket);
    this.changed = true;
  }
  async updateText(param: SmoTextBracketStringType, val: string) {
    const current = new SmoStaffTextBracket(this.bracket);
    this.bracket[param] = val;
    await this.view.addOrUpdateStaffModifier(current, this.bracket);
    this.changed = true;
  }
  get text() {
    return this.bracket.text;
  }
  set text(val: string) {
    this.updateText('text', val);
  }
  get superscript() {
    return this.bracket.superscript;
  }
  set superscript(val: string) {
    this.updateText('superscript', val);
  }
  get position() {
    return this.bracket.position;
  }
  set position(val: number) {
    this.updateValue('position', val);
  }
  get line() {
    return this.bracket.line;
  }
  set line(val: number) {
    this.updateValue('line', val);
  }
}
