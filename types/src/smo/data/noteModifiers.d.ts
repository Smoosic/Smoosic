/**
 * A note modifier is anything that is mapped to the note, but not part of the
 * pitch itself.  This includes grace notes, and note-text like lyrics.
 * @module /smo/data/noteModifiers
 */
import { SmoAttrs, Ticks, Pitch, SmoObjectParams, Transposable, SvgBox, SmoModifierBase, Clef, ElementLike } from './common';
import { FontInfo } from '../../common/vex';
/**
 * A note modifier is anything that is mapped to the note, but not part of the
 * pitch itself.  This includes grace notes, and note-text like lyrics.
 * All note modifiers have a serialize method and a 'ctor' parameter or deserialization
 * @category SmoObject
 */
export declare abstract class SmoNoteModifierBase implements SmoModifierBase {
    attrs: SmoAttrs;
    ctor: string;
    logicalBox: SvgBox | null;
    element: ElementLike;
    constructor(ctor: string);
    static deserialize(jsonObj: SmoObjectParams): any;
    abstract serialize(): any;
}
export declare function isClefChangeParamsSer(params: Partial<SmoClefChangeParamsSer>): params is SmoClefChangeParamsSer;
/**
 * @category SmoObject
 */
export interface SmoClefChangeParams {
    clef: string;
}
/**
 * @category serialization
 */
export interface SmoClefChangeParamsSer extends SmoClefChangeParams {
    /**
     * constructor
     */
    ctor: string;
    /**
     * attributes for ID
     */
    attrs: SmoAttrs;
}
/**
 * @category SmoObject
 */
export declare class SmoClefChange extends SmoNoteModifierBase {
    clef: Clef;
    static get defaults(): SmoClefChangeParamsSer;
    constructor(clefParams: SmoClefChangeParams);
    serialize(): SmoClefChangeParamsSer;
}
/**
 * used to construct {@link SmoGraceNote}
 *   beam group.
 * @category SmoObject
 */
export interface GraceNoteParams extends SmoModifierBase {
    /**
     * up, down, or auto
     */
    flagState: number;
    /**
     * same as for {@link SmoNote}
     */
    noteType: string;
    /**
     * same as for {@link SmoNote}
     */
    beamBeats: number;
    /**
     * auto, continue, end or secondary, as for {@link SmoNote}.  Breaks the beam between grace notes.
     */
    beamState: number;
    /**
     * should be same as note?
     */
    clef: string;
    /**
     * there's probably a name for this...
     */
    slash: boolean;
    /**
     * only used for beaming
     */
    ticks: Ticks;
    /**
     * Pitch, same as for {@link SmoNote}
     */
    pitches: Pitch[];
}
/**
 * serialized grace note
 * @category serialization
 */
export interface GraceNoteParamsSer extends GraceNoteParams {
    /**
     * constructor
     */
    ctor: string;
    /**
     * attributes for ID
     */
    attrs: SmoAttrs;
}
/**
 * A grace notes has many of the things an 'actual' note can have, but it doesn't take up
 * time against the time signature
 * @category SmoObject
 */
export declare class SmoGraceNote extends SmoNoteModifierBase implements Transposable {
    static get flagStates(): {
        auto: number;
        up: number;
        down: number;
    };
    /**
     * The same values as {@link SmoNote.beamStates}.  (note.ts imports this file, so they are repeated here.)
     */
    static get beamStates(): {
        auto: number;
        continue: number;
        end: number;
        secondary: number;
    };
    static get defaults(): GraceNoteParams;
    static get parameterArray(): string[];
    ticks: Ticks;
    pitches: Pitch[];
    slash: boolean;
    clef: string;
    noteType: string;
    beamState: number;
    renderId: string | null;
    /** display only: the VexFlow grace note that drew this one, set by the renderer, read by the note entry caret */
    vexGraceNote: unknown;
    hasTabNote: boolean;
    tickCount(): number;
    /**
     * The number of dots the grace note's length has (3072 is a dotted eighth)
     */
    get dots(): number;
    toVexGraceNote(): {
        duration: string;
        keys: string[];
        slash: boolean;
    };
    /**
     * Enumerations, saved by name
     */
    static get serializedEnums(): Record<string, Record<string, number>>;
    serialize(): GraceNoteParamsSer;
    constructor(parameters: Partial<GraceNoteParams>);
}
export type SmoArpeggioType = 'directionless' | 'rasquedo_up' | 'rasquedo_down' | 'roll_up' | 'roll_down' | 'brush_up' | 'brush_down' | 'none';
export declare const SmoArpeggioTypes: string[];
/**
 * @category SmoObject
 */
