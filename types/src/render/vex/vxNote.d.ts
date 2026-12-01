import { SmoNote } from '../../smo/data/note';
import { SmoLyric } from '../../smo/data/noteModifiers';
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
    addAnnotationToNote(vexNote: Note, annotation: SmoLyric, onTab?: boolean): void;
    addChordChangeToNote(vexNote: Note, lyric: SmoLyric): void;
    createLyric(): void;
    createGraceNotes(): void;
    addArticulations(): void;
    /**
     * A guitar bend is drawn on the tab note only
     */
    addBend(): void;
    addModifiers(): void;
}
