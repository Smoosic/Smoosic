import { SvgBox, Ticks, Transposable } from "../../smo/data/common";
import { SuiTracker } from "./tracker";
import { SmoSelection } from "../../smo/xform/selections";
import { SvgPage } from "./svgPageMap";
import { SmoNote } from "../../smo/data/note";
import { SuiScoreViewOperations } from "./scoreViewOperations";
import { SmoGraceNote } from "../../smo/data/noteModifiers";
import { CaretDelegate } from "./NoteEntryMediator";
type PitchHighlightType = 'selection' | 'drag-init';
export declare class NoteEntryCaret {
    static readonly STAFF_LINE_HEIGHT = 10;
    static readonly STAFF_LINE_COUNT = 5;
    static readonly STAFF_HEIGHT: number;
    static readonly LEDGER_POSITIONS_ABOVE = 6;
    static readonly LEDGER_POSITIONS_BELOW = 6;
    static readonly CARET_HEIGHT: number;
    static readonly PITCH_SELECTION_COLOR = "#933";
    static readonly PITCH_DRAG_ORIGINAL_COLOR = "#aaaaaa7f";
    static readonly VOICE_1_NOTEHEAD_COLOR = "#000000";
    static readonly VOICE_2_NOTEHEAD_COLOR = "#115511";
    static readonly VOICE_3_NOTEHEAD_COLOR = "#555511";
    static readonly VOICE_4_NOTEHEAD_COLOR = "#883344";
    static readonly VOICE_1_PREVIEW_NOTEHEAD_COLOR = "#808080";
    static readonly VOICE_2_PREVIEW_NOTEHEAD_COLOR = "#88aa88";
    static readonly VOICE_3_PREVIEW_NOTEHEAD_COLOR = "#aaaa88";
    static readonly VOICE_4_PREVIEW_NOTEHEAD_COLOR = "#c499a2";
    static readonly VOICE_1_CURSOR_RECTANGLE_COLOR = "#99aadd";
    static readonly VOICE_2_CURSOR_RECTANGLE_COLOR = "#99dd99";
    static readonly VOICE_3_CURSOR_RECTANGLE_COLOR = "#dddd99";
    static readonly VOICE_4_CURSOR_RECTANGLE_COLOR = "#dd99aa";
    static readonly DEFAULT_NOTE_DURATION: Ticks;
    static readonly DEFAULT_NOTE_MODE: 'note' | 'rest';
    caretBoundaryBox: SvgBox;
    trackingTop: number | null;
    trackingBottom: number | null;
    tracker: SuiTracker;
    view: SuiScoreViewOperations;
    selection: SmoSelection | null;
    pageDimensions: SvgBox;
    note: SmoNote | null;
    graceNote: SmoGraceNote | null;
    activeNote: Transposable | null;
    voice: number;
    vexNoteAbsoluteX: number;
    vexNoteLeftDisplacedHeadPx: number;
    vexNoteRightDisplacedHeadPx: number;
    vexNoteHeadWidth: number;
    vexNoteXShift: number;
    context: SvgPage | undefined;
    mode: 'note' | 'rest';
    duration: Ticks;
    cursorRectangleElement: SVGRectElement | null;
    pitchPreviewElement: SVGTextElement | null;
    pitchPreviewLedgerElements: SVGLineElement[];
    pitchSelectionElementId: string | null;
    pitchDragInitElementId: string | null;
    currentStaffLine: number | null;
    occupiedStaffLines: number[];
    staffLineOnMouseUp: number | null;
    staffLineOnMouseDown: number | null;
    delegate: CaretDelegate | null;
    private lastMouse;
    private targetKey;
    constructor(view: SuiScoreViewOperations, tracker: SuiTracker);
    /**
     * Put the caret on a note.  This is called every time the selection is highlighted, which also
     * happens when the score is drawn again and the selection has not changed (for instance by the
     * pass that runs when editing pauses).  What the mouse is doing on the caret, the pitch preview
     * and a pitch being dragged, is kept then, and dropped only when the caret moves to another note.
     */
    setSelection(selection: SmoSelection, graceNote?: SmoGraceNote | null): void;
    /**
     * The width of the caret: the note head's.  A slash (a VexFlow GlyphNote) has no note head
     * metrics, so it is the width of the slash VexFlow drew.
     */
    private static _headWidth;
    /**
     * Identifies the note, or the grace note on it, that the caret is on: its place in the score.
     * A copy, so it does not change when the selection it came from does.
     */
    private static _targetKey;
    /**
     * Work out where to stop tracking the mouse above and below the selected note's staff.  The caret
     * leaves room for ledger lines, but if the staff above or below (or the previous or next system) is
     * close, that room overlaps it, and the notes there could not be selected.  So tracking stops at the
     * bottom of the staff above or previous system, or the top of the page, and at the top of the staff
     * below or next system, or the bottom of the page, whichever comes first.
     */
    private _calculateTrackingLimits;
    /**
     * The vertical extent of a neighboring staff or system, for the part of it under `caretX`.
     * @param measures the measures of the neighboring staff
     * @param lineIndex which system to look in
     * @param caretX the x position of the selected note, in absolute coordinates
     * @returns the top and bottom of the measure that covers `caretX`; if none does, of all the measures
     * in that system (so the stop is conservative); null if the system has no rendered measures
     */
    private static _neighborBounds;
    /**
     * A press inside the caret.  The caret may have come to a mouse that has not moved since: an arrow
     * key brought it, or the click that selected the note.  So the press says where the mouse is, as
     * a move does.
     */
    handleMouseDown(ev: any): void;
    /**
     * Where the mouse is, from an event inside the caret: remember it, work out the staff line under
     * it, and draw the pitch preview when the line has changed.
     */
    private _trackPointer;
    handleMouseMove(ev: any): void;
    /**
     * @returns true if this mouse-up was a drop: a pitch was dragged to another staff line
     */
    handleMouseUp(ev: any): boolean;
    handleMouseClick(ev: any): void;
    private _calculateDisplacedHeadPosition;
    private _unsetPreviousSelection;
    render(): void;
    /**
     * After the caret is drawn again: if the mouse is still inside it, draw the pitch preview, and the
     * highlight of a pitch being dragged, for where the mouse is.  The staff line is worked out again
     * from the mouse position, because the staff may have moved.  If the mouse is not inside the caret
     * any more, it is as if it had left.
     */
    private _restoreInteraction;
    private _calculateCaretBoundaryBoxCoordinates;
    private _fillOccupiedStaffLines;
    private _addOccupiedStaffLine;
    private _removeOccupiedStaffLine;
    private _getPitchesFromOccupiedStaffLines;
    private _renderCursorRectangleElement;
    private _getCursorRectangleElement;
    containsPoint(ev: any): boolean;
    /**
     * The part of the caret box in which the mouse is tracked: the caret box, cut off vertically at the stop
     * points (see {@link _calculateTrackingLimits}).  Local to the page, like the caret box.
     */
    private _getTrackingBox;
    private _renderPitchPreview;
    private _unrenderPitchPreview;
    renderPitchHighlight(pitchIndex: number, highlightType?: PitchHighlightType): void;
    private _highlightNoteHead;
    /**
     * Color the glyph of a notehead's SVG group.  VexFlow 4 drew a notehead as a <path>, colored by fill
     * and stroke; VexFlow 5 draws it as music-font <text>, colored by fill alone (a stroke would thicken
     * the glyph).  Returns false if the group has no glyph.
     */
    private static _colorNoteHead;
    /**
     * Unrenders both pitch selection and drag-init highlights
     */
    private _unrenderPitchHighlight;
    /**
     * Unrenders only the pitch selection highlight (persistent red highlight)
     */
    private _unrenderPitchSelectionHighlight;
    /**
     * Unrenders only the drag-init highlight (temporary highlight during drag)
     */
    private _unrenderPitchDragInitHighlight;
    private _getPitchPreviewElement;
    private _getVoiceNoteheadColor;
    private _getVoicePreviewColor;
    private _getVoiceCursorRectangleColor;
    private _getLedgerLinePositions;
    private _createLedgerLineElement;
    /**
     * The distance from the top of the caret box down to the lowest ledger position, for converting
     * between y and staff line.
     */
    private static get _bottomOffset();
    /**
     * The staff line under the mouse.  The mouse position, once converted to SVG coordinates, is
     * measured from the top of the first page, but the caret box is local to the page the selected note
     * is on, so the caret's position has to be brought into the same coordinates first.  (Without that,
     * every page after the first reports a staff line that is a whole page too low.)
     */
    private _calculateStaffLineFromY;
    /**
     * The y of a staff line, local to the page the selected note is on (the same coordinates the
     * caret box and the elements drawn on the page use).  Callers must not subtract the page's
     * offset again.
     */
    private _calculateYFromStaffLine;
    private _unrender;
    /**
     * Forget what the mouse was doing on the caret: called when the mouse leaves the caret, and when
     * the caret moves to another note.
     */
    resetInteraction(): void;
    private _getActiveVexNote;
    private static _hasMultipleNoteHeadsOnSameLine;
    private _findPitchIndexForStaffLineAndMouseX;
}
export {};