export interface SmoArpeggioParams {
    type: SmoArpeggioType;
}
/**
 * @category serialization
 */
export interface SmoArpeggioParamsSer {
    ctor: string;
    /**
     * stringified arpeggion enumeration
     */
    type: string;
}
export declare function isArpeggioType(tp: SmoArpeggioType | string): tp is SmoArpeggioType;
/**
 * A 'splatter' symbol next to a chord.
 * @category SmoObject
 */
export declare class SmoArpeggio extends SmoNoteModifierBase {
    static _types: Record<string, number>;
    static get types(): Record<string, number>;
    typeCode: number;
    constructor(params: SmoArpeggioParams);
    get typeString(): SmoArpeggioType;
    serialize(): SmoArpeggioParamsSer;
}
/**
 * Constructor parameters for {@link SmoMicrotone}
 * @category SmoObject
 */
export interface SmoMicrotoneParams extends SmoObjectParams {
    /**
     * indicates which modifier to alter the tone (e.g. 1/4 sharp)
     */
    tone: string;
    /**
     * the index of the pitch to alter
     */
    pitch: number;
}
/**
 * serialized microtones.
 * @category serialization
 */
export interface SmoMicrotoneParamsSer extends SmoMicrotoneParams {
    ctor: string;
    attrs: SmoAttrs;
}
/**
 * Microtones are treated similarly to ornaments.  There are not
 * rules for persisting throughout a measure, cancel etc.
 * @category SmoObject
*/
export declare class SmoMicrotone extends SmoNoteModifierBase {
    tone: string;
    pitchIndex: number;
    static readonly smoToVex: Record<string, string>;
    static readonly pitchCoeff: Record<string, number>;
    get toPitchCoeff(): number;
    get toVex(): string;
    static get defaults(): SmoMicrotoneParams;
    static get parameterArray(): string[];
    serialize(): SmoMicrotoneParamsSer;
    constructor(parameters: SmoMicrotoneParams);
}
/**
 * Constructor for {@link SmoOrnament}
 * @category SmoObject
 */
export interface SmoOrnamentParams {
    /**
     * postition, above or below
     */
    position?: string;
    /**
     * horizontal offset from note head
     */
    offset?: string;
    /**
     * accidental above/below
     */
    accidentalAbove?: string;
    accidentalBelow?: string;
    /**
     * code for the ornament
     */
    ornament: string;
}
/**
 * serializable ornament
 * @category serialization
 */
export interface SmoOrnamentParamsSer extends SmoOrnamentParams {
    /**
     * constructor
     */
    ctor: string;
}
/**
 * The settings of a trill, mordent or turn that the Ornaments dialog changes
 * @category SmoObject
 */
export interface SmoOrnamentOptions {
    /** accidental above, '' for none */
    accidentalAbove?: string;
    /** accidental below, '' for none */
    accidentalBelow?: string;
    /** 'after' draws the ornament delayed */
    offset?: string;
}
/**
 * Ornaments map to vex ornaments.  articulations vs. ornaments
 * is kind of arbitrary
 * @category SmoObject
 */
