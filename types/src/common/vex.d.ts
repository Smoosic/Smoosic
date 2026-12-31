import SmoVexFlow from "vexflow/core";
import { Note as VexNote, StaveNote as VexStaveNote, GraceNote as VexGraceNote, StemmableNote as VexStemmableNote, Beam as VexBeam, Tuplet as VexTuplet, Voice as VexVoice, Formatter as VexFormatter, Accidental as VexAccidental, Annotation as VexAnnotation, StaveNoteStruct as VexStaveNoteStruct, StaveText as VexStaveText, StaveModifier as VexStaveModifier, StaveSection as VexStaveSection, TextNote as VexTextNote, Stave as VexStave, StaveModifierPosition as VexStaveModifierPosition, Font as VexFont, FontInfo as VexFontInfo, FontStyle as VexFontStyle, FontWeight as VexFontWeight, TupletOptions as VexTupletOptions, Curve as VexCurve, StaveTie as VexStaveTie, ClefNote as VexClefNote, Music as VexMusic, ChordSymbol as VexChordSymbol, ChordSymbolBlock as VexChordSymbolBlock, TabStave as VexTabStave, TabNote as VexTabNote, TabSlide as VexTabSlide, TabNotePosition as VexTabNotePosition, TabNoteStruct as VexTabNoteStruct, PedalMarking as VexPedalMarking, Stem as VexStem, Renderer as VexRenderer, RenderContext as VexRenderContext, SVGContext as VexSVGContext } from "vexflow/core";
import { SvgBox } from "../smo/data/common";
import { ChordGlyphMetrics } from "./glyphWidths";
export declare const VexFlow: typeof SmoVexFlow;
declare const VF: typeof SmoVexFlow;
export type Music = VexMusic;
export type Note = VexNote;
export type StaveNote = VexStaveNote;
export type GraceNote = VexGraceNote;
export type Stem = VexStem;
export type StemmableNote = VexStemmableNote;
export type Beam = VexBeam;
export type Tuplet = VexTuplet;
export type TupletOptions = VexTupletOptions;
export type PedalMarking = VexPedalMarking;
export type Voice = VexVoice;
export type Accidental = VexAccidental;
export type Font = VexFont;
export type FontInfo = VexFontInfo;
export type FontStyle = VexFontStyle;
export type FontWeight = VexFontWeight;
export type Formatter = VexFormatter;
export type Annotation = VexAnnotation;
export type TextNote = VexTextNote;
export type StaveNoteStruct = VexStaveNoteStruct;
export type StaveModifier = VexStaveModifier;
export type StaveText = VexStaveText;
export declare const StaveSection: typeof VexStaveSection;
export type Stave = VexStave;
export type Curve = VexCurve;
export type StaveTie = VexStaveTie;
export type ClefNote = VexClefNote;
export type StaveModifierPosition = VexStaveModifierPosition;
export type TabStave = VexTabStave;
export type TabNote = VexTabNote;
export type TabSlide = VexTabSlide;
export type TabNotePosition = VexTabNotePosition;
export type TabNoteStruct = VexTabNoteStruct;
export type Renderer = VexRenderer;
export type RenderContext = VexRenderContext;
export type SVGContext = VexSVGContext;
/**
 * @internal
 */
export interface GlyphInfo {
    width: number;
    height: number;
    yTop: number;
    yBottom: number;
    spacingRight: number;
    vexGlyph: string | null;
}
/**
 * @internal
 */
export interface CreateVexNoteParams {
    isTuplet: boolean;
    measureIndex: number;
    clef: string;
    stemTicks: string;
    keys: string[];
    noteType: string;
    isCue?: boolean;
}
/**
 * @internal
 */
export interface SmoVexTupletParams {
    vexNotes: Note[];
    numNotes: number;
    notesOccupied: number;
    ratioed: boolean;
    bracketed: boolean;
    location: number;
}
export declare function chordSubscriptOffset(): number;
export declare function chordSuperscriptOffset(): number;
/**
 * @internal
 */
