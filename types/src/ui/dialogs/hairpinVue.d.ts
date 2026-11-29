import { SuiDialogParams } from './dialog';
export type SmoHairpinNumberParams = 'xOffsetLeft' | 'xOffsetRight' | 'yOffset' | 'height' | 'position';
/**
 * Hairpin (crescendo/decrescendo) properties dialog.  Each edit is applied to the score as it is
 * made; Cancel puts back the hairpin as it was when the dialog opened.
 * @category SuiDialog
 */
export declare const SuiHairpinAttributesDialogVue: (parameters: SuiDialogParams) => void;
