import { SuiDialogParams } from './dialog';
/**
 * The Time Signature dialog.  Editing the fields, Apply To and Preserve music only collects choices: the score is
 * not touched until OK is clicked, and then everything is applied together as one undo step.  Cancel changes nothing.
 * @category SuiDialog
 */
export declare const SuiTimeSignatureDialogVue: (parameters: SuiDialogParams) => void;