export interface SmoVexVoiceParams {
    actualBeats: number;
    beatDuration: number;
    notes: Note[];
}
export declare function createVoice(params: SmoVexVoiceParams): VexVoice;
/**
 * @internal
 */
export interface SmoVexStaveParams {
    x: number;
    y: number;
    padLeft: number;
    id: string;
    staffY: number;
    staffWidth: number;
    forceClef: boolean;
    clef: string;
    forceKey: boolean;
    key: string;
    canceledKey: string | null;
    startX: number;
    adjX: number;
    lines: number;
}
export declare function createTabStave(box: SvgBox, spacing: number, numLines: number): TabStave;
/**
 * The width of a glyph, used to estimate layout before drawing.  VexFlow 5 measures glyphs by drawing
 * them on a canvas, which Node doesn't have, so the width comes from a fixed table that gives the same
 * numbers VexFlow 4 did (specs/053-vexflow-5, research D3).  A glyph that isn't in the table uses
 * the width in smoGlyph.
 * @param smoGlyph
 * @returns
 */
export declare function getGlyphWidth(smoGlyph: GlyphInfo): number;
/**
 * A slash, for slash notation.  VexFlow 5 takes the glyph's code point.  The slash has the duration
 * of the note it replaces, so the formatter gives it the same space as a note with a head; with a
 * whole-note duration, the first slash took the whole measure's space (issue #44).
 * @param duration - VexFlow duration of the note, for example '4' or '8d'
 */
export declare function getSlashGlyph(duration: string): import("vexflow/core").GlyphNote;
export declare function getRepeatBar(): import("vexflow/core").GlyphNote;
export declare function getMultimeasureRest(multimeasureLength: number): import("vexflow/core").MultiMeasureRest;
export declare function pitchToLedgerLine(vexPitch: string, clef: string): number;
export declare function vexCanonicalNotes(): any;
export declare function createStave(params: SmoVexStaveParams): VexStave;
export declare function getVexTuplets(params: SmoVexTupletParams): VexTuplet;
export declare function getVexNoteParameters(params: CreateVexNoteParams): {
    noteParams: StaveNoteStruct;
    duration: string;
};
/**
 * Create a StaveNote.  A cue note is drawn smaller: VexFlow 5 has no per-note glyph scale, so the
 * note's font size is reduced by the same ratio VexFlow 4's glyph scale used (cue 19.8 to normal 39),
 * and the noteheads are built again at that size.
 */
export declare function createStaveNote(noteParams: StaveNoteStruct, isCue?: boolean): StaveNote;
/**
 * @internal
 */
export interface SmoVexStemParams {
    voiceCount: number;
    voiceIx: number;
    isAuto: boolean;
    isUp: boolean;
}
export declare function applyStemDirection(params: SmoVexStemParams, vxParams: StaveNoteStruct): void;
export declare function createStaveText(text: string, position: number, options: any): VexStaveText;
/**
 * @internal
 */
export interface SmoVexHairpinParams {
    vxStart: Note | null;
    vxEnd: Note | null;
    hairpinType: number;
    height: number;
    yOffset: number;
    leftShiftPx: number;
    rightShiftPx: number;
}
export declare function createHairpin(params: SmoVexHairpinParams): import("vexflow/core").StaveHairpin;
/**
 * @internal
 */
export interface SmoVexSlurParameters {
    vxStart: Note | null;
    vxEnd: Note | null;
    thickness: number;
    xShift: number;
    yShift: number;
    cps: DOMPoint[];
    openingDirection: string;
    position: number;
    positionEnd: number;
}
export declare const defaultMeasurePadding: number;
export declare function createSlur(params: SmoVexSlurParameters): Curve;
/**
 * @internal
 */
