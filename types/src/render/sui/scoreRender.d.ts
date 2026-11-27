import { SvgBox, SvgPoint } from '../../smo/data/common';
import { SmoMeasure } from '../../smo/data/measure';
import { SmoScore } from '../../smo/data/score';
import { SmoTextGroup } from '../../smo/data/scoreText';
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { SmoNote } from '../../smo/data/note';
import { SmoSystemStaff } from '../../smo/data/systemStaff';
import { StaffModifierBase } from '../../smo/data/staffModifiers';
import { SuiMapper } from './mapper';
import { VxSystem } from '../vex/vxSystem';
import { SuiLayoutFormatter, RenderedPage } from './formatter';
import { DrawnLayout, LineLayout } from './layoutSnapshot';
import { layoutDebug } from './layoutDebug';
import { SmoRenderConfiguration, SuiNavigation } from './configuration';
import { UndoBuffer } from '../../smo/xform/undo';
import { SvgPageMap, SvgPage } from './svgPageMap';
import { Note } from '../../common/vex';
/**
 * a renderer creates the SVG render context for vexflow from the given element. Then it
 * renders the initial score.
 * @category SuiRender
 */
export interface ScoreRenderParams {
    elementId: any;
    score: SmoScore;
    config: SmoRenderConfiguration;
    undoBuffer: UndoBuffer;
    debug: layoutDebug;
}
/**
 * @category SuiRender
 */