export declare class SmoOrnament extends SmoNoteModifierBase {
    static readonly ornaments: Record<string, string>;
    static readonly xmlOrnaments: Record<string, string>;
    static get mordents(): string[];
    static get turns(): string[];
    static readonly textNoteOrnaments: Record<string, string>;
    static readonly xmlJazz: Record<string, string>;
    static get jazzOrnaments(): string[];
    static get legacyJazz(): Record<string, string>;
    toVex(): string;
    isJazz(): boolean;
    isMordent(): boolean;
    isTurn(): boolean;
    /**
     * True for the ornaments that take an accidental above or below and can be delayed: trills,
     * mordents and turns
     */
    hasOptions(): boolean;
    position: string;
    offset: string;
    ornament: string;
    /**
     * accidental drawn above a trill, mordent or turn, empty for none
     */
    accidentalAbove: string;
    /**
     * accidental drawn below a trill, mordent or turn, empty for none
     */
    accidentalBelow: string;
    /**
     * The accidentals an ornament can show
     */
    static get accidentals(): string[];
    static get parameterArray(): string[];
    static get positions(): {
        above: string;
        below: string;
        auto: string;
    };
    static get offsets(): {
        on: string;
        after: string;
    };
    static get defaults(): SmoOrnamentParams;
    serialize(): SmoOrnamentParamsSer;
    constructor(parameters: SmoOrnamentParams);
}
/**
 * Constructor parameters for {@link SmoArticulation}
 * @category SmoObject
 */
export interface SmoArticulationParameters {
    /**
     * position, above or below
     */
    position?: string;
    /**
     * x offset
     */
    offset?: number;
    /**
     * articulation code
     */
    articulation: string;
}
/**
 * @category serialization
 */
export interface SmoArticulationParametersSer extends SmoArticulationParameters {
    ctor: string;
}
/**
 * Articulations map to notes, can be placed above/below
 * @category SmoObject
 */
export declare class SmoArticulation extends SmoNoteModifierBase {
    static get articulations(): Record<string, string>;
    static readonly xmlArticulations: Record<string, string>;
    static get positions(): {
        above: string;
        below: string;
        auto: string;
    };
    static get articulationToVex(): Record<string, string>;
    static get vexToArticulation(): Record<string, string>;
    static get parameterArray(): string[];
    static get positionToVex(): Record<string, number>;
    static get defaults(): SmoArticulationParameters;
    position: string;
    offset: number;
    articulation: string;
    adjX: number;
    serialize(): SmoArticulationParametersSer;
    constructor(parameters: SmoArticulationParameters);
}
/**
 * @internal
 */
export interface VexAnnotationParams {
    glyph?: string;
    symbolModifier?: number;
    text?: string;
}
/**
 * The persist-y parts of {@link SmoLyricParams}. We don't persist the selector
 * since that can change based on the position of the parent note
 * @category serialization
 */
export interface SmoLyricParamsSer extends SmoObjectParams {
    /**
     * constructor
     */
    ctor: string;
    /**
     * attributes for ID
     */
    attrs: SmoAttrs;
    /**
     * the lyric font
     */
    fontInfo: FontInfo;
    /**
     * classes for styling
     */
    classes: string;
    /**
     * which verse the lyric goes with
     */
    verse: number;
    /**
     * lyrics are used for chord changes or annotations, parser is different for each
     */
    parser: number;
    /**
     * indicates we should format for the width of the lyric
     */
    adjustNoteWidthLyric: boolean;
    /**
     * indicates we should format for the width of the chord
     */
    adjustNoteWidthChord: boolean;
    /**
     * fill color for text
     */
    fill: string;
    /**
     * translate to align lyrics.  Possibly this should not be serialized
     */
    translateX: number;
    /**
     * translate to align lyrics.  Possibly this should not be serialized
     */
    translateY: number;
    /**
     * for annotations, whether the text justifies above (top) or below (bottom) the note.
     * Matches VexFlow's own Annotation.VerticalJustify numbering (see SmoLyric.annotationVerticalJustify)
     * though this file has no VexFlow dependency itself.
     */
    verticalJustify: number;
    /**
     * the actual text
     */
    text: string | null;
}
/**
 * Used to construct a {@link SmoLyric} for both chords and lyrics
 * @category SmoObject
 */
