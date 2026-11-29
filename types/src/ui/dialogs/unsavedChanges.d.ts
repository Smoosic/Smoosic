import { SuiDialogParams } from './dialog';
import { UnsavedChoice } from '../../render/sui/scoreChangeState';
/**
 * Ask the user whether to save, discard or keep the open score before another score replaces it.
 * Resolves after the dialog has closed, so the caller is free to open another dialog.
 * See `confirmReplaceScore` in fileDialogs.ts, which uses this and the Save dialog.
 * @param parameters dialog parameters, including the view
 * @returns the user's choice; closing the dialog with Escape or Cancel is 'cancel'
 */
export declare const askUnsavedChoice: (parameters: SuiDialogParams) => Promise<UnsavedChoice>;