export interface MapParameters {
    vxSystem: VxSystem;
    measuresToBox: SmoMeasure[];
    modifiersToBox: StaffModifierBase[];
    printing: boolean;
    /** the staff markings that covered the line when it was drawn, see markingsForMeasures */
    markings?: string;
    /**
     * true if a measure of the line had been replaced by a new object since the last layout.  The
     * line has to be drawn again once the formatter has run.
     */
    replaced?: boolean;
}
/**
 * This module renders the entire score.  It calculates the layout first based on the
 * computed dimensions.
  * @category SuiRender
**/
export declare class SuiScoreRender {
    constructor(params: ScoreRenderParams);
    debug: layoutDebug;
    elementId: any;
    startRenderTime: number;
    formatter: SuiLayoutFormatter | null;
    vexContainers: SvgPageMap;
    score: SmoScore | null;
    navigation: SuiNavigation;
    measureMapper: SuiMapper | null;
    /** lines that have been drawn by the pass in progress and are waiting to be measured */
    measuresToMap: Map<number, MapParameters>;
    viewportChanged: boolean;
    renderTime: number;
    backgroundRender: boolean;
    static debugMask: number;
    renderedPages: Record<number, RenderedPage | null>;
    _autoAdjustRenderTime: boolean;
    lyricsToOffset: Map<number, VxSystem>;
    renderingPage: number;
    /** the lines (systems) that are on the screen, and the layout each was drawn with */
    drawnLayout: DrawnLayout;
    /** the layout of each line from the last run of the formatter */
    currentLayout: Map<number, LineLayout>;
    /** lines the next pass has to draw whatever their layout, e.g. because a measure was un-rendered */
    linesToRedraw: Set<number>;
    /**
     * When true (the default), the pass that follows an edit draws only the lines whose layout
     * changed.  Set it to false to draw every line on every pass, as older versions did.
     */
    incrementalRedraw: boolean;
    /**
     * How long, in milliseconds, a pass that draws only some of the lines may draw without a pause.
     * A pass that finishes within this time shows no progress bar.  One that does not shows the
     * progress bar when the time is up and draws its remaining lines one per animation frame.
     * A pass that draws every line always does that from its first line; 0 makes every pass do so.
     */
    unpacedDrawTime: number;
    /**
     * The score is laid out again right after an edit, in the same step as the edit is drawn, when
     * the last layout took no longer than this many milliseconds.  The lines the edit moved are then
     * drawn at once.  When the layout takes longer, or this is 0, that waits until editing pauses.
     */
    editLayoutTime: number;
    /** how long, in milliseconds, the last layout of the score took */
    layoutTime: number;
    /** true when the pass in progress, or the last one, draws every line */
    drawingAllLines: boolean;
    /**
     * true when the page SVGs were re-created (see setViewport) and no layout has run since.  Nothing
     * is on the screen then, not even the text that belongs to no line, so the next pass draws
     * every line, and no line is drawn before it.
     */
    pagesReset: boolean;
    get autoAdjustRenderTime(): boolean;
    set autoAdjustRenderTime(value: boolean);
    getRenderer(box: SvgBox | SvgPoint): SvgPage | null;
    renderTextGroup(gg: SmoTextGroup): void;
    unrenderAll(): void;
    unrenderStaff(staff: SmoSystemStaff): void;
    clearRenderedPage(pg: number): void;
    setViewport(): void;
    unrenderTextGroups(): Promise<void>;
    /**
     * The text groups that are displayed: those of the score, or the part's own when a part is shown.
     */
    displayedTextGroups(): SmoTextGroup[];
    renderTextGroups(): Promise<void>;
    /**
     * Draw again the text that is attached to a measure on one of the given lines.  Used when only
     * some lines were drawn: other text has not moved.
     * @param lines
     */
    renderTextGroupsForLines(lines: number[]): void;
    rerenderTextGroups(): Promise<void>;
    /**
     * for music we've just rendered, get the bounding boxes.  We defer this step so we don't force
     * a reflow, which can slow rendering.
     * @param vxSystem
     * @param measures
     * @param modifiers
     * @param printing
     */
    measureRenderedElements(vxSystem: VxSystem, measures: SmoMeasure[], modifiers: StaffModifierBase[], printing: boolean): void;
    /**
     * Remove what was drawn for a line (system): every element tagged with the line's class, on the
     * page the line was drawn on and on the page it is laid out on now, and the notes mapped for it.
     * The other lines on those pages are not touched.
     * @param lineIx
     */
    clearLineDrawing(lineIx: number): void;
    /**
     * Draw what belongs at the start of a line: the measure number, the part names when they are
     * shown, and the marker for a forced line break.  They are tagged with the line's class, so they
     * are removed with the line.  They are placed from the boxes the formatter estimated.
     * @param lineIx
     * @param printing
     */
    numberLine(lineIx: number, printing: boolean): void;
    /**
     * Draw one line (system) of the score: every measure of every staff, the staff markings of every
     * staff, endings, brackets, and the number and markers that belong to the line.  Whatever was
     * drawn for the line before is removed first.
     *
     * Both the pass over the score and the redraw that follows an edit draw a line through this
     * method, so the two cannot disagree.  The geometry is the one the formatter last computed.
     * Nothing is measured here.
     * @param lineIx
     * @param printing
     * @returns what was drawn, for the caller to measure; null when there is nothing to draw
     */
    drawLine(lineIx: number, printing: boolean): MapParameters | null;
    /**
     * Remember that a line is on the screen, and what it was drawn with.  Call after the line is measured.
     * @param lineIx
     * @param markings the staff markings that covered the line when it was drawn
     */
    recordDrawnLine(lineIx: number, markings?: string): void;
    /**
     * Draw a line as part of a pass over the score.  It is measured when the pass has drawn all its lines.
     */
    _renderSystem(lineIx: number, printing: boolean): void;
    /**
     * End a pass over the score: draw the text, measure the lines the pass drew, and mark the
     * display as up to date.
     * @param lines the lines the pass drew
     * @param pacedAfter how many lines were drawn before the pass began to wait for a frame after
     *   each line and show the progress bar, or -1 when it never did
     * @param left how many lines the pass left for the next one
     */
    finishPass(lines: number[], pacedAfter: number, left?: number): Promise<void>;
    unrenderMeasure(measure: SmoMeasure): void;
    /**
     * If a slur end points at a grace note that was drawn with its note, return the grace note;
     * otherwise the note's own VexFlow note.
     */
    graceVexNote(selector: SmoSelector, note: SmoNote | null, vexNote: Note | null): Note | null;
    renderModifiers(staff: SmoSystemStaff, system: VxSystem): StaffModifierBase[];
    drawPageLines(): void;
    /**
     * Draw the given lines (systems) again, now, with the geometry of the last layout, and measure
     * them.  All the lines are drawn before any is measured.
     * @param lineIndexes
     * @returns the lines that were drawn
     */
    replaceLines(lineIndexes: number[]): number[];
    /**
     * Draw, at once, the lines that an edit to the given measures changes: the lines the measures are
     * on, and the other lines the edit reaches (see linesForEdit).  The layout is not recomputed;
     * that is left to the next pass, which draws again any line whose layout turns out to be different.
     * @param changes the measures that were edited
     */
    replaceMeasureLines(changes: SmoSelection[]): void;
    /**
     * Draw again the line that a changed measure is on.  Kept for callers that draw one selection at
     * a time; the line is drawn once for each `staffMap`.
     * @param staffMap the lines already drawn, by line index
     * @param change
     */
    replaceSelection(staffMap: Record<number | string, {
        system: VxSystem;
        staff: SmoSystemStaff;
    }>, change: SmoSelection): void;
    /**
     * Show or hide the piano to match the score preference.
     */
    syncPiano(printing: boolean): void;
    /**
     * Draw the given lines (systems), then measure them (see finishPass).
     *
     * A pass over every line shows the progress bar and gives the browser an animation frame after
     * each line, so a large score does not freeze it.  A pass over some of the lines first draws
     * without a pause for up to `unpacedDrawTime`.  If that is enough, the lines appear in one step
     * and no progress bar is shown; if not, the rest of the pass is paced like a pass over every line.
     * @param lines
     * @param stopWhenSlow when `unpacedDrawTime` is used up, stop instead of pacing.  The lines not
     *   drawn are left for the next pass.  At least one line is drawn.
     * @param firstLines how many lines, from the start of `lines`, are drawn even when `stopWhenSlow`
     *   would stop before them.  These are the lines of the edit the pass is drawing.
     */
    renderAllMeasures(lines: number[], stopWhenSlow?: boolean, firstLines?: number): Promise<void>;
    /**
     * Whether the score can be laid out again right after an edit (see `editLayoutTime`): the last
     * layout was quick, no pass is drawing, and the lines on the screen are known.
     */
    canLayoutAfterEdit(): boolean;
    numberMeasures(): void;
    /**
     * Lay the score out again, then draw the lines (systems) that need it.
     *
     * The formatter always runs over the whole score.  Unless every line has to be drawn, the new
     * layout of each line is compared with the layout the line on the screen was drawn with, and only
     * the lines that differ are drawn.  For the pass that runs when editing pauses, that is usually
     * none: the edited lines were drawn right after the edit.
     * @param full draw every line.  True for a refresh, a new score, a viewport change and printing.
     * @param afterEdit the pass runs in the same step as an edit (see `editLayoutTime`), so it must
     *   stay short.  It draws for no longer than `unpacedDrawTime`, and leaves the lines it did not
     *   get to for the pass that runs when editing pauses.  A pass that has to draw every line,
     *   because the number of pages changed, is not cut short.
     * @param edits the measures that were edited, when the pass also draws the edit.  The lines the
     *   edit reaches (see linesForEdit) are drawn first, whatever their layout and however long it
     *   takes, so each of them is drawn once, with its new layout.
     * @returns
     */
    layout(full?: boolean, afterEdit?: boolean, edits?: SmoSelection[]): Promise<void>;
}
