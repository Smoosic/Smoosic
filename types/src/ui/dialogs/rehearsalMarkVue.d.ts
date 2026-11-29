import { SuiDialogParams } from './dialog';
/**
 * Properties dialog for an existing SmoRehearsalMark. Opened by the modifier factory when the
 * rehearsal mark is selected (specs/025-rehearsal-mark-dialog). Each edit is applied to the score
 * as it is made; Cancel puts back the mark as it was when the dialog opened. Position is
 * intentionally not editable.
 * @category SuiDialog
 */
export declare const SuiRehearsalMarkDialogVue: (parameters: SuiDialogParams) => void;