export interface SmoVexTieParams {
    fromLines: number[];
    toLines: number[];
    firstNote: Note | null;
    lastNote: Note | null;
    vexOptions: any;
}
export declare function createTie(params: SmoVexTieParams): StaveTie;
export declare const vexNoteScale: number;
export declare const defaultNoteScale: number;
export declare const defaultCueScale: number;
/** Pixels per font unit of the glyph table, at the default note scale (VexFlow 4's formula) */
export declare function glyphPixels(): number;
/** A page, for its offset from the top of the first page */
export interface BoxPage {
    box: SvgBox;
}
/**
 * The box VexFlow gives for an element it drew, in Smoosic's absolute coordinates.  null if VexFlow
 * has no box for it.  Never throws.
 */
export declare function vexBox(element: unknown, page: BoxPage): SvgBox | null;
/** The smallest box that holds all the boxes, or null if there are none */
export declare function unionBoxes(boxes: (SvgBox | null | undefined)[]): SvgBox | null;
/**
 * A note's box for selection and the cursor: its noteheads, stem and flag, and every modifier except
 * the text ones (annotations such as lyrics, and chord symbols), which have boxes of their own.
 * Works for grace notes too.  Other notes (tab notes, glyph notes) use VexFlow's box for the note.
 */
export declare function vexNoteBox(note: unknown, page: BoxPage): SvgBox | null;
/**
 * A text element (a lyric or annotation) as a line of text: VexFlow's x and width, and the font's
 * ascent and descent around the baseline, which is what measuring the SVG text gave.  VexFlow's own box
 * is the ink, so a syllable without ascenders is shorter than its line; lyric verses are spaced by these
 * heights (VxSystem.updateLyricOffsets), and a line box is easier to click.
 */
export declare function textLineSource(element: unknown): {
    getBoundingBox: () => unknown;
};
/**
 * What drew each Smoosic object: the VexFlow elements (anything with getBoundingBox), or a box already
 * in absolute coordinates for something Smoosic drew itself, and a shift applied after drawing.  Kept
 * in a WeakMap so nothing is added to the score's objects, and nothing can end up in a saved file.
 */
export type DrawnBySource = unknown | {
    box: SvgBox;
};
/** Record what drew a score object (replacing what drew it before), and any shift applied after */
export declare function setDrawnBy(smoObject: object, sources: DrawnBySource[], dx?: number, dy?: number): void;
/** The box of what drew a score object, or null if nothing is recorded or nothing has a box */
export declare function drawnBox(smoObject: object, page: BoxPage): SvgBox | null;
export declare function recordBoxFallback(kind: string, id: string): void;
export declare function clearBoxFallbacks(): void;
/** The elements measured from the SVG since the last full render, for the layout debug and checks */
export declare function getBoxFallbacks(): {
    kind: string;
    id: string;
}[];
/** The music fonts Smoosic offers */
export declare const musicFonts: string[];
/**
 * Make a music font VexFlow's font.  A font Smoosic doesn't offer is drawn in Bravura.  The font has
 * to be loaded first (loadMusicFont).
 * VexFlow's own text (fret numbers, fingerings, tab ties...) keeps VexFlow 4's 'Arial, sans-serif'
 * rather than VexFlow 5's Academico, so it looks as it did.
 */
export declare function setFontStack(font: string): void;
/** Set the folder the VexFlow font files are served from */
export declare function setMusicFontPath(path: string): void;
/**
 * Load text fonts that the page declares with @font-face (Smoosic's stylesheets declare its chord,
 * lyric and score fonts), so VexFlow measures text with them rather than a fallback font.  The browser
 * fetches such a font only when something asks for it.  A font that isn't declared, or doesn't load, is
 * skipped: the text is drawn in a fallback font, as the browser would.
 */
export declare function loadTextFonts(families: string[]): Promise<void>;
/**
 * Load a music font from Smoosic's own files, then make it VexFlow's font (specs/053-vexflow-5,
 * contracts/vex-adapter.md).  A font that fails to load, or that Smoosic doesn't offer, is replaced by
 * Bravura, and onFallback is called once for that font.  If another font is asked for before this one
 * loads, the later request wins.
 * @returns the font the music is drawn in
 */
