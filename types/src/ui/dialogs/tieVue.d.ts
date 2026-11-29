import { SuiDialogParams } from './dialog';
export type TieNumber = 'tie_spacing' | 'cp1' | 'cp2' | 'first_x_shift' | 'last_x_shift' | 'y_shift';
/**
 * One row of the tie dialog: which pitch of the first chord is tied to which pitch of the
 * second.  -1 means no line for that row.
 * @category SuiDialog
 */
export interface TieLineRow {
    from: number;
    to: number;
}
/**
 * Tie properties dialog: the shape of the tie, and which pitches of the two chords are tied
 * together.  Each edit is applied to the score as it is made; Cancel puts back the tie as it
 * was when the dialog opened.
 * @category SuiDialog
 */
export declare const SuiTieAttributesDialogVue: (parameters: SuiDialogParams) => void;
