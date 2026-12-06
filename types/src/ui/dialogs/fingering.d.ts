import { SuiDialogParams } from './dialog';
/**
 * One row of the dialog, as text for the selects
 * @internal
 */
export interface FingeringRow {
    finger: string;
    fingerPosition: string;
    stringNumber: string;
    stringPosition: string;
}
/**
 * Fingering dialog: for each pitch of the first selected note, lowest first, a finger number and a
 * string number, each with a position.  OK applies the rows to all the selected notes, by pitch position.
 * @category SuiDialog
 */
export declare const SuiFingeringDialogVue: (parameters: SuiDialogParams) => void;
