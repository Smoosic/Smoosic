// The default export is the VexFlow class in both builds.  (The CommonJS build, which Node and the unit
// tests load, has no named 'VexFlow' export: module.exports is the class itself.)
import SmoVexFlow from "vexflow/core";
import { Note as VexNote,StaveNote as VexStaveNote, GraceNote as VexGraceNote,StemmableNote as VexStemmableNote, Beam as VexBeam, Tuplet as VexTuplet,
  Voice as VexVoice, Formatter as VexFormatter, Accidental as VexAccidental,
  Annotation as VexAnnotation, StaveNoteStruct as VexStaveNoteStruct,
  StaveText as VexStaveText, StaveModifier as VexStaveModifier, StaveSection as VexStaveSection,
  TextNote as VexTextNote,
Stave as VexStave, StaveModifierPosition as VexStaveModifierPosition,
Font as VexFont, FontInfo as VexFontInfo, FontStyle as VexFontStyle, FontWeight as VexFontWeight,
TupletOptions as VexTupletOptions, Curve as VexCurve, StaveTie as VexStaveTie,
ClefNote as VexClefNote,
 Music as VexMusic, ChordSymbol as VexChordSymbol, ChordSymbolBlock as VexChordSymbolBlock,
TabStave as VexTabStave, TabNote as VexTabNote, TabSlide as VexTabSlide, TabNotePosition as VexTabNotePosition, 
TabNoteStruct as VexTabNoteStruct, PedalMarking as VexPedalMarking, Stem as VexStem,
Renderer as VexRenderer, RenderContext as VexRenderContext, SVGContext as VexSVGContext, RepeatBracketType
  } from "vexflow/core";

 /**
  * Module vex.ts.  The only Smoosic module that imports VexFlow (VexFlow 5, the core entry with no
  * fonts built in; see specs/053-vexflow-5).  The render code reaches VexFlow through the types and
  * helpers here, so VexFlow's names and calls are kept in one place.
  */
import { smoSerialize } from "./serializationHelpers";
import { SmoMusic } from "../smo/data/music";
import { SvgBox } from "../smo/data/common";
import { glyphTables, GlyphExtent, ChordGlyphMetrics } from "./glyphWidths";
export const VexFlow = SmoVexFlow;
const VF = VexFlow;
// @internal
export type Music = VexMusic;
// @internal
export type Note = VexNote;
// @internal
export type StaveNote = VexStaveNote;
// @internal
export type GraceNote = VexGraceNote;
// @internal
export type Stem = VexStem;
// @internal
export type StemmableNote = VexStemmableNote;
// @internal
export type Beam = VexBeam;
// @internal
export type Tuplet = VexTuplet;
// @internal
export type TupletOptions = VexTupletOptions;
// @internal
export type PedalMarking = VexPedalMarking;
// @internal
export type Voice = VexVoice;
// @internal
export type Accidental = VexAccidental;
// @internal
export type Font = VexFont;
// @internal
export type FontInfo = VexFontInfo;
// @internal
export type FontStyle = VexFontStyle;
// @internal
export type FontWeight = VexFontWeight;
// @internal
export type Formatter = VexFormatter;
// @internal
export type Annotation = VexAnnotation;
// @internal
export type TextNote = VexTextNote;
// @internal
export type StaveNoteStruct = VexStaveNoteStruct;
// @internal
export type StaveModifier = VexStaveModifier;
// @internal
export type StaveText = VexStaveText;
export const StaveSection = VexStaveSection;
// @internal
export type Stave = VexStave;
// @internal
export type Curve = VexCurve;
// @internal
export type StaveTie = VexStaveTie;
// @internal
export type ClefNote = VexClefNote;
// @internal
export type StaveModifierPosition = VexStaveModifierPosition;
// @internal
export type TabStave = VexTabStave;
// @internal
export type TabNote = VexTabNote;
// @internal
export type TabSlide = VexTabSlide;
// @internal
export type TabNotePosition = VexTabNotePosition;
// @internal
export type TabNoteStruct = VexTabNoteStruct;
// @internal
export type Renderer = VexRenderer;
// @internal
export type RenderContext = VexRenderContext;
// @internal
export type SVGContext = VexSVGContext;
// @internal


const lineDefaults = [4, 2, 0, 1, 3];    // lines to turn off if there are less than 5

/**
 * @internal
 */
export interface GlyphInfo {
  width: number,
  height: number,
  yTop: number,
  yBottom: number,
  spacingRight: number,
  vexGlyph: string | null
}

// DI interfaces to create vexflow objects
/**
 * @internal
 */
export interface CreateVexNoteParams {
  isTuplet: boolean,
  measureIndex: number,
  clef: string,
  stemTicks: string,
  keys: string[],
  noteType: string,
  isCue?: boolean
}; 

/**
 * @internal
 */
export interface SmoVexTupletParams {
  vexNotes: Note[],
  numNotes: number,
  notesOccupied: number,
  ratioed: boolean,
  bracketed: boolean,
  location: number
};

export function chordSubscriptOffset() {
  return VF.ChordSymbol.subscriptOffset;
}
export function chordSuperscriptOffset() {
  return VF.ChordSymbol.superscriptOffset;
}
/**
 * @internal
 */
export interface SmoVexVoiceParams {
  actualBeats: number,
  beatDuration: number,
  notes: Note[]
}
export function createVoice(params: SmoVexVoiceParams) {
  const voice = new VF.Voice({
    numBeats: params.actualBeats,
    beatValue: params.beatDuration
  }).setMode(VF.Voice.Mode.SOFT);
  voice.addTickables(params.notes);
  return voice;
}
/**
 * @internal
 */
