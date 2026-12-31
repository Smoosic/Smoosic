import { SuiMapper, SuiRendererBase } from './mapper';
import { StrokeInfo } from './svgHelpers';
import { SmoSelection, SmoSelector, ModifierTab } from '../../smo/xform/selections';
import { SmoScore } from '../../smo/data/score';
import { SvgBox, KeyEvent, keyHandler } from '../../smo/data/common';
import { SuiScroller } from './scroller';
import { SmoMeasure } from '../../smo/data/measure';
import { TrackerDelegate } from "./NoteEntryMediator";
export interface TrackerKeyHandler {
    moveHome: keyHandler;
    moveEnd: keyHandler;
    moveSelectionRight: keyHandler;
    moveSelectionLeft: keyHandler;
    moveSelectionUp: keyHandler;
    moveSelectionDown: keyHandler;
    moveSelectionRightMeasure: keyHandler;
    moveSelectionLeftMeasure: keyHandler;
    advanceModifierSelection: keyHandler;
    growSelectionRight: keyHandler;
    growSelectionLeft: keyHandler;
    moveSelectionPitchUp: keyHandler;
    moveSelectionPitchDown: keyHandler;
}
/**
 * SuiTracker
 * A tracker maps the UI elements to the logical elements ,and allows the user to
 *  move through the score and make selections, for navigation and editing.
 * @category SuiRender
 */
export declare class SuiTracker extends SuiMapper implements TrackerKeyHandler {
    idleTimer: number;
    /** the selected pitch of a selected grace note, or -1 */
    gracePitchIndex: number;
    /** the id of the grace note that pitch is of: it isn't the selected pitch of any other grace note */
    gracePitchNote: string;
    musicCursorGlyph: SVGSVGElement | null;
    deferPlayAdvance: boolean;
    delegate: TrackerDelegate | null;
    static get strokes(): Record<string, StrokeInfo>;
    constructor(renderer: SuiRendererBase, scroller: SuiScroller);
    get renderElement(): Element;
    get score(): SmoScore | null;
    getIdleTime(): number;
    playSelection(artifact: SmoSelection): void;
    deferNextAutoPlay(): void;
    getSelectedModifier(): ModifierTab | null;
    getSelectedModifiers(): ModifierTab[];
    static serializeEvent(evKey: KeyEvent | null): any;
    advanceModifierSelection(keyEv?: KeyEvent): void;
    /**
     * After the selected marking of the one selected note changed: put the note entry caret on the
     * grace note that is selected now, or back on the note.  A grace note has no outline, so the
     * caret is what shows it.
     */
    _moveCaretToSelection(): void;
    static stringifyBox(box: SvgBox): string;
    _getOffsetSelection(offset: number): SmoSelector;
    getSelectedGraceNotes(): ModifierTab[];
    isGraceNoteSelected(): boolean;
    /**
     * The note whose grace notes are selected, and the indices of the selected grace notes in order.
     * Null if no grace note is selected.
     */
    getSelectedGraceIndices(): {
        selection: SmoSelection;
        indices: number[];
    } | null;
    /**
     * Select grace notes of a note by index, after the note has been drawn.  The note becomes the
     * selection.  Indices past the end are ignored; if none are left, the note is selected.
     * @param selector the note
     * @param indices indices of its grace notes
     * @returns true if a grace note was selected
     */
    selectGraceNotes(selector: SmoSelector, indices: number[]): boolean;
    /**
     * Move the grace note selection to the grace note before or after.  It stops at the first and last
     * grace note, and doesn't move on to the note.  With several selected, it moves from the first (left)
     * or the last (right); at the end it selects just that one.
     * @param offset -1 for the one before, 1 for the one after
     * @returns true if the selection changed
     */
    moveGraceNoteSelection(offset: number): boolean;
    _growGraceNoteSelections(offset: number): void;
    get autoPlay(): boolean;
    growSelectionRight(): void;
    _growSelectionRight(skipPlay: boolean): number;
    moveHome(keyEvent?: KeyEvent): void;
    moveEnd(keyEvent?: KeyEvent): void;
    growSelectionRightMeasure(): void;
    growSelectionLeft(): number;
    moveSelectionRight(): void;
    moveSelectionLeft(): void;
    moveSelectionLeftMeasure(): void;
    moveSelectionRightMeasure(): void;
    _moveSelectionMeasure(offset: number): void;
    _moveStaffOffset(offset: number): void;
    /**
     * Set a specific pitch index (called by caret for mouse clicks)
     * This updates the visual pitch selection without modifying data
     */
    setPitchIndex(index: number): void;
    getPitchIndex(): number;
    clearPitchIndex(): void;
    /**
     * The selected pitch of the one selected grace note of the one selected note, or -1.  The note
     * entry caret shows the pitch, and the caret is on a grace note only while one note is selected.
     */
    getGracePitchIndex(): number;
    /**
     * Select a pitch of the one selected grace note, or none, and show it on the note entry caret.
     * With several grace notes selected, or a pitch the grace note doesn't have, none is selected.
     * The pitch is that grace note's: when another grace note is selected, none is selected.
     * @param index the pitch, or -1 for none
     */
    setGracePitchIndex(index: number): void;
    _moveSelectionPitch(index: number): void;
    moveSelectionPitchUp(): void;
    moveSelectionPitchDown(): void;
    moveSelectionUp(): void;
    moveSelectionDown(): void;
    containsArtifact(): boolean;
    /**
     * Set absolute location of selection
     * @param nselector
     * @param skipPlay
     * @returns
     */
    replaceSelection(nselector: SmoSelector, skipPlay: boolean): void;
    getFirstMeasureOfSelection(): SmoMeasure | null;
    getSelectedMeasures(): SmoSelection[];
    _addSelection(selection: SmoSelection): void;
    _selectBetweenSelections(s1o: SmoSelection, s2o: SmoSelection): void;
    selectSuggestion(ev: KeyEvent, deferHighlightSelection?: boolean): void;
    _setModifierAsSuggestion(artifact: ModifierTab): void;
    _setArtifactAsSuggestion(artifact: SmoSelection): void;
    _highlightModifier(): void;
    _highlightActiveVoice(selection: SmoSelection): void;
    /**
     * Replace the selection with all the notes of one voice in every measure that has a selection.
     * The whole of each measure is used, not just the selected notes.  Only notes that have been
     * rendered can be selected.  This changes only the selection: it makes no change to the score,
     * creates no voice, and records no undo.  If there are no notes to select, nothing changes.
     * @param voice the voice to select (0-3)
     * @returns true if the selection was replaced
     */
    selectVoice(voice: number): boolean;
    selectActiveVoice(): void;
    highlightSelection(): void;
    /**
     * Boxes are divided up into lines/systems already.  But we need
     * to put the correct box on the correct page.
     * @param boxes
     */
    drawSelectionRects(boxes: SvgBox[]): void;
    _drawRect(pBox: SvgBox | SvgBox[], strokeName: string): void;
}
