import { SmoNote } from '../../smo/data/note';
import { SmoLyric, SmoGraceNote } from '../../smo/data/noteModifiers';
import { SmoMeasure, MeasureTickmaps } from '../../smo/data/measure';
import { Pitch } from '../../smo/data/common';
import { StemmableNote, Note, TabNote } from '../../common/vex';
/**
 * @category SuiRender
 */
export interface VxMeasureIf {
    isWholeRest(): boolean;
    noteToVexMap: Record<string, Note>;
    smoMeasure: SmoMeasure;
    tickmapObject: MeasureTickmaps | null;
}
/**
 * @category SuiRender
 */
export interface VexNoteModifierIf {
    smoMeasure: SmoMeasure;
    vxMeasure: VxMeasureIf;
    smoNote: SmoNote;
    staveNote: Note;
    voiceIndex: number;
    tickIndex: number;
    tiedOverPitches: Pitch[];
    tabNote?: StemmableNote | TabNote;
    /** the note starts a tapped tab tie */
    tapStart?: boolean;
    hideAccidentals: boolean;
}
/**
 * Interpret parameters for StaveNote and other StemmableNotes
 * @category SuiRender
 */
export declare class VxNote {
    noteData: VexNoteModifierIf;
    constructor(noteData: VexNoteModifierIf);
    createMicrotones(smoNote: SmoNote, vexNote: Note): void;
    createDots(): void;
    /**
    * Create accidentals based on the active key and previous accidentals in this voice
    * @param smoNote
    * @param vexNote
    * @param tickIndex
    * @param voiceIx
    * @returns
    */
    createAccidentals(): void;
    createJazzOrnaments(): void;
    createOrnaments(): void;
    addLyricAnnotationToNote(vexNote: Note, lyric: SmoLyric): void;
    /**
     * The tab note to copy articulations, annotations and bends to: the note's tab note, when it has a
     * tab stave and isn't a rest
     */
    get fretTabNote(): StemmableNote | null;
    /**
     * Whether the tab note draws a stem upward.  Marks copied to the tab note go on the side away
     * from its stem, so they don't run into the stem or the music stave above.
     */
    get tabStemUp(): boolean;
    addAnnotationToNote(vexNote: Note, annotation: SmoLyric, onTab?: boolean): void;
    addChordChangeToNote(vexNote: Note, lyric: SmoLyric): void;
    createLyric(): void;
    /**
     * Beam a note's grace notes in runs.  A grace note of a quarter or longer is never beamed and ends
     * the run before it.  A grace note whose beamState is 'end' ends the run after itself, and
     * 'secondary' breaks the secondary beams after it.  Runs of two or more are beamed.
     * @param grace the VexFlow group
     * @param smoGrace the grace notes
     * @param vexGrace the VexFlow grace notes, in the same order
     */
    static beamGraceNotes(grace: any, smoGrace: SmoGraceNote[], vexGrace: StemmableNote[]): void;
    createGraceNotes(): void;
    addArticulations(): void;
    /**
     * A guitar bend is drawn on the tab note only
     */
    addBend(): void;
    /**
     * A tap is marked with a 'T' over its first tab note, as in VexFlow's example
     */
    addTapMark(): void;
    /**
     * Finger numbers above or below are stacked text, like piano fingering; left or right they sit
     * beside the note head.  String numbers are circled.  Numbers on pitches the note doesn't have, and
     * on rests, aren't drawn.
     */
    addFingering(): void;
    addModifiers(): void;
}