export interface SmoVexStaveParams {
  x: number,
  y: number,
  padLeft: number,
  id: string,
  staffY: number,
  staffWidth: number,
  forceClef: boolean,
  clef: string,
  forceKey: boolean,
  key: string,
  canceledKey: string | null,
  startX: number,
  adjX: number,
  lines: number
}
export function createTabStave(box: SvgBox, spacing: number, numLines: number): TabStave {
  return new VF.TabStave(box.x, box.y, box.width, {
    spacingBetweenLinesPx: spacing,
    numLines: numLines
  });
}
/** The music font the score is drawn in (set by setFontStack), used to look up glyph sizes */
let currentMusicFont = 'Bravura';
/**
 * The size of a glyph in the current music font, from the table generated from VexFlow 4's glyph data
 * (src/common/glyphWidths.ts).  A glyph the font doesn't have comes from Bravura, as VexFlow 4's font
 * stack did.  undefined if neither has it.
 */
function glyphExtent(name: string): GlyphExtent | undefined {
  return (glyphTables[currentMusicFont] ?? glyphTables.Bravura).glyphs[name] ?? glyphTables.Bravura.glyphs[name];
}
/**
 * The width of a glyph, used to estimate layout before drawing.  VexFlow 5 measures glyphs by drawing
 * them on a canvas, which Node doesn't have, so the width comes from a fixed table that gives the same
 * numbers VexFlow 4 did (specs/053-vexflow-5, research D3).  A glyph that isn't in the table uses
 * the width in smoGlyph.
 * @param smoGlyph
 * @returns
 */
export function getGlyphWidth(smoGlyph: GlyphInfo) {
  if (smoGlyph.vexGlyph) {
    const extent = glyphExtent(smoGlyph.vexGlyph);
    if (extent) {
      return (extent.xMax - extent.xMin) * glyphPixels();
    }
  }
  return smoGlyph.width;
}
/**
 * A slash, for slash notation.  VexFlow 5 takes the glyph's code point.  The slash has the duration
 * of the note it replaces, so the formatter gives it the same space as a note with a head; with a
 * whole-note duration, the first slash took the whole measure's space (issue #44).
 * @param duration - VexFlow duration of the note, for example '4' or '8d'
 */
export function getSlashGlyph(duration: string) {
  return new VF.GlyphNote(VF.Glyphs.repeatBarSlash, { duration }, { line: 2 });
}

export function getRepeatBar() {
  return new VF.GlyphNote(VF.Glyphs.repeat1Bar, { duration: 'w' }, { line: 2 });
}
export function getMultimeasureRest(multimeasureLength: number) {
  return new VF.MultiMeasureRest(multimeasureLength, { numberOfMeasures: multimeasureLength });
}
export function pitchToLedgerLine(vexPitch: string, clef: string) {
  return -1.0 * (VF.keyProperties(vexPitch).line - 4.5)
  - VF.clefProperties(clef).lineShift;
}
export function vexCanonicalNotes(): any {
  return VF.Music.canonicalNotes;
}
/**
 * The VexFlow names for a clef.  VexFlow has no 'vocal-tenor': it is a treble clef with an 8 below,
 * and its notes are drawn an octave above where they sound.
 */
export function getVexClef(clef: string): { clef: string, annotation?: string, octaveShift: number } {
  if (clef === 'vocal-tenor') {
    return { clef: 'treble', annotation: '8vb', octaveShift: -1 };
  }
  return { clef, octaveShift: 0 };
}
/**
 * A clef change in the middle of a measure
 */
export function createClefNote(clef: string) {
  const vexClef = getVexClef(clef);
  return new VF.ClefNote(vexClef.clef, 'small', vexClef.annotation);
}
export function createStave(params: SmoVexStaveParams) {
  const stave = new VF.Stave(params.x, params.y, params.staffWidth - params.padLeft);
  stave.setAttribute('id', params.id);
  if (params.lines < 5) {
    const linesAr: any = [];
    for (let i = 0; i < lineDefaults.length; ++i) {
      const visible = lineDefaults[i] < params.lines;
      linesAr.push({ visible });
    }
    stave.setConfigForLines(linesAr);
  }
  stave.options.spaceAboveStaffLn = 0; // don't let vex place the staff, we want to.
  // Add a clef and time signature.
  if (params.forceClef) {
    const vexClef = getVexClef(params.clef);
    stave.addClef(vexClef.clef, undefined, vexClef.annotation);
  }
  if (params.forceKey) {
    const sig = new VF.KeySignature(params.key);
    if (params.canceledKey) {
      sig.cancelKey(params.canceledKey);
    }
    sig.addToStave(stave);
  }
  // const curX = stave.getNoteStartX();
  // stave.setNoteStartX(curX + (params.startX - params.adjX));  

  return stave;
}

/** Turn off the transparent mouse rectangle VexFlow 5 draws over notes and tuplets (see createStaveNote) */
function noPointerRect(element: unknown) {
  (element as any).shouldDrawPointerRect = false;
}
export function getVexTuplets(params: SmoVexTupletParams) {
  const vexTuplet = new VF.Tuplet(params.vexNotes, {
    numNotes: params.numNotes,
    notesOccupied: params.notesOccupied,
    ratioed: params.ratioed,
    bracketed: params.bracketed,
    location: params.location
  });
  noPointerRect(vexTuplet);
  return vexTuplet;
}
export function getVexNoteParameters(params: CreateVexNoteParams): { noteParams: StaveNoteStruct, duration: string } {
    var duration: any = params.stemTicks;
    if (typeof (duration) === 'undefined') {
      console.warn('bad duration in measure ' + params.measureIndex);
      duration = '8';
    }
    // transpose for instrument-specific keys
    const vexClef = getVexClef(params.clef);
    const noteParams: StaveNoteStruct = {
      clef: vexClef.clef,
      octaveShift: vexClef.octaveShift,
      keys: params.keys,
      duration: duration + params.noteType
    };
    return { noteParams, duration };
}
/**
 * Create a StaveNote.  A cue note is drawn smaller: VexFlow 5 has no per-note glyph scale, so the
 * note's font size is reduced by the same ratio VexFlow 4's glyph scale used (cue 19.8 to normal 39),
 * and the noteheads are built again at that size.
 */