export interface SmoLyricParams {
    /**
     * the lyric font
     */
    fontInfo: FontInfo;
    /**
     * classes for styling
     */
    classes: string;
    /**
     * which verse the lyric goes with
     */
    verse: number;
    /**
     * lyrics are used for chord changes or annotations, parser is different for each
     */
    parser: number;
    /**
     * indicates we should format for the width of the lyric
     */
    adjustNoteWidthLyric: boolean;
    /**
     * indicates we should format for the width of the chord
     */
    adjustNoteWidthChord: boolean;
    /**
     * fill color for text
     */
    fill: string;
    /**
     * translate to align lyrics.  Possibly this should not be serialized
     */
    translateX: number;
    /**
     * translate to align lyrics.  Possibly this should not be serialized
     */
    translateY: number;
    /**
     * for annotations, whether the text justifies above (top) or below (bottom) the note.
     * Matches VexFlow's own Annotation.VerticalJustify numbering (see SmoLyric.annotationVerticalJustify)
     * though this file has no VexFlow dependency itself.
     */
    verticalJustify: number;
    /**
     * the actual text
     */
    text: string | null;
}
/**
 * SmoLyric covers both chords and lyrics.  The parser tells you which
 * one you get.
 * @category SmoObject
 */
export declare class SmoLyric extends SmoNoteModifierBase {
    static readonly parsers: Record<string, number>;
    static get defaults(): SmoLyricParams;
    static get symbolPosition(): {
        SUPERSCRIPT: number;
        SUBSCRIPT: number;
        NORMAL: number;
    };
    static readonly annotationVerticalJustify: Record<string, number>;
    static get persistArray(): string[];
    static get parameterArray(): string[];
    ctor: string;
    text: string;
    fontInfo: FontInfo;
    parser: number;
    selector: string | null;
    adjustNoteWidthLyric: boolean;
    adjustNoteWidthChord: boolean;
    verse: number;
    skipRender: boolean;
    fill: string;
    translateX: number;
    translateY: number;
    verticalJustify: number;
    classes: string;
    adjX: number;
    adjY: number;
    musicYOffset: number;
    hyphenX: number;
    deleted: boolean;
    /**
     * Enumerations, saved by name
     */
    static get serializedEnums(): Record<string, Record<string, number>>;
    /**
     * offsets, saved as whole numbers
     */
    static get integerAttributes(): string[];
    serialize(): SmoLyricParamsSer;
    get adjustNoteWidth(): boolean;
    set adjustNoteWidth(val: boolean);
    static transposeChordToKey(chord: SmoLyric, offset: number, srcKey: string, destKey: string): SmoLyric;
    getClassSelector(): string;
    setText(text: string): void;
    isHyphenated(): boolean | 0;
    getText(): any;
    isDash(): boolean | 0;
    static _chordGlyphFromCode(code: string): string;
    static _tokenizeChordString(str: string): string[];
    constructor(lyricParams: SmoLyricParams);
}
/**
 * Used to create a {@link SmoBarline}
 * @category SmoObject
 */
export interface SmoNoteBarParams {
    barline: number;
}
export interface SmoNoteBarParamsSer extends SmoNoteBarParams {
    ctor: string;
    barline: number;
}
export declare class SmoNoteBar extends SmoNoteModifierBase {
    barline: number;
    static get defaults(): SmoNoteBarParams;
    static get parameterArray(): string[];
    static readonly barlines: Record<string, number>;
    constructor(parameters: SmoNoteBarParams);
    serialize(): SmoNoteBarParamsSer;
}
/**
 * The persisted bits of {@link SmoDynamicTextParams}
 * @category serialization
 */
