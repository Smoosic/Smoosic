/**
 * Records the layout each line (system) of the score was drawn with, and compares it with a later
 * layout, so the renderer redraws only the lines that changed.
 *
 * Everything here is computed from the score and from what the formatter wrote into the measures.
 * There are no DOM or UI dependencies, so it runs (and is tested) without a browser.
 * @module /render/sui/layoutSnapshot
 */
import { SvgBox } from '../../smo/data/common';
import { SmoMeasure } from '../../smo/data/measure';
import { SmoScore } from '../../smo/data/score';
import { SmoSelection } from '../../smo/xform/selections';
/**
 * The columns of one line, as the formatter keeps them (see LineRender in formatter.ts): the key is
 * the position of the column in the line, the value the measures of that column, one per staff.
 * @category SuiRender
 */
export interface LineColumns {
    systems: Record<number, SmoMeasure[]>;
}
/**
 * The layout the formatter gave one line.  Two lines with the same signature and the same music are
 * drawn the same.
 * @category SuiRender
 */
export interface LineLayout {
    lineIndex: number;
    pageIndex: number;
    firstMeasure: number;
    lastMeasure: number;
    signature: string;
    /**
     * the box the formatter estimated for each measure, by {@link measureKey}.  Things drawn beside a
     * measure (its number, markers, endings) are placed from this, so they come out the same whether
     * or not the measure has been measured on screen since.
     */
    estimatedBoxes: Record<string, SvgBox>;
}
/**
 * What is known about a line that is on the screen.
 * @category SuiRender
 */
export interface DrawnLine {
    /** the layout the line was drawn with */
    layout: LineLayout;
    /** the on-screen box of each measure of the line, by {@link measureKey}, once the line is measured */
    measuredBoxes: Record<string, SvgBox>;
    /**
     * the staff markings (slurs, ties, hairpins...) that covered the line when it was drawn, and the
     * labels it was drawn with (rehearsal marks, measure number, part names), see markingsForMeasures
     */
    markings: string;
}
/**
 * The lines on the screen.
 * @category SuiRender
 */
export interface DrawnLayout {
    lines: Map<number, DrawnLine>;
    pageCount: number;
}
/**
 * The class given to every SVG element that is drawn for a line, so that the drawing of one line
 * can be removed without touching the other lines on the page.
 */
export declare function lineClass(lineIndex: number): string;
export declare function emptyDrawnLayout(): DrawnLayout;
export declare function measureKey(measure: SmoMeasure): string;
/**
 * The measures of a line, column by column and staff by staff within a column.
 */
export declare function lineMeasures(columns: LineColumns | undefined): SmoMeasure[];
/**
 * Record the layout of every line.  Call this right after `SuiLayoutFormatter.layout()`, with the
 * formatter's `lines` and `systems`, before anything is drawn.
 */
export declare function captureLayout(lines: number[], systems: Record<number, LineColumns>): Map<number, LineLayout>;
/**
 * Compare a new layout with the lines on the screen.
 * @returns `changed`: the lines of the new layout that are not on the screen or were drawn with a
 *   different layout.  `removed`: the lines on the screen that the new layout no longer has.
 */
export declare function changedLines(drawn: DrawnLayout, next: Map<number, LineLayout>): {
    changed: number[];
    removed: number[];
};
/**
 * What is drawn with the given measures, apart from the notes and the staff markings, that an edit
 * to another line or a score preference can change:
 *
 * - the text of each rehearsal mark.  Adding or removing a mark gives the later marks a new letter,
 *   and a mark can show the number of its measure;
 * - the measure number and the line-break marker at the start of the line;
 * - the part names, when the score shows them.
 */
export declare function labelsForMeasures(score: SmoScore, firstMeasure: number, lastMeasure: number): string;
/**
 * What a line of the given measures is drawn with that an edit to another line can change: the
 * staff markings (slurs, ties, hairpins, pedal markings, text brackets) of any staff that cover
 * some measure in the range, each with its end points, and the labels of the line (see
 * {@link labelsForMeasures}).  A line has to be drawn again when this differs from what it was when
 * the line was drawn: a marking was added, removed, or moved, or a label changed.
 */
export declare function markingsForMeasures(score: SmoScore, firstMeasure: number, lastMeasure: number): string;
/**
 * The lines on the screen whose staff markings or labels are not the ones they were drawn with.
 */
export declare function linesWithChangedMarkings(score: SmoScore, drawn: DrawnLayout): number[];
/**
 * The line a measure is laid out on, or -1.  Found from the lines of a layout, not from the
 * measure, because a measure hidden inside a multimeasure rest is not laid out.
 */
export declare function lineOfMeasure(layout: Map<number, LineLayout>, measureIndex: number): number;
/**
 * The lines to draw again, at once, after an edit to the given measures:
 *
 * 1. the lines of the edited measures;
 * 2. the line of the measure after each edited measure, because a tie changes how the next measure
 *    is drawn;
 * 3. every line covered by a staff marking that starts or ends in an edited measure.  The part of
 *    a marking that is on another line can depend on the note at its far end: the half of a tie
 *    on the line above has one curve for each pitch of the chord the tie ends on;
 * 4. every line on the screen whose staff markings or labels are not the ones it was drawn with
 *    (see markingsForMeasures).  This covers a marking that was added, removed or moved, on each
 *    line it crossed or now crosses, and a rehearsal mark or measure number that the edit changed
 *    on a later line.
 *
 * @param layout the layout from the last run of the formatter.  A line is found from it, so a line
 *   that a pass in progress has not drawn yet is still returned.
 * @param drawn the lines on the screen
 */
export declare function linesForEdit(score: SmoScore, queued: SmoSelection[], layout: Map<number, LineLayout>, drawn: DrawnLayout): number[];
/**
 * Remember where the measures of a line are on the screen.  Call after the line is measured.
 */
export declare function recordMeasuredBoxes(line: DrawnLine, measures: SmoMeasure[]): void;
/**
 * Put the on-screen boxes back on the measures of a line that is not drawn again.  The formatter
 * replaces them with its estimate each time it runs.
 */
export declare function restoreMeasuredBoxes(line: DrawnLine, measures: SmoMeasure[]): void;
/**
 * Give the measures of a line the boxes the formatter estimated for them.  Call before the line is
 * drawn, so that drawing starts from the same values whether the formatter has just run or the
 * measures still hold boxes measured from an earlier drawing.
 */
export declare function applyEstimatedBoxes(layout: LineLayout, measures: SmoMeasure[]): void;
/**
 * Point the columns of a line at the measures that are in the score now.
 *
 * The columns come from the last run of the formatter.  Since then a measure may have been replaced
 * by a new object (undo and paste do this).  The new measure takes the place of the old one in the
 * columns and is given the layout the formatter computed for the old one, so the line can be drawn
 * before the formatter runs again.
 * @returns true if a measure had been replaced.  Values the formatter keeps on the notes are not
 *   carried over, so the caller should have the line drawn again after the next layout.
 */
export declare function bindLineToScore(score: SmoScore, columns: LineColumns | undefined): boolean;