export function createStaveNote(noteParams: StaveNoteStruct, isCue: boolean = false): StaveNote {
  const note = new VF.StaveNote(noteParams);
  // VexFlow 5 covers each note with a transparent rectangle that takes mouse events.  Smoosic finds
  // what is under the mouse itself, and the rectangles cover grace notes, so they are turned off.
  noPointerRect(note);
  // A rest is drawn at its pitch, which the user can move.  VexFlow 5 moves rests in a measure with
  // several voices to clear the other voices unless the rest's line is pinned.
  if (note.isRest()) {
    note.setRestLine(note.getKeyLine(0));
  }
  if (isCue) {
    const size = VF.Font.convertSizeToPointValue(note.getFontSize());
    note.setFontSize(`${size * defaultCueScale / vexNoteScale}pt`);
    note.reset();
  }
  return note;
}
/**
 * @internal
 */
export interface SmoVexStemParams {
  voiceCount: number,
  voiceIx: number,
  isAuto: boolean,
  isUp: boolean
}
export function applyStemDirection(params: SmoVexStemParams, vxParams: StaveNoteStruct) {
  if (params.voiceCount === 1 && params.isAuto) {
    vxParams.autoStem = true;
  } else if (!params.isAuto) {
    vxParams.stemDirection = params.isUp ? 1 : -1;
  } else if (params.voiceIx % 2) {
    vxParams.stemDirection = -1;
  } else {
    vxParams.stemDirection = 1;
  }
}
const setSameIfNull = (a: any, b: any) => {
  if (typeof (a) === 'undefined' || a === null) {
    return b;
  }
  return a;
};
export function createStaveText(text: string, position: number, options: any) {
  return new VexStaveText(text, position, options);
}
/**
 * @internal
 */
export interface SmoVexHairpinParams {
  vxStart: Note | null,
  vxEnd: Note | null,
  hairpinType: number,
  height: number,
  yOffset: number,
  leftShiftPx: number,
  rightShiftPx: number
}
export function createHairpin(params: SmoVexHairpinParams) {
  const vexParams: Record<string, Note> = {};
  if (params.vxStart) {
    vexParams.firstNote = params.vxStart;
  }
  if (params.vxEnd) {
    vexParams.lastNote = params.vxEnd;
  }
  const hairpin = new VF.StaveHairpin(
    vexParams, params.hairpinType);
  hairpin.setRenderOptions({
    height: params.height,
    yShift: params.yOffset,
    leftShiftPx: params.leftShiftPx,
    rightShiftPx: params.rightShiftPx
  });
  return hairpin;
}
/**
 * @internal
 */
export interface SmoVexSlurParameters {
  vxStart: Note | null,
  vxEnd: Note | null,
  thickness: number,
  xShift: number,
  yShift: number,
  cps: DOMPoint[],
  openingDirection: string,
  position: number,
  positionEnd: number
}
export const defaultMeasurePadding = VF.Stave.defaultPadding;
export function createSlur(params: SmoVexSlurParameters): Curve {
  if (params.vxStart === null && params.vxEnd === null) {
    throw(' slur with no points');
  }
  const vxStart = setSameIfNull(params.vxStart, params.vxEnd);
  const vxEnd = setSameIfNull(params.vxEnd, params.vxStart);
  const curve = new VF.Curve(vxStart!, vxEnd!,
    {
      thickness: params.thickness,
      xShift: params.xShift,
      yShift: params.yShift,
      cps: params.cps,
      openingDirection: params.openingDirection as 'up' | 'down' | 'auto',
      position: params.position,
      positionEnd: params.positionEnd
    });
  return curve;
}
/**
 * @internal
 */
export interface SmoVexTieParams {
  fromLines: number[],
  toLines: number[],
  firstNote: Note | null,
  lastNote: Note | null,
  vexOptions: any
}
export function createTie(params: SmoVexTieParams): StaveTie {
  const fromLines = params.fromLines;
  const toLines = params.toLines;
  const tie = new SmoVexStaveTie({
    firstNote: params.firstNote,
    lastNote: params.lastNote,
    firstIndexes: fromLines,
    lastIndexes: toLines
  });
  smoSerialize.vexMerge(tie.renderOptions, params.vexOptions);
  return tie;
}
export const vexNoteScale: number = 39;
export const defaultNoteScale: number = 30;
export const defaultCueScale: number = 19.8;

/** Pixels per font unit of the glyph table, at the default note scale (VexFlow 4's formula) */
export function glyphPixels() {
  const resolution = (glyphTables[currentMusicFont] ?? glyphTables.Bravura).resolution;
  return 96 * (defaultNoteScale / (resolution * 72));
}

// ---- Boxes from VexFlow's geometry (specs/053-vexflow-5, research D8 and D9; issue #58) ----
// Music drawn as font text has the wrong height when its SVG is measured, so the boxes Smoosic uses
// for selection, the cursor and layout come from VexFlow's own geometry.  VexFlow works in the page's
// coordinates; Smoosic's boxes are absolute, with the page's offset added (as SvgPageMap.offsetBbox).

/** A page, for its offset from the top of the first page */
export interface BoxPage { box: SvgBox }
/** VexFlow's box for an element, in page coordinates, or null if it has none (or can't say) */
function vexBounds(element: unknown): { x: number, y: number, w: number, h: number } | null {
  try {
    const bb = (element as any)?.getBoundingBox?.();
    if (!bb) {
      return null;
    }
    const rv = { x: bb.getX(), y: bb.getY(), w: bb.getW(), h: bb.getH() };
    return [rv.x, rv.y, rv.w, rv.h].every((v) => Number.isFinite(v)) ? rv : null;
  } catch (e) {
    return null;
  }
}
/**
 * The box VexFlow gives for an element it drew, in Smoosic's absolute coordinates.  null if VexFlow
 * has no box for it.  Never throws.
 */