export interface SmoDynamicTextSer extends SmoObjectParams {
    ctor: string;
    xOffset: number;
    fontSize: number;
    yOffsetLine: number;
    yOffsetPixels: number;
    text: string;
}
/**
 * Constructor parameters for {@link SmoDynamicText}
 * @category SmoObject
 */
export interface SmoDynamicTextParams extends SmoDynamicTextSer {
    ctor: string;
    xOffset: number;
    fontSize: number;
    yOffsetLine: number;
    yOffsetPixels: number;
    text: string;
}
/**
 * Dynamic text tells you how loud not to play.
 * @category SmoObject
 */
export declare class SmoDynamicText extends SmoNoteModifierBase {
    static get dynamics(): Record<string, string>;
    static get defaults(): SmoDynamicTextParams;
    static get persistArray(): string[];
    static get parameterArray(): string[];
    /** the smallest font size a dynamic marking can be given */
    static readonly minFontSize: number;
    /** the largest font size a dynamic marking can be given */
    static readonly maxFontSize: number;
    /**
     * True if the value can be used as the font size of a dynamic marking: a whole number from
     * {@link minFontSize} to {@link maxFontSize}.
     */
    static isValidFontSize(value: number): boolean;
    text: string;
    yOffsetLine: number;
    yOffsetPixels: number;
    xOffset: number;
    fontSize: number;
    /**
     * offsets, saved as whole numbers
     */
    static get integerAttributes(): string[];
    serialize(): object;
    constructor(dynamicParams: SmoDynamicTextParams);
}
/**
 * @category SmoObject
 */
export interface SmoTabBend {
    bendType: number;
    release: boolean;
    text: string;
}
/**
 * @category SmoObject
 */
export interface SmoFretPosition {
    string: number;
    fret: number;
}
/**
 * @category SmoObject
 */
export interface SmoTabNoteParams {
    positions: SmoFretPosition[];
    noteId: string;
    flagState: number;
    flagThrough: boolean;
    noteHead: number;
    isAssigned: boolean;
}
/**
 * @category serialization
 */
export interface SmoTabNoteParamsSer extends SmoTabNoteParams {
    ctor: string;
}
/**
 * @category SmoObject
 */
export declare class SmoTabNote extends SmoNoteModifierBase {
    static get defaults(): SmoTabNoteParams;
    positions: SmoFretPosition[];
    noteId: string;
    isAssigned: boolean;
    noteHead: number;
    flagState: number;
    flagThrough: boolean;
    static get flagStates(): {
        None: number;
        Up: number;
        Down: number;
    };
    static get noteHeads(): {
        number: number;
        x: number;
    };
    /**
     * Enumerations, saved by name
     */
    static get serializedEnums(): Record<string, Record<string, number>>;
    constructor(tabParams: SmoTabNoteParams);
    serialize(): SmoTabNoteParamsSer;
}
/**
 * Text drawn on the tab stave instead of the fret number for one pitch of a note
 * @category SmoObject
 */
export interface SmoFretTextEntry {
    /** the index of the pitch in the note, 0 for the lowest */
    pitchIndex: number;
    /** the text to draw instead of the fret number, such as 'x' for a muted string */
    text: string;
}
/**
 * @category SmoObject
 */
export interface SmoFretTextParams {
    texts: SmoFretTextEntry[];
}
/**
 * @category serialization
 */
export interface SmoFretTextParamsSer extends SmoFretTextParams {
    ctor: string;
}
/**
 * Text drawn on the tab stave instead of the fret number, by pitch position.  The frets are still
 * worked out from the pitches; only what is drawn for those pitches changes.
 * @category SmoObject
 */