export declare function loadMusicFont(name: string, onFallback?: (name: string) => void): Promise<string>;
/**
 * Draw a dynamics glyph (one letter of a dynamic marking) in the music font, and return its width
 * and height.
 * vex5: T015 draws with a VexFlow 5 Element
 * @param context
 * @param text the glyph's code point, from VexFlow's TextDynamics.GLYPHS
 * @param fontSize
 * @param x
 * @param y
 * @returns
 */
export declare function renderDynamics(context: any, text: string, fontSize: number, x: number, y: number): {
    width: number;
    height: number;
};
/**
 * The VexFlow 5 ornament name for a saved Smoosic ornament name.  Smoosic saves VexFlow 4's names,
 * and VexFlow 5 renamed the two inverted ornaments.
 */
export declare function getOrnamentGlyph(glyph: string): string;
/**
 * An annotation whose width can be left out of note spacing.  vexflow_smoosic had this as
 * Annotation.setReportWidth; VexFlow 5 doesn't, so this bridges it until an upstream release does
 * (specs/053-vexflow-5, research D7, and upstream.md).
 * VexFlow 5's Annotation.format spaces notes by getWidth(), and computeX() centres the text by
 * getWidth() too.  So getWidth() is 0 when the width is left out, and computeX() uses the real width.
 */
export declare class SmoVexAnnotation extends VF.Annotation {
    reportWidth: boolean;
    getWidth(): number;
    computeX(): {
        x: number;
        textWidth: number;
    };
}
/**
 * A tie with a box.  VexFlow 5's StaveTie.getBoundingBox works out a box only for a laissez vibrer
 * tie; any other tie gets Element's empty box at (0, 0), so a selected tie was outlined at the top
 * left of the page.  This gives every tie the box of the curves it draws, as VexFlow does for laissez
 * vibrer ties: a bridge until VexFlow has the change, vexflow/vexflow#494 (specs/053-vexflow-5,
 * upstream.md).
 */
export declare class SmoVexStaveTie extends VF.StaveTie {
    getBoundingBox(): import("vexflow/core").BoundingBox;
}
/**
 * A pedal marking that draws when its "Ped." text is wider than the space to the next note.
 * VexFlow 5's drawBracketed throws ("notes must be in order of ascending x positions") when the text
 * ends past the next note; vexflow_smoosic left the check out ("Just go with it").  This is VexFlow 5's
 * drawBracketed without the throw, and the release bracket's horizontal segment never runs backwards
 * under the text: a bridge until VexFlow has the change, vexflow/vexflow#493 (specs/053-vexflow-5,
 * upstream.md).
 */
export declare class SmoVexPedalMarking extends VF.PedalMarking {
    drawBracketed(): void;
}
/**
 * A volta (ending bracket) drawn with Smoosic's offset from the end of the stave.  VexFlow 4's
 * draw(stave, x) took the offset, and Smoosic passes -xOffsetEnd; VexFlow 5's draw() takes it from the
 * stave's modifiers instead.  This is VexFlow 5's draw with the offset as VexFlow 4 used it.
 */
export declare class SmoVexVolta extends VF.Volta {
    /** the x offset VexFlow 4's draw took: negative moves the bracket's end right */
    xOffset: number;
    draw(): void;
}
/**
 * A chord symbol drawn in the proportions VexFlow 4 used.  VexFlow 5 draws a chord's glyphs (+, the
 * flat, the diminished circle...) as music-font characters at the text's size, where they come out about
 * half as big as VexFlow 4 drew them, and shrinks superscripts more.  Each block here gets:
 * - text: the chord font (Roboto Slab by default), with the music fonts after it;
 * - glyphs (SMuFL characters): the music font at `glyphScale` times the text size, times the glyph's own VexFlow 4 scale;
 * - superscripts and subscripts: `superSubRatio` of that, as VexFlow 4 did.
 * Set the font with setFont before adding blocks: each block takes the chord's font when it is added.
 */