export function vexBox(element: unknown, page: BoxPage): SvgBox | null {
  const bb = vexBounds(element);
  return bb ? { x: bb.x + page.box.x, y: bb.y + page.box.y, width: bb.w, height: bb.h } : null;
}
/** The smallest box that holds all the boxes, or null if there are none */
export function unionBoxes(boxes: (SvgBox | null | undefined)[]): SvgBox | null {
  const present = boxes.filter((bb) => bb) as SvgBox[];
  if (present.length === 0) {
    return null;
  }
  const x = Math.min(...present.map((bb) => bb.x));
  const y = Math.min(...present.map((bb) => bb.y));
  const right = Math.max(...present.map((bb) => bb.x + bb.width));
  const bottom = Math.max(...present.map((bb) => bb.y + bb.height));
  return { x, y, width: right - x, height: bottom - y };
}
/**
 * A note's box for selection and the cursor: its noteheads, stem and flag, and every modifier except
 * the text ones (annotations such as lyrics, and chord symbols), which have boxes of their own.
 * Works for grace notes too.  Other notes (tab notes, glyph notes) use VexFlow's box for the note.
 */
export function vexNoteBox(note: unknown, page: BoxPage): SvgBox | null {
  if (!(note instanceof VF.StaveNote)) {
    return vexBox(note, page);
  }
  let boxes: (SvgBox | null)[];
  try {
    boxes = [vexBox({ getBoundingBox: () => note.getBoundingBox(false) }, page)];
  } catch (e) {
    return null;
  }
  const textCategories = [VF.Annotation.CATEGORY, VF.ChordSymbol.CATEGORY];
  note.getModifiers().forEach((modifier) => {
    if (!textCategories.includes(modifier.getCategory())) {
      boxes.push(vexBox(modifier, page));
    }
  });
  return boxes[0] ? unionBoxes(boxes) : null;
}

/**
 * A text element (a lyric or annotation) as a line of text: VexFlow's x and width, and the font's
 * ascent and descent around the baseline, which is what measuring the SVG text gave.  VexFlow's own box
 * is the ink, so a syllable without ascenders is shorter than its line; lyric verses are spaced by these
 * heights (VxSystem.updateLyricOffsets), and a line box is easier to click.
 */
export function textLineSource(element: unknown): { getBoundingBox: () => unknown } {
  return {
    getBoundingBox: () => {
      const bb = (element as any).getBoundingBox();
      const metrics = (element as any).getTextMetrics?.();
      const ascent = metrics?.fontBoundingBoxAscent;
      const descent = metrics?.fontBoundingBoxDescent;
      if (!bb || !Number.isFinite(ascent) || !Number.isFinite(descent)) {
        return bb;
      }
      const baseline = bb.getY() + (metrics.actualBoundingBoxAscent ?? 0);
      const box = { x: bb.getX(), y: baseline - ascent, w: bb.getW(), h: ascent + descent };
      return { getX: () => box.x, getY: () => box.y, getW: () => box.w, getH: () => box.h };
    }
  };
}
/**
 * What drew each Smoosic object: the VexFlow elements (anything with getBoundingBox), or a box already
 * in absolute coordinates for something Smoosic drew itself, and a shift applied after drawing.  Kept
 * in a WeakMap so nothing is added to the score's objects, and nothing can end up in a saved file.
 */
export type DrawnBySource = unknown | { box: SvgBox };
const drawnBy: WeakMap<object, { sources: DrawnBySource[], dx: number, dy: number }> = new WeakMap();
/** Record what drew a score object (replacing what drew it before), and any shift applied after */
export function setDrawnBy(smoObject: object, sources: DrawnBySource[], dx: number = 0, dy: number = 0) {
  drawnBy.set(smoObject, { sources, dx, dy });
}
/** The box of what drew a score object, or null if nothing is recorded or nothing has a box */
export function drawnBox(smoObject: object, page: BoxPage): SvgBox | null {
  const entry = drawnBy.get(smoObject);
  if (!entry) {
    return null;
  }
  const box = unionBoxes(entry.sources.map((source) => {
    const absolute = (source as { box?: SvgBox })?.box;
    if (absolute && typeof (absolute.x) === 'number' && !(source as any).getBoundingBox) {
      return absolute;
    }
    return vexBox(source, page);
  }));
  return box ? { x: box.x + entry.dx, y: box.y + entry.dy, width: box.width, height: box.height } : null;
}
/** Elements whose box had to be measured from the SVG because VexFlow gave none (FR-008) */
const boxFallbacks: { kind: string, id: string }[] = [];
export function recordBoxFallback(kind: string, id: string) {
  boxFallbacks.push({ kind, id });
}
export function clearBoxFallbacks() {
  boxFallbacks.splice(0);
}
/** The elements measured from the SVG since the last full render, for the layout debug and checks */
export function getBoxFallbacks(): { kind: string, id: string }[] {
  return boxFallbacks.slice();
}

/** The music fonts Smoosic offers */
export const musicFonts = ['Bravura', 'Gonville', 'Petaluma', 'Leland'];
/**
 * Make a music font VexFlow's font.  A font Smoosic doesn't offer is drawn in Bravura.  The font has
 * to be loaded first (loadMusicFont).
 * VexFlow's own text (fret numbers, fingerings, tab ties...) keeps VexFlow 4's 'Arial, sans-serif'
 * rather than VexFlow 5's Academico, so it looks as it did.
 */
export function setFontStack(font: string) {
  currentMusicFont = musicFonts.includes(font) ? font : 'Bravura';
  VexFlow.setFonts(...fontStack(currentMusicFont));
  VexFlow.setTextFonts('Arial', 'sans-serif');
}
/**
 * The fonts VexFlow draws music with: the chosen font, then Bravura for any glyph it lacks (Leland and
 * Gonville have no chord symbol glyphs, for example), as VexFlow 4's font stacks did.
 */
