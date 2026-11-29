import { SuiDialogParams } from './dialog';
export declare const SuiInstrumentDialogVue: (parameters: SuiDialogParams) => void;
/**
 * Create Part.  Asks for the new part's instrument, name, abbreviation and where it goes in the score,
 * and creates it in one undo step.  The place is counted from 1; one more than the number of staves
 * is after the last staff.  A part with two staves is never split by the new part.
 * @category SuiDialog
 */
export declare const SuiCreatePartVue: (parameters: SuiDialogParams) => void;
