import { SuiDialogParams } from './dialog';
export type SlurNumber = 'spacing' | 'thickness' | 'xOffset' | 'yOffset' | 'position' | 'position_end' | 'cp1x' | 'cp1y' | 'cp2x' | 'cp2y' | 'orientation';
/**
 * Slur properties dialog.  Each edit is applied to the score as it is made; Cancel puts back
 * the slur as it was when the dialog opened.
 * @category SuiDialog
 */
export declare const SuiSlurAttributesDialogVue: (parameters: SuiDialogParams) => void;
