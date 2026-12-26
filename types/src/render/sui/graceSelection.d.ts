/**
 * How selected grace notes are shown.  One selected grace note has the note entry caret on it and
 * nothing else.  Several are outlined together, as several selected notes are.  The grace note
 * dialog is kept off the grace notes it is for.
 * Only a type is imported, so it can be tested without a DOM.
 * @module /render/sui/graceSelection
 */
import { SvgBox } from '../../smo/data/common';
/**
 * The smallest box that holds all the boxes.
 * @param boxes one that hasn't been drawn has none
 * @returns null when none of them has a box
 */
export declare function boxAround(boxes: (SvgBox | null | undefined)[]): SvgBox | null;
/**
 * The box to draw around several selected grace notes.
 * @param boxes the boxes of the selected grace notes; one that hasn't been drawn has none
 * @returns the smallest box that holds them all, or null when fewer than two have a box
 */
export declare function severalGraceBox(boxes: (SvgBox | null | undefined)[]): SvgBox | null;
/**
 * Where to put a dialog that lies over a part of the score that must stay in view: under it, or
 * above it when there is no room under it.  The dialog moves up or down only.  Everything is in
 * the same coordinates.
 * @param dialog the dialog where it is now
 * @param keep what must stay in view
 * @param top the top of the area the dialog may be in
 * @param bottom the bottom of that area
 * @param gap the space to leave between the dialog and `keep`
 * @returns the dialog's new top; null when it doesn't lie over `keep`, or when it fits neither
 * under nor above it
 */
export declare function topClearOf(dialog: SvgBox, keep: SvgBox, top: number, bottom: number, gap: number): number | null;
