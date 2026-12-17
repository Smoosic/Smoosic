import { SmoNote } from '../../smo/data/note';
import { layoutDebug } from '../sui/layoutDebug';
import { SmoDynamicText, SmoNoteModifierBase } from '../../smo/data/noteModifiers';
import { SmoSelection } from '../../smo/xform/selections';
import { SmoMeasure, MeasureTickmaps } from '../../smo/data/measure';
import { Pitch, SvgBox } from '../../smo/data/common';
import { SvgPage } from '../sui/svgPageMap';
import { SmoTabStave } from '../../smo/data/staffModifiers';
import { Stave, StemmableNote, Note, Beam, Tuplet, Voice, Formatter, TabStave } from '../../common/vex';
import { VxMeasureIf, VxNote } from './vxNote';
/**
 * This is the interface for VexFlow library that actually does the engraving.
 * @category SuiRender
 */
export declare class VxMeasure implements VxMeasureIf {
    context: SvgPage;
    printing: boolean;
    selection: SmoSelection;
    softmax: number;
    smoMeasure: SmoMeasure;
    smoTabStave?: SmoTabStave;
    tabStave?: TabStave;
    rendered: boolean;
    firstInColumn: boolean;
    noteToVexMap: Record<string, Note>;
    /** the tab note drawn for each note, by note id, when the measure has a tab stave */
    noteToTabMap: Record<string, StemmableNote>;
    /** how faint a music stave hidden above a tab stave is drawn on screen */
    static readonly hiddenStaveOpacity = "0.3";
    beamToVexMap: Record<string, Beam>;
    tupletToVexMap: Record<string, Tuplet>;
    multimeasureRest: any | null;
    vexNotes: Note[];
    vexBeamGroups: Beam[];
    vexTuplets: Tuplet[];
    tickmapObject: MeasureTickmaps | null;
    stave: Stave | null;
    voiceNotes: Note[];
    tabNotes: Note[];
    voiceAr: Voice[];
    tabVoice: Voice | null;
    formatter: Formatter | null;
    allCues: boolean;
    modifiersToBox: SmoNoteModifierBase[];
    collisionMap: Record<number, SmoNote[]>;
    dbgLeftX: number;
    dbgWidth: number;
    hideAccidentals: boolean;
    tiedOverPitches: Pitch[];
    debug: layoutDebug;
    constructor(context: SvgPage, selection: SmoSelection, printing: boolean, softmax: number, tiedOverPitches: Pitch[]);
    static get fillStyle(): string;
    setFirstInColumn(val: boolean): void;
    isWholeRest(): boolean;
    createCollisionTickmap(): void;
    isCollision(voiceIx: number, tickIx: number): boolean;
    /**
     * convert a smoNote into a vxNote so it can be rasterized
     * @param smoNote
     * @param tickIndex - used to calculate accidental
     * @param voiceIx
     * @returns
     */
    createVexNote(smoNote: SmoNote, tickIndex: number, voiceIx: number): VxNote;
    renderDynamicsForNote(smoNote: SmoNote, textObj: SmoDynamicText): void;
    renderDynamicsForMeasure(): void;
    createRepeatSymbol(): void;
    /**
     * create an a array of VF.StaveNote objects to render the active voice.
     * @param voiceIx
     */
    createVexNotes(voiceIx: number): void;
    /**
     * Group the notes for beaming and create Vex beam objects
     * @param vix - voice index
     * @returns
     */
    createVexBeamGroups(vix: number): void;
    createVexTuplets(vix: number): void;
    /**
     * create the modifiers for the stave itself, bar lines etc.
     */
    createMeasureModifiers(): void;
    /**
     * Create all Vex notes and modifiers.  We defer the format and rendering so
     * we can align across multiple staves
     */
    preFormat(): void;
    /**
     * Create the Vex formatter that calculates the X and Y positions of the notes.  A formatter
     * may actually span multiple staves for justified staves.  The notes are drawn in their
     * individual vxMeasure objects but formatting is done once for all justified staves
     * @param voices Voice objects from VexFlow
     * @returns
     */
    format(voices: Voice[]): void;
    /**
     * Calculate the X positions of the notes on the tab stave, if there is one.  Unlike {@link format},
     * this is done for every measure, not once for all justified staves: each tab stave has notes of its own.
     */
    formatTabNotes(): void;
    /** The width of the part of the measure that has the notes */
    private get notesWidth();
    /**
     * VexFlow places text below a note as if the stave had 5 lines 10 pixels apart, which puts it
     * inside a tab stave.  Move the annotations below each tab note (copies of the note's
     * annotations, and the 'T' of a tap) to just below the tab stave's last line.
     * @param tabStave the measure's tab stave
     */
    placeTabBottomText(tabStave: TabStave): void;
    /**
     * render is called after format.  Actually draw the things.
     */
    /**
     * The measure's box from VexFlow's geometry: the stave (widened left by the padding), its clef, key
     * and time signatures and other stave modifiers, the notes with all their modifiers, beams, tuplets,
     * a multi-measure rest and the dynamics.  The same parts as the measure's SVG group.  null if
     * VexFlow gives no box for the stave (specs/053-vexflow-5, research D8).
     */
    vexBox(): SvgBox | null;
    render(): void;
}