function fontStack(font: string): string[] {
  return font === 'Bravura' ? ['Bravura'] : [font, 'Bravura'];
}

/** Where the font files are served, set by the application (configuration musicFontPath) */
let musicFontPath = '../styles/fonts/vexflow/';
/** Set the folder the VexFlow font files are served from */
export function setMusicFontPath(path: string) {
  musicFontPath = path.endsWith('/') ? path : path + '/';
}
/** The font files the build copies from the @vexflow-fonts packages (build/build.js) */
const fontFiles: Record<string, { file: string, descriptors: Record<string, string> }[]> = {
  Bravura: [{ file: 'bravura.woff2', descriptors: { display: 'block' } }],
  Gonville: [{ file: 'gonville.woff2', descriptors: { display: 'block' } }],
  Petaluma: [{ file: 'petaluma.woff2', descriptors: { display: 'block' } }],
  Leland: [{ file: 'leland.woff2', descriptors: { display: 'block' } }]
};
/** One load per font, so a font is fetched once.  Resolves true if the font loaded. */
const fontLoads: Map<string, Promise<boolean>> = new Map();
/** The font asked for most recently.  An earlier request that finishes later doesn't replace it. */
let requestedFont = '';
/** Fonts that failed and have been reported, so each is reported once */
const reportedFonts: Set<string> = new Set();

function loadFontFiles(name: string): Promise<boolean> {
  if (typeof FontFace === 'undefined') {
    // Node (unit tests): nothing is drawn, so there is nothing to load
    return Promise.resolve(true);
  }
  let load = fontLoads.get(name);
  if (!load) {
    load = Promise.all(fontFiles[name].map((ff) => VF.Font.load(name, musicFontPath + ff.file, ff.descriptors)))
      .then(() => true, (reason) => {
        console.warn(`could not load font ${name}: ${reason}`);
        fontLoads.delete(name);  // try again next time
        return false;
      });
    fontLoads.set(name, load);
  }
  return load;
}
/**
 * Load text fonts that the page declares with @font-face (Smoosic's stylesheets declare its chord,
 * lyric and score fonts), so VexFlow measures text with them rather than a fallback font.  The browser
 * fetches such a font only when something asks for it.  A font that isn't declared, or doesn't load, is
 * skipped: the text is drawn in a fallback font, as the browser would.
 */
export async function loadTextFonts(families: string[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) {
    return;
  }
  await Promise.all([...new Set(families)].filter((ff) => ff).map((family) =>
    document.fonts.load(`16px "${family}"`).catch(() => [])));
}
/**
 * Load a music font from Smoosic's own files, then make it VexFlow's font (specs/053-vexflow-5,
 * contracts/vex-adapter.md).  A font that fails to load, or that Smoosic doesn't offer, is replaced by
 * Bravura, and onFallback is called once for that font.  If another font is asked for before this one
 * loads, the later request wins.
 * @returns the font the music is drawn in
 */
export async function loadMusicFont(name: string, onFallback?: (name: string) => void): Promise<string> {
  requestedFont = name;
  let font = musicFonts.includes(name) ? name : 'Bravura';
  // Bravura is always loaded: the other fonts fall back to it for glyphs they lack (fontStack)
  const [loaded] = await Promise.all([loadFontFiles(font), loadFontFiles('Bravura')]);
  if (!loaded || font !== name) {
    if (!reportedFonts.has(name)) {
      reportedFonts.add(name);
      onFallback?.(name);
    }
    font = 'Bravura';
    await loadFontFiles(font);
  }
  if (requestedFont === name) {
    setFontStack(font);
  }
  return font;
}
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
export function renderDynamics(context: any, text: string, fontSize: number, x: number, y: number) {
  const glyph = new VF.Element();
  glyph.setText(text);
  glyph.setFont(currentMusicFont, fontSize);
  glyph.renderText(context, x, y);
  return { width: glyph.getWidth(), height: glyph.getHeight() };
}
/**
 * The VexFlow 5 ornament name for a saved Smoosic ornament name.  Smoosic saves VexFlow 4's names,
 * and VexFlow 5 renamed the two inverted ornaments.
 */
export function getOrnamentGlyph(glyph: string) {
  const vex5Names: Record<string, string> = { mordent_inverted: 'mordentInverted', turn_inverted: 'turnInverted' };
  return vex5Names[glyph] ?? glyph;
}
/**
 * An annotation whose width can be left out of note spacing.  vexflow_smoosic had this as
 * Annotation.setReportWidth; VexFlow 5 doesn't, so this bridges it until an upstream release does
 * (specs/053-vexflow-5, research D7, and upstream.md).
 * VexFlow 5's Annotation.format spaces notes by getWidth(), and computeX() centres the text by
 * getWidth() too.  So getWidth() is 0 when the width is left out, and computeX() uses the real width.
 */
export class SmoVexAnnotation extends VF.Annotation {
  reportWidth: boolean = true;
  override getWidth(): number {
    return this.reportWidth ? super.getWidth() : 0;
  }
  override computeX(): { x: number; textWidth: number } {
    const reportWidth = this.reportWidth;
    this.reportWidth = true;
    try {
      return super.computeX();
    } finally {
      this.reportWidth = reportWidth;
    }
  }
}
/**
 * A tie with a box.  VexFlow 5's StaveTie.getBoundingBox works out a box only for a laissez vibrer
 * tie; any other tie gets Element's empty box at (0, 0), so a selected tie was outlined at the top
 * left of the page.  This gives every tie the box of the curves it draws, as VexFlow does for laissez
 * vibrer ties: a bridge until VexFlow has the change, vexflow/vexflow#494 (specs/053-vexflow-5,
 * upstream.md).
 */
