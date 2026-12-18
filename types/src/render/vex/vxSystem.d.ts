import { VxMeasure } from './vxMeasure';
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { SmoLyric } from '../../smo/data/noteModifiers';
import { StaffModifierBase, SmoTabTie, SmoVibrato } from '../../smo/data/staffModifiers';
import { SmoScore } from '../../smo/data/score';
import { SmoMeasure } from '../../smo/data/measure';
import { SvgBox } from '../../smo/data/common';
import { SmoNote } from '../../smo/data/note';
import { SmoSystemStaff } from '../../smo/data/systemStaff';
import { SmoVolta } from '../../smo/data/measureModifiers';
import { SvgPage } from '../sui/svgPageMap';
import { SuiScroller } from '../sui/scroller';
import { Voice, Note, StemmableNote, DrawnBySource } from '../../common/vex';
/**
 * @category SuiRender
 */
export interface VoltaInfo {
    smoMeasure: SmoMeasure;
    ending: SmoVolta;
}
/**
 * @category SuiRender
 */
export interface SuiSystemGroup {
    firstMeasure: VxMeasure;
    voices: Voice[];
}
/**
 * Create a system of staves and draw music on it.  This calls the Vex measure
 * rendering methods, and also draws all the score and system level stuff like slurs,
 * text, aligns the lyrics.
 * @category SuiRender
 * */
export declare class VxSystem {
    context: SvgPage;
    leftConnector: any[];
    score: SmoScore;
    /** true while the system is drawn for printing */
    printing: boolean;
    vxMeasures: VxMeasure[];
    smoMeasures: SmoMeasure[];
    lineIndex: number;
    maxStaffIndex: number;
    maxSystemIndex: number;
    minMeasureIndex: number;
    maxMeasureIndex: number;
    width: number;
    staves: SmoSystemStaff[];
    box: SvgBox;
    currentY: number;
    topY: number;
    clefWidth: number;
    ys: number[];
    measures: VxMeasure[];
    modifiers: any[];
    constructor(context: SvgPage, topY: number, lineIndex: number, score: SmoScore);
    getVxMeasure(smoMeasure: SmoMeasure): VxMeasure | null;
    getVxNote(smoNote: SmoNote): Note | null;
    /**
     * The tab note drawn for a note, if its measure in this system has a tab stave
     * @param smoNote
     * @returns the VexFlow tab note, or null
     */
    /**
     * Whether the music stave is hidden (faint on screen, not printed) in the measure of a selector
     */
    isMusicStaveHidden(selector: SmoSelector): boolean;
    /**
     * Draw a group faint, or not at all when printing, for a music stave hidden above a tab stave
     */
    hideMusicStaveGroup(group: SVGElement): void;
    getVxTabNote(smoNote: SmoNote): StemmableNote | null;
    _updateChordOffsets(note: SmoNote): void;
    _updateAnnotationOffsets(note: SmoNote): void;
    _lowestYLowestVerse(lyrics: SmoLyric[], vxMeasures: VxMeasure[]): void;
    updateLyricOffsets(): void;
    renderModifier(scroller: SuiScroller, modifier: StaffModifierBase, vxStart: Note | null, vxEnd: Note | null, smoStart: SmoSelection, smoEnd: SmoSelection): void;
    /**
     * Draw a hammer-on, pull-off, slide or tap between two tab notes.  If the notes are in different
     * systems, each system draws its half.
     * @param tie the tab tie
     * @param smoStart the first note of the tie drawn in this system
     * @param smoEnd the last note of the tie drawn in this system
     */
    renderTabTie(tie: SmoTabTie, smoStart: SmoSelection, smoEnd: SmoSelection): unknown[];
    /**
     * Draw a vibrato line above the staff, and above the tab stave too when the measures have one,
     * the way VexFlow's VibratoBracket draws it.
     * @param vibrato the vibrato
     * @param vxStart the first note drawn in this system
     * @param vxEnd the last note drawn in this system
     * @param smoStart the first note of the vibrato drawn in this system
     * @param smoEnd the last note of the vibrato drawn in this system
     */
    renderVibrato(vibrato: SmoVibrato, vxStart: Note | null, vxEnd: Note | null, smoStart: SmoSelection, smoEnd: SmoSelection): DrawnBySource[];
    renderEndings(scroller: SuiScroller): void;
    /**
     * Computes SmoRehearsalMark.logicalBox for the first-row measures of this system from the box of the
     * StaveSection VexFlow drew (stave.setSection in vxMeasure.ts), so mouse hit-testing matches where
     * the rehearsal mark is drawn. See specs/025-rehearsal-mark-dialog and specs/053-vexflow-5.
     */
    renderRehearsalMarks(): void;
    getMeasureByIndex(measureIndex: number, staffId: number): SmoMeasure | null;
    renderMeasure(smoMeasure: SmoMeasure, printing: boolean, firstInColumn: boolean): void;
}
