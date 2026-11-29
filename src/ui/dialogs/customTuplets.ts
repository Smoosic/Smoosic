// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { SuiComponentAdapter } from './adapter';
import {MakeTupletOperation} from "../../smo/xform/operations";

declare var $: any;

/**
 * @category SuiDialog
 */
export class SuiCustomTupletAdapter extends SuiComponentAdapter {
    makeTuplet: MakeTupletOperation = {
        numNotes: 3,
        notesOccupied: 2,
        ratioed: false,
        bracketed: true
    };
    constructor(view: SuiScoreViewOperations) {
        super(view);
    }
    async commit(){
        await this.view.makeTuplet(this.makeTuplet);
    }
    async cancel() {
    }
    get numNotes() {
        return this.makeTuplet.numNotes;
    }
    set numNotes(value: number) {
        if (value < 1) {
            value = 1;
        }
        this.makeTuplet.numNotes = value;
    }
    get notesOccupied() {
        return this.makeTuplet.notesOccupied;
    }
    set notesOccupied(value: number) {
        if (value < 1) {
            value = 1;
        }
        this.makeTuplet.notesOccupied = value;
    }
    get ratioed(): boolean {
        return this.makeTuplet.ratioed;
    }
    set ratioed(value: boolean) {
        this.makeTuplet.ratioed = value;
    }
    get bracketed(): boolean {
        return this.makeTuplet.bracketed;
    }
    set bracketed(value: boolean) {
        this.makeTuplet.bracketed = value;
    }
}