export class SmoVexStaveTie extends VF.StaveTie {
  override getBoundingBox() {
    const parts = this.getRouteParts();
    return parts.length ? parts.reduce((box, part) => box.mergeWith(part)) : this.getRibbonBounds();
  }
}
/**
 * A pedal marking that draws when its "Ped." text is wider than the space to the next note.
 * VexFlow 5's drawBracketed throws ("notes must be in order of ascending x positions") when the text
 * ends past the next note; vexflow_smoosic left the check out ("Just go with it").  This is VexFlow 5's
 * drawBracketed without the throw, and the release bracket's horizontal segment never runs backwards
 * under the text: a bridge until VexFlow has the change, vexflow/vexflow#493 (specs/053-vexflow-5,
 * upstream.md).
 */
export class SmoVexPedalMarking extends VF.PedalMarking {
  override drawBracketed(): void {
    const self = this as any;
    const ctx = this.checkContext();
    let isPedalDepressed = false;
    let prevX = 0;
    let prevY = 0;
    let textWidth = 0;
    const notes: StaveNote[] = self.notes;
    const baselines = new Map(notes.map((note) => [note.checkStave(), 0]));
    for (const stave of baselines.keys()) baselines.set(stave, this.getYForStave(stave));
    notes.forEach((note, index) => {
      // each note starts or ends the pedal, in turn
      isPedalDepressed = !isPedalDepressed;
      const x = note.getAbsoluteX();
      const y = baselines.get(note.checkStave())!;
      // a release and depress on one note is the same note twice
      const nextNoteIsSame = notes[index + 1] === note;
      const prevNoteIsSame = notes[index - 1] === note;
      let xShift = 0;
      if (isPedalDepressed) {
        xShift = prevNoteIsSame ? 5 : 0;
        if (self.type === VF.PedalMarking.type.MIXED && !prevNoteIsSame) {
          // start with the text rather than a bracket
          textWidth = ctx.measureText(self.depressText).width;
          ctx.fillText(self.depressText, x, y);
          xShift = textWidth + self.renderOptions.textMarginRight;
        } else {
          ctx.beginPath();
          ctx.moveTo(x, y - self.renderOptions.bracketHeight);
          ctx.lineTo(x + xShift, y);
          ctx.stroke();
          ctx.closePath();
        }
      } else {
        // the end bracket, from where the last part ended.  When the text reaches past the release
        // corner, the horizontal segment has zero length instead of running backwards.
        const noteEndX = self.releaseX(note);
        const cornerX = nextNoteIsSame ? x - 5 : noteEndX - 5;
        ctx.beginPath();
        ctx.moveTo(Math.min(prevX, cornerX), prevY);
        ctx.lineTo(cornerX, y);
        ctx.lineTo(nextNoteIsSame ? x : noteEndX - 5, y - self.renderOptions.bracketHeight);
        ctx.stroke();
        ctx.closePath();
      }
      prevX = x + xShift;
      prevY = y;
    });
  }
}
/**
 * A volta (ending bracket) drawn with Smoosic's offset from the end of the stave.  VexFlow 4's
 * draw(stave, x) took the offset, and Smoosic passes -xOffsetEnd; VexFlow 5's draw() takes it from the
 * stave's modifiers instead.  This is VexFlow 5's draw with the offset as VexFlow 4 used it.
 */