export declare class SmoFretText extends SmoNoteModifierBase {
    texts: SmoFretTextEntry[];
    static get defaults(): SmoFretTextParams;
    /**
     * Clean up a list of entries: whole, non-negative pitch indices (numbers saved as text are read as
     * numbers), no empty text, one entry per pitch, in pitch order
     */
    static normalize(texts: SmoFretTextEntry[] | undefined): SmoFretTextEntry[];
    constructor(params: Partial<SmoFretTextParams>);
    /**
     * @param pitchIndex index of the pitch in the note
     * @returns the text for that pitch, or null to draw the fret number
     */
    textFor(pitchIndex: number): string | null;
    serialize(): SmoFretTextParamsSer;
}
/**
 * A finger number and a string number on one pitch of a note
 * @category SmoObject
 */
export interface SmoFingeringEntry {
    /** the index of the pitch in the note, 0 for the lowest */
    pitchIndex: number;
    /** the finger number, '0' to '5', 'T' for the thumb, or '' for none */
    finger: string;
    /** a value from SmoFingering.positions; saved by name */
    fingerPosition: number;
    /** the string number, 1 to 8, drawn circled; 0 for none */
    stringNumber: number;
    /** a value from SmoFingering.positions; saved by name */
    stringPosition: number;
}
/**
 * @category SmoObject
 */
export interface SmoFingeringParams {
    entries: Partial<SmoFingeringEntry>[];
}
/**
 * @category serialization
 */
export interface SmoFingeringParamsSer {
    ctor: string;
    entries: any[];
}
/**
 * Finger numbers and string numbers on the pitches of a note, one entry per pitch that has either
 * @category SmoObject
 */
export declare class SmoFingering extends SmoNoteModifierBase {
    entries: SmoFingeringEntry[];
    /**
     * Where a finger or string number is drawn.  auto is above the note, or below it for a finger
     * number in a lower voice
     */
    static get positions(): Record<string, number>;
    static get fingers(): string[];
    static get maxString(): number;
    static get defaults(): SmoFingeringParams;
    /**
     * A position from a name or a number, auto for anything else
     */
    static readPosition(value: any): number;
    static positionName(value: number): string;
    /**
     * Clean up a list of entries: whole, non-negative pitch indices, known fingers and positions,
     * strings 0 to 8, entries with no finger and no string number dropped, one entry per pitch (the
     * last one wins), in pitch order
     */
    static normalize(entries: Partial<SmoFingeringEntry>[] | undefined): SmoFingeringEntry[];
    constructor(params: Partial<SmoFingeringParams>);
    /**
     * @param pitchIndex index of the pitch in the note
     * @returns the entry for that pitch, if it has one
     */
    entryFor(pitchIndex: number): SmoFingeringEntry | undefined;
    /**
     * Entries with defaults left out and positions saved by name
     */
    serialize(): SmoFingeringParamsSer;
}
/**
 * One step of a bend: up or down, with its label, such as 'Full' or '1/2'
 * @category SmoObject
 */
export interface SmoBendStep {
    /** a value from SmoBend.bendTypes; saved by name */
    type: number;
    text: string;
}
/**
 * @category SmoObject
 */
export interface SmoBendParams {
    phrase: SmoBendStep[];
}
/**
 * A step as it is saved, with its type by name
 * @category serialization
 */
export interface SmoBendStepSer {
    type: string;
    text: string;
}
/**
 * @category serialization
 */
export interface SmoBendParamsSer {
    ctor: string;
    phrase: SmoBendStepSer[];
}
/**
 * A guitar bend on a note, drawn on its tab note: a phrase of steps, each up or down with a label
 * @category SmoObject
 */
export declare class SmoBend extends SmoNoteModifierBase {
    phrase: SmoBendStep[];
    static get bendTypes(): Record<string, number>;
    static get defaults(): SmoBendParams;
    /**
     * Read a step's type: a name, a number, or a number saved as text.  Anything else is up.
     */
    static readType(type: any): number;
    constructor(params: Partial<SmoBendParams> | SmoBendParamsSer);
    serialize(): SmoBendParamsSer;
}
export declare const noteModifierDynamicCtorInit: () => void;