export declare class SmoVexChordSymbol extends VF.ChordSymbol {
    /**
     * A glyph's size relative to the text, for a glyph VexFlow 4 scaled by 1 (the +); each other glyph is
     * also scaled by its own VexFlow 4 chord scale (chordGlyphScale).  Matched by eye against VexFlow 4's
     * pictures, which drew glyphs at 20pt times a tenth of the font size.
     */
    static glyphScale: number;
    /** VexFlow 4's superscript and subscript size (VexFlow 5's is 0.6) */
    static vex4SuperSubRatio: number;
    getSymbolBlock(params?: {
        text?: string;
        symbolModifier?: number;
    }): VexChordSymbolBlock;
}
/** Create a chord symbol in the given text font and size, ready for its blocks (SmoVexChordSymbol) */
export declare function createChordSymbol(family?: string, size?: number | string): SmoVexChordSymbol;
/**
 * An ornament that clears the end of an up stem.  Above a stem that points up, VexFlow 5 sets the
 * ornament on the end of the stem, touching a beam there; VexFlow 4 left about 8px.  A beam can turn
 * the stem after the ornament is made, so this is decided when the ornament is drawn.
 */
export declare class SmoVexOrnament extends VF.Ornament {
    /** how far above the end of an up stem the ornament goes (negative is up) */
    static stemClearance: number;
    draw(): void;
}
/** Create an annotation that can leave its width out of note spacing (setAnnotationReportWidth) */
export declare function createAnnotation(text: string): Annotation;
/**
 * Leave an annotation's width out of note spacing, or put it back.  The annotation has to come from
 * createAnnotation.
 */
export declare function setAnnotationReportWidth(annotation: Annotation, reportWidth: boolean): void;
/**
 * Draw a wavy vibrato line from x, the way VexFlow 4's Vibrato.renderVibrato did.  VexFlow 5 dropped
 * that helper, so Smoosic keeps its own copy.
 */
export interface VibratoLineOptions {
    harsh: boolean;
    vibratoWidth: number;
    waveWidth: number;
    waveGirth: number;
    waveHeight: number;
}
export declare function renderVibratoLine(ctx: RenderContext, x: number, y: number, opts: VibratoLineOptions): void;
export declare function addChordGlyph(cs: VexChordSymbol, symbol: string): void;
/**
 * get a glyph code to render
 * @param code
 * @returns
 */
export declare function getVexGlyphFromChordCode(code: string): string;
export declare function createTextNote(code: string): VexTextNote;
/**
 * Get the chord symbol glyph from the vex glyph
 * @export
 * @param {string} code
 * @return {*}
 */
export declare function getChordSymbolGlyphFromCode(code: string): string;
/**
 * The metrics of a chord symbol glyph in the current music font, in font units, from VexFlow 4's
 * chord symbol data (src/common/glyphWidths.ts).  VexFlow 5 dropped ChordSymbol.metrics.
 */
export declare function getChordSymbolMetricsForGlyph(code: string): ChordGlyphMetrics | undefined;
/** The height (ha) of a chord symbol glyph in the current music font, in font units */
export declare function getChordSymbolGlyphHeight(code: string): number;
/** The font units per em of the glyph table, which replaces VexFlow 4's ChordSymbol.engravingFontResolution */
export declare function chordEngravingFontResolution(): number;
/**
 * The y shift of a chord symbol glyph block.  VexFlow 4 read it from the glyph, which was never given
 * one, so it is 0 unless the block sets yShift.
 */
export declare function blockMetricsYShift(glyph: {
    yShift?: number;
}): number;
/** The family of the music font the score is drawn in */
export declare function getMusicFontFamily(): string;
export declare const ChordSymbolGlyphs: Record<string, {
    code: string;
}>;
export declare const vexOrnaments: Record<string, string>;
export {};