export class SmoVexVolta extends VF.Volta {
  /** the x offset VexFlow 4's draw took: negative moves the bracket's end right */
  xOffset: number = 0;
  override draw(): void {
    const self = this as any;
    const stave = this.checkStave();
    const x = this.xOffset;
    const ctx = stave.checkContext();
    this.setRendered();
    const types = VF.Volta.type;
    let width = stave.getWidth() - x;
    const topY = stave.getYForTopText(stave.getNumLines()) + self.yShift;
    const vertHeight = 1.5 * stave.getSpacingBetweenLines();
    switch (self.type) {
      case types.BEGIN:
        ctx.fillRect(this.getX() + x, topY, 1, vertHeight);
        break;
      case types.END:
        width -= 5;
        ctx.fillRect(this.getX() + x + width, topY, 1, vertHeight);
        break;
      case types.BEGIN_END:
        width -= 3;
        ctx.fillRect(this.getX() + x, topY, 1, vertHeight);
        ctx.fillRect(this.getX() + x + width, topY, 1, vertHeight);
        break;
      default:
        break;
    }
    // the ending's number, at its start
    if (self.type === types.BEGIN || self.type === types.BEGIN_END) {
      this.renderText(ctx, x + 5, topY - self.yShift + 15);
    }
    ctx.fillRect(this.getX() + x, topY, width, 1);
  }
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
export class SmoVexChordSymbol extends VF.ChordSymbol {
  /**
   * A glyph's size relative to the text, for a glyph VexFlow 4 scaled by 1 (the +); each other glyph is
   * also scaled by its own VexFlow 4 chord scale (chordGlyphScale).  Matched by eye against VexFlow 4's
   * pictures, which drew glyphs at 20pt times a tenth of the font size.
   */
  static glyphScale = 1.6;
  /** VexFlow 4's superscript and subscript size (VexFlow 5's is 0.6) */
  static vex4SuperSubRatio = 0.66;
  override getSymbolBlock(params: { text?: string, symbolModifier?: number } = {}) {
    const block = super.getSymbolBlock(params as any);
    const { family, size, weight, style } = this.fontInfo;
    const points = VF.Font.convertSizeToPointValue(size);
    const ratio = block.isSuperscript() || block.isSubscript() ? SmoVexChordSymbol.vex4SuperSubRatio : 1;
    // SMuFL glyphs are in Unicode's private use area
    const isGlyph = /^[-]+$/.test(block.getText());
    const musicFamilies = fontStack(currentMusicFont).join(',');
    if (isGlyph) {
      const glyphScale = SmoVexChordSymbol.glyphScale * chordGlyphScale(block.getText());
      block.setFont(musicFamilies, points * ratio * glyphScale, weight, style);
    } else {
      block.setFont(`${family},${musicFamilies}`, points * ratio, weight, style);
    }
    return block;
  }
}
/** SMuFL glyph names by code point, built once from VexFlow's Glyphs */
let glyphNamesByCode: Map<string, string> | null = null;
/**
 * VexFlow 4's scale for a chord symbol glyph, relative to the others (the + is 1, the flat 0.9, a
 * bracket 0.8...), from its chord symbol metrics (src/common/glyphWidths.ts).  1 for a glyph it
 * doesn't list.
 */
function chordGlyphScale(text: string): number {
  const glyphs = (glyphTables[currentMusicFont] ?? glyphTables.Bravura).chordSymbol.glyphs;
  const codes = VF.Glyphs as unknown as Record<string, string>;
  // VexFlow 5 draws a chord's sharp and flat with the chord symbol accidentals; VexFlow 4 used the
  // ordinary ones, which its table lists
  const vex4Names: Record<string, string> = { csymAccidentalFlat: 'accidentalFlat', csymAccidentalSharp: 'accidentalSharp' };
  if (!glyphNamesByCode) {
    glyphNamesByCode = new Map(Object.keys(codes).map((nn) => [codes[nn], nn]));
  }
  const vex5Name = glyphNamesByCode.get(text);
  const name = vex5Name ? (vex4Names[vex5Name] ?? vex5Name) : undefined;
  const scale = (name && glyphs[name] ? glyphs[name].scale : undefined) ?? 1;
  // VexFlow 4 drew a chord's sharp or flat a little smaller again, about as tall as a capital letter
  return name && name.startsWith('accidental') ? scale * 0.8 : scale;
}
/** Create a chord symbol in the given text font and size, ready for its blocks (SmoVexChordSymbol) */
export function createChordSymbol(family?: string, size?: number | string): SmoVexChordSymbol {
  const cs = new SmoVexChordSymbol();
  cs.setFont(family, size);
  return cs;
}
/**
 * An ornament that clears the end of an up stem.  Above a stem that points up, VexFlow 5 sets the
 * ornament on the end of the stem, touching a beam there; VexFlow 4 left about 8px.  A beam can turn
 * the stem after the ornament is made, so this is decided when the ornament is drawn.
 */
export class SmoVexOrnament extends VF.Ornament {
  /** how far above the end of an up stem the ornament goes (negative is up) */
  static stemClearance = -8;
  override draw(): void {
    const note = this.checkAttachedNote() as any;
    const aboveUpStem = this.getPosition() === VF.Modifier.Position.ABOVE && note.hasStem?.()
      && note.getStemDirection?.() === VF.Stem.UP;
    this.setYShift(aboveUpStem ? SmoVexOrnament.stemClearance : 0);
    super.draw();
  }
}
/** Create an annotation that can leave its width out of note spacing (setAnnotationReportWidth) */
export function createAnnotation(text: string): Annotation {
  return new SmoVexAnnotation(text);
}
/**
 * Leave an annotation's width out of note spacing, or put it back.  The annotation has to come from
 * createAnnotation.
 */
export function setAnnotationReportWidth(annotation: Annotation, reportWidth: boolean) {
  if (annotation instanceof SmoVexAnnotation) {
    annotation.reportWidth = reportWidth;
  }
}
/**
 * Draw a wavy vibrato line from x, the way VexFlow 4's Vibrato.renderVibrato did.  VexFlow 5 dropped
 * that helper, so Smoosic keeps its own copy.
 */
export interface VibratoLineOptions {
  harsh: boolean,
  vibratoWidth: number,
  waveWidth: number,
  waveGirth: number,
  waveHeight: number
}
export function renderVibratoLine(ctx: RenderContext, x: number, y: number, opts: VibratoLineOptions): void {
  const { harsh, vibratoWidth, waveWidth, waveGirth, waveHeight } = opts;
  const numWaves = vibratoWidth / waveWidth;
  ctx.beginPath();
  let i;
  if (harsh) {
    // zig-zag out along the top, and back along the bottom
    ctx.moveTo(x, y + waveGirth + 1);
    for (i = 0; i < numWaves / 2; ++i) {
      ctx.lineTo(x + waveWidth, y - waveHeight / 2);
      x += waveWidth;
      ctx.lineTo(x + waveWidth, y + waveHeight / 2);
      x += waveWidth;
    }
    for (i = 0; i < numWaves / 2; ++i) {
      ctx.lineTo(x - waveWidth, y - waveHeight / 2 + waveGirth + 1);
      x -= waveWidth;
      ctx.lineTo(x - waveWidth, y + waveHeight / 2 + waveGirth + 1);
      x -= waveWidth;
    }
    ctx.fill();
  } else {
    // smooth waves out along the top, and back along the bottom
    ctx.moveTo(x, y + waveGirth);
    for (i = 0; i < numWaves / 2; ++i) {
      ctx.quadraticCurveTo(x + waveWidth / 2, y - waveHeight / 2, x + waveWidth, y);
      x += waveWidth;
      ctx.quadraticCurveTo(x + waveWidth / 2, y + waveHeight / 2, x + waveWidth, y);
      x += waveWidth;
    }
    for (i = 0; i < numWaves / 2; ++i) {
      ctx.quadraticCurveTo(x - waveWidth / 2, y + waveHeight / 2 + waveGirth, x - waveWidth, y + waveGirth);
      x -= waveWidth;
      ctx.quadraticCurveTo(x - waveWidth / 2, y - waveHeight / 2 + waveGirth, x - waveWidth, y + waveGirth);
      x -= waveWidth;
    }
    ctx.fill();
  }
}

export function addChordGlyph(cs: VexChordSymbol, symbol: string) {
  cs.addGlyph(symbol);
}
/**
 * get a glyph code to render
 * @param code 
 * @returns 
 */
export function getVexGlyphFromChordCode(code: string) {
  if (code === 'csymDiminished' || code === 'csymHalfDiminished' || code === 'csymAugmented' || code === 'csymMajorSeventh') {
    return code;
  }
  return ChordSymbolGlyphs[code].code;
}
export function createTextNote(code: string) {
  return new VexTextNote({ glyph: code, duration: '8' }).setLine(2);
}
/**
 * Get the chord symbol glyph from the vex glyph
 * @export
 * @param {string} code
 * @return {*} 
 */
export function getChordSymbolGlyphFromCode(code: string) {
  const keys = Object.keys(ChordSymbolGlyphs);
  const rv = keys.find((key) => ChordSymbolGlyphs[key].code === code);
  if (typeof(rv) === 'string') {
    return rv;
  }
  return code;
}
/**
 * The metrics of a chord symbol glyph in the current music font, in font units, from VexFlow 4's
 * chord symbol data (src/common/glyphWidths.ts).  VexFlow 5 dropped ChordSymbol.metrics.
 */
export function getChordSymbolMetricsForGlyph(code: string): ChordGlyphMetrics | undefined {
  if (code === 'b') {
    code = 'accidentalFlat';
  }
  if (code === '#') {
    code = 'accidentalSharp';
  }
  const table = glyphTables[currentMusicFont] ?? glyphTables.Bravura;
  return table.chordSymbol.glyphs[code] ?? glyphTables.Bravura.chordSymbol.glyphs[code];
}
/** The height (ha) of a chord symbol glyph in the current music font, in font units */
export function getChordSymbolGlyphHeight(code: string): number {
  return glyphExtent(code)?.ha ?? 0;
}
/** The font units per em of the glyph table, which replaces VexFlow 4's ChordSymbol.engravingFontResolution */
export function chordEngravingFontResolution(): number {
  return (glyphTables[currentMusicFont] ?? glyphTables.Bravura).resolution;
}
/**
 * The y shift of a chord symbol glyph block.  VexFlow 4 read it from the glyph, which was never given
 * one, so it is 0 unless the block sets yShift.
 */
export function blockMetricsYShift(glyph: { yShift?: number }) {
  return glyph.yShift ?? 0;
}
/** The family of the music font the score is drawn in */
export function getMusicFontFamily(): string {
  return currentMusicFont;
}
// Glyph data.  Note Vex4 and Vex5 have different requirements.  Vex5 expects the unicode identifier (16-bit number)
// where vex4 expects a string glyph
export const ChordSymbolGlyphs: Record<string, { code: string }> = {
  diminished: {
    code: 'csymDiminished',
  },
  dim: {
    code: 'csymDiminished',
  },
  halfDiminished: {
    code: 'csymHalfDiminished',
  },
  '+': {
    code: 'csymAugmented',
  },
  augmented: {
    code: 'csymAugmented',
  },
  majorSeventh: {
    code: 'csymMajorSeventh',
  },
  csymMinor: {
    code: 'csymMinor',
  },
  minor: {
    code: 'csymMinor',
  },
  '-': {
    code: 'csymMinor',
  },
  '(': {
    code: 'csymParensLeftTall',
  },  
  leftParen: {
    code: 'csymParensLeftTall',
  },
  ')': {
    code: 'csymParensRightTall',
  },
  rightParen: {
    code: 'csymParensRightTall',
  },
  leftBracket: {
    code: 'csymBracketLeftTall',
  },
  rightBracket: {
    code: 'csymBracketRightTall',
  },  
  leftParenTall: {
    code: 'csymParensLeftVeryTall',
  }, rightParenTall: {
    code: 'csymParensRightVeryTall',
  },
  '/': {
    code: 'csymDiagonalArrangementSlash',
  },
 over: {
    code: 'csymDiagonalArrangementSlash',
  },
  '#': {
    code: 'accidentalSharp',
  },
  b: {
    code: 'accidentalFlat',
  },
};
export const vexOrnaments: Record<string, string> = {
  mordent: '\ue56c' /*ornamentShortTrill*/,
  mordent_inverted: '\ue56d' /*ornamentMordent*/,
  turn: '\ue567' /*ornamentTurn*/,
  turn_inverted: '\ue569' /*ornamentTurnSlash*/,
  tr: '\ue566' /*ornamentTrill*/,
  upprall: '\ue5b5' /*ornamentPrecompSlideTrillDAnglebert*/,
  downprall: '\ue5c3' /*ornamentPrecompDoubleCadenceUpperPrefix*/,
  prallup: '\ue5bb' /*ornamentPrecompTrillSuffixDandrieu*/,
  pralldown: '\ue5c8' /*ornamentPrecompTrillLowerSuffix*/,
  upmordent: '\ue5b8' /*ornamentPrecompSlideTrillBach*/,
  downmordent: '\ue5c4' /*ornamentPrecompDoubleCadenceUpperPrefixTurn*/,
  lineprall: '\ue5b2' /*ornamentPrecompAppoggTrill*/,
  prallprall: '\ue56e' /*ornamentTremblement*/,
  scoop: '\ue5d0' /*brassScoop*/,
  doit: '\ue5d5' /*brassDoitMedium*/,
  fall: '\ue5d7' /*brassFallLipShort*/,
  doitLong: '\ue5d2' /*brassLiftMedium*/,
  fallLong: '\ue5de' /*brassFallRoughMedium*/,
  bend: '\ue5e3' /*brassBend*/,
  plungerClosed: '\ue5e5' /*brassMuteClosed*/,
  plungerOpen: '\ue5e7' /*brassMuteOpen*/,
  flip: '\ue5e1' /*brassFlip*/,
  jazzTurn: '\ue5e4' /*brassJazzTurn*/,
  smear: '\ue5e2' /*brassSmear*/,
}