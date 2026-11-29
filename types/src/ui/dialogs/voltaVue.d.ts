import { SuiDialogParams } from './dialog';
export type SmoVoltaNumberParam = 'startBar' | 'endBar' | 'xOffsetStart' | 'xOffsetEnd' | 'yOffset' | 'number';
/**
 * Volta (aka 2nd ending) properties dialog.  Each edit is applied to the score as it is made;
 * Cancel puts back the volta as it was when the dialog opened.
 * @category SuiDialog
 */
export declare const SuiVoltaAttributeDialogVue: (parameters: SuiDialogParams) => void;
