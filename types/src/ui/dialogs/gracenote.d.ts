import { SuiDialogParams } from './dialog';
import { SmoSelector } from '../../smo/xform/selections';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
/**
 * What the grace note dialog shows: which buttons are enabled
 * @category SuiDialog
 */
export interface GraceNoteModeState {
    /** a grace note is selected */
    selected: boolean;
    /** the note has grace notes */
    hasGraceNotes: boolean;
    /** the left arrow can move: a grace note is selected and it isn't the first */
    canMoveLeft: boolean;
    /** the right arrow can move: a grace note is selected and it isn't the last */
    canMoveRight: boolean;
    /** e.g. '2 of 3', or '' */
    position: string;
}
interface GraceNoteModeSession {
    view: SuiScoreViewOperations;
    state: GraceNoteModeState;
    /** the note the grace notes are on */
    anchor: SmoSelector | null;
    /** opened from the menu before any grace note was selected */
    waiting: boolean;
    close: () => Promise<void>;
}
/**
 * The (modeless) grace note dialog.  Grace note mode is on while grace notes are selected: the view
 * operations act on them, with or without the dialog.  The dialog opens when a pitch of a grace note
 * is selected, or from the Notes menu, and the key bindings keep working while it's open.  It stays
 * open while grace notes are selected, until it is closed.
 * The event handler calls {@link SuiGraceNoteMode.sync} after each key and click.
 * @category SuiDialog
 */
export declare class SuiGraceNoteMode {
    static session: GraceNoteModeSession | null;
    /** the dialog is being opened (a grace note is being added first) */
    static opening: boolean;
    static isOpen(): boolean;
    /**
     * Update the dialog for the current selection, or close it when no grace note is selected any
     * more, unless the dialog was opened from the menu and the same note is still selected.
     */
    static sync(): Promise<void>;
    /**
     * Set the button state from the selection
     */
    static refresh(): void;
    /**
     * Close the dialog.  A selected grace note stays selected, with no pitch selected.
     */
    static close(): Promise<void>;
}
/**
 * Open the grace note dialog.  If it's already open, it's refreshed.
 * @category SuiDialog
 */
export declare const SuiGraceNoteDialog: (parameters: SuiDialogParams) => Promise<void>;
export {};
