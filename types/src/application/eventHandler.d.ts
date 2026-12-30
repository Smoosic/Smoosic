import { KeyEvent } from '../smo/data/common';
import { SuiExceptionHandler } from '../ui/exceptions';
import { Qwerty } from '../ui/qwerty';
import { SuiPiano } from '../render/sui/piano';
import { CompleteNotifier } from '../ui/common';
import { SuiTracker } from '../render/sui/tracker';
import { SuiScoreViewOperations } from '../render/sui/scoreViewOperations';
import { BrowserEventSource } from '../ui/eventSource';
import { SuiKeyCommands } from './keyCommands';
import { KeyBinding, ModalEventHandler } from './common';
import { ModifierTab, SmoSelector } from '../smo/xform/selections';
import { SuiMenuManager } from '../ui/menus/manager';
import { SmoConfiguration } from './configuration';
import { NoteEntryCaret } from '../render/sui/NoteEntryCaret';
import { NoteEntryMediator } from "../render/sui/NoteEntryMediator";
import { SuiNavigation } from '../render/sui/configuration';
/**
 * Handle keyboard/mouse events, and pass them to the renderer and other UI elements.
 * @category SuiApplication
 */
export interface EventHandlerParams {
    view: SuiScoreViewOperations;
    eventSource: BrowserEventSource;
    tracker: SuiTracker;
    navigation: SuiNavigation;
    keyCommands: SuiKeyCommands;
    menus: SuiMenuManager;
    completeNotifier: CompleteNotifier;
    keyBindings: KeyBinding[];
    config: SmoConfiguration;
}
/**
 * this is the default keyboard/mouse handler for smoosic in application mode.
 * It diverts key events to tracker or key commmands as appropriate, and mouse events to
 * tracker.  Modal elements take this control away temporarily.
 *
 * It also handles some global events such as window resize and scroll of the music region.
 * @category SuiApplication
*/
export declare class SuiEventHandler implements ModalEventHandler {
    static reentry: boolean;
    static keyboardUi: Qwerty;
    static showQwerty(): void;
    static instance: SuiEventHandler;
    static debugMask: number;
    static altKeyPressed: boolean;
    static ctrlKeyPressed: boolean;
    static shiftKeyPressed: boolean;
    view: SuiScoreViewOperations;
    eventSource: BrowserEventSource;
    tracker: SuiTracker;
    keyBind: KeyBinding[];
    completeNotifier: CompleteNotifier;
    keyCommands: SuiKeyCommands;
    resizing: boolean;
    undoStatus: number;
    trackScrolling: boolean;
    config: SmoConfiguration;
    keyHandlerObj: any;
    menus: SuiMenuManager;
    piano: SuiPiano | null;
    exhandler: SuiExceptionHandler;
    navigation: SuiNavigation;
    noteEntryCaret: NoteEntryCaret;
    noteEntryMediator: NoteEntryMediator;
    private clickEndsDrop;
    constructor(params: EventHandlerParams);
    private handleScrollEventDefer;
    handleScrollEvent(): void;
    createPiano(): void;
    resizeEvent(): void;
    createModifierDialog(modifierSelection: ModifierTab): import("./exports").SuiDialogBase | null;
    /**
     * Grace note mode is on while grace notes are selected: the keys act on them.  The grace note
     * dialog opens when a pitch of a grace note becomes selected (by a click on its head, or the keys
     * that choose a pitch of a chord), not when a grace note does.  Once open, it updates or closes
     * itself for the new selection.
     */
    syncGraceNoteMode(): Promise<void>;
    trackerModifierSelect(ev: KeyEvent): void;
    bindResize(): void;
    get renderElement(): Element;
    static get editorKeyBindingDefaults(): KeyBinding[];
    static get trackerKeyBindingDefaults(): KeyBinding[];
    helpControls(): void;
    menuHelp(): void;
    keyUp(evdata: any): void;
    handleMetaKeyDown(evdata: any): void;
    evKey(evdata: any): Promise<void>;
    mouseMove(ev: any): void;
    /**
     * The grace note of a selected note that a click landed on, if any.  The note entry caret covers the
     * selected note and its grace notes, so these clicks are found before the caret gets them.  A click
     * on the grace note the caret is on goes on to the caret (see {@link isSelectedGraceNote}).
     */
    clickedGraceNote(ev: any): {
        selector: SmoSelector;
        index: number;
    } | null;
    /**
     * The clicked grace note is the one grace note that is selected, and its note is the one note
     * that is selected.  The note entry caret is on it, so the click is the caret's, as a click on
     * the selected note is: it selects a pitch, or adds one.  With several notes selected the caret
     * is not on the grace note, and a click on it selects it as any other click on a grace note does.
     */
    isSelectedGraceNote(grace: {
        selector: SmoSelector;
        index: number;
    }): boolean;
    mouseClick(ev: any): Promise<void>;
    mouseUp(ev: any): void;
    mouseDown(ev: any): Promise<void>;
    bindEvents(): void;
}
