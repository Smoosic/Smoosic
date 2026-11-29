import { SuiDialogParams } from './dialog';
import { SaveOutcome } from '../../render/sui/scoreChangeState';
export declare const SuiFileUploadDialog: (parameters: SuiDialogParams) => Promise<void>;
/**
 * Tell the user a file could not be opened.  The open score is left as it is.
 * @param parameters dialog parameters
 * @param message why the file could not be read
 * @param headline title of the message
 */
export declare const showLoadError: (parameters: SuiDialogParams, message: string, headline?: string) => Promise<void>;
/**
 * Call before replacing the open score with another (New, Open, Import, Library).  If the score
 * has unsaved changes, ask the user whether to save first.  If they save in a lossy format
 * (MusicXML, MIDI...) the score is still unsaved, so ask again.  Must be called after any dialog
 * used to choose the new score has closed.
 * @param parameters dialog parameters, including the view
 * @returns true if it is OK to replace the score, false if the user cancelled
 */
export declare const confirmReplaceScore: (parameters: SuiDialogParams) => Promise<boolean>;
/**
 * Save the score to a file.
 * @param parameters dialog parameters
 * @param onClosed optional, called when the dialog closes with how it ended: the score was saved
 * in full, exported to a lossy format, or the dialog was cancelled.
 */
export declare const SuiFileSaveDialog: (parameters: SuiDialogParams, onClosed?: (outcome: SaveOutcome) => void) => Promise<void>;
export declare const SuiPrintDialog: (parameters: SuiDialogParams) => Promise<void>;
