/**
 * Classes to support a {@link SmoSystemStaff}, which is a container for measures and
 * staff modifiers.
 * @module /smo/data/systemStaff
 * **/
import { SmoObjectParams, SmoAttrs, Pitch, ElementLike } from './common';
import { SmoMeasure, SmoMeasureParamsSer } from './measure';
import { SmoRehearsalMarkParams, SmoTempoParams, SmoVolta } from './measureModifiers';
import { SmoInstrumentParams, StaffModifierBase, SmoInstrument, SmoInstrumentMeasure, SmoTie, SmoStaffTextBracket, SmoStaffTextBracketParamsSer, StaffModifierBaseSer, SmoTabStave, SmoStaffHairpin } from './staffModifiers';
import { SmoPartInfo, SmoPartInfoParamsSer } from './partInfo';
import { SmoSelector } from '../xform/selections';
import { FontInfo } from '../../common/vex';
/**
 * indicate that we need to serialize the key signature, etc.
 * maps beause we are going to be deserializing again in a different score
 * @category SmoObject
 */
export interface SmoStaffSerializationOptions {
    skipMaps: boolean;
    preserveIds: boolean;
    transposeInstruments: boolean;
}
/**
 * Constructor parameters for {@link SmoSystemStaff}.
 * Usually you will call
 * {@link SmoSystemStaff.defaults}, and modify the parameters you need to change,
 * or get the defaults from an existing staff
 * @param renumberingMap For alternate number, pickups, etc.
 * @param keySignatureMap map of keys to measures
 * @param measureInstrumentMap map of instruments to staves
 * @param measures array of {@link SmoMeasure}
 * @param modifiers slurs and such
 * @param partInfo
 * @category SmoObject
 */
export interface SmoSystemStaffParams {
    staffId: number;
    /**
     *   For alternate number, pickups, etc.
     * */
    renumberingMap: Record<number, number>;
    /**
     * map of keys to measures
     */
    keySignatureMap: Record<number, string>;
    measureInstrumentMap: Record<number, SmoInstrumentParams>;
    /**
     * array of {@link SmoMeasure})
     */
    measures: SmoMeasure[];
    /**
     * modifiers slurs and such
     * */
    modifiers: StaffModifierBase[];
    /**
     * information about the part
     */
    partInfo?: SmoPartInfo;
    /**
     * text lines
     */
    textBrackets?: SmoStaffTextBracket[];
    /**
     *guitar tablature
     */
    tabStaves: SmoTabStave[];
}
/**
 * Serialized components of a stave
 * @category serialization
 */
export interface SmoSystemStaffParamsSer {
    /**
     * class name
     */
    ctor: string;
    /**
     * index of the staff
     */
    staffId: number;
    /**
     * map of measure numbers vs. indices of measures
     */
    renumberingMap?: Record<number, number>;
    /**
     * locations of key signature changes
     */
    keySignatureMap?: Record<number, string>;
    /**
     * map of measures to instruments (clef, transpose, sounds)
     */
    measureInstrumentMap: Record<number, SmoInstrumentParams>;
    /**
     * measure container
     */
    measures: SmoMeasureParamsSer[];
    /**
     * array of modifiers like slurs
     */
    modifiers: StaffModifierBaseSer[];
    /**
     * Associated part information for this stave
     */
    partInfo: SmoPartInfoParamsSer;
    /**
     * text brackets are another kind of modifier
     */
    textBrackets: SmoStaffTextBracketParamsSer[];
    /**
     * guitar tablature
     */
    tabStaves: SmoTabStave[];
}
/**
 * A staff is a line of music that can span multiple measures.
 * A system is a line of music for each staff in the score.  So a staff
 * spans multiple systems.
 * A staff modifier connects 2 points in the staff.
 * @category SmoObject
 * */
export declare class SmoSystemStaff implements SmoObjectParams {
    /**
     * Gets the instrument assigned to a given measure
     * @param measureInstrumentMap
     * @param measureIndex
     * @returns
     */
    static getStaffInstrument(measureInstrumentMap: Record<number, SmoInstrument>, measureIndex: number): SmoInstrument;
    static getStaffInstrumentArray(measureInstrumentMap: Record<number, SmoInstrumentParams>): SmoInstrumentMeasure[];
    staffId: number;
    renumberingMap: Record<number, number>;
    keySignatureMap: Record<number, string>;
    partInfo: SmoPartInfo;
    measureInstrumentMap: Record<number, SmoInstrument>;
    measures: SmoMeasure[];
    modifiers: StaffModifierBase[];
    textBrackets: SmoStaffTextBracket[];
    bracketMap: Record<number, ElementLike[]>;
    tabStaves: SmoTabStave[];
    attrs: SmoAttrs;
    ctor: string;
    _mappedStaffId: number;
    static get defaults(): SmoSystemStaffParams;
    setMappedStaffId(value: number): void;
    getMappedStaffId(): number;
    constructor(params: SmoSystemStaffParams);
    /**
     * records need to be serialized separately from other elements in parameters
     *
     * @static
     * @type {string[]}
     * @memberof SmoSystemStaff
     */
    static serializableElements: string[];
    static recordElements: string[];
    static get defaultParameters(): string[];
    get renderableModifiers(): StaffModifierBase[];
    serialize(options: SmoStaffSerializationOptions): SmoSystemStaffParamsSer;
    /**
     * A single `pitches` entry in a slur's selector points at a grace note.  Slurs saved before that
     * sometimes kept the pitch that was selected when the slur was made.  On a note without grace notes
     * the entry can't mean a grace note, so clear it; then adding a grace note later doesn't move the slur.
     * @param slur the slur being loaded
     * @param staffId the staff being loaded
     * @param measures the staff's measures
     */
    static clearStaleSlurPitches(slur: StaffModifierBase, staffId: number, measures: SmoMeasure[]): void;
    static deserialize(jsonObj: SmoSystemStaffParamsSer, transposeInstruments: boolean): SmoSystemStaff;
    /**
     * We have created a score with staff mappings.  Everything on this staff that refers to staff
     * 'from' refers to staff 'to' now.
     */
    mapStaffFromTo(from: number, to: number): void;
    /**
     * A staff was inserted above this one, or removed.  Everything on this staff that refers to a staff
     * number at or beyond `fromIndex` moves by `delta`.
     * @param fromIndex the staff numbers that are this large or larger move
     * @param delta how far they move
     */
    shiftStaffReferences(fromIndex: number, delta: number): void;
    /**
     * Change the staff numbers in everything on this staff that refers to a staff: modifiers (with the
     * releases of a pedal marking), text brackets, tab staves and instrument selectors.  Each one gets new
     * selectors, because one selector can be used for both ends.
     * @param renumber gives the new number for a staff number
     */
    renumberStaffReferences(renumber: (staff: number) => number): void;
    updateMeasureFormatsForPart(): void;
    /**
     * Get the active instrument at the given measure
     * @param measureIndex
     * @returns
     */
    getStaffInstrument(measureIndex: number): SmoInstrument;
    getInstrumentList(): SmoInstrument[];
    consolidateInstruments(): void;
    updateInstrumentOffsets(): void;
    /**
     * Set each transposing instrument's enharmonic key choice from the part keys its measures already
     * have, as when MusicXML gives the key each part is written in.  The first measure of the instrument
     * whose part key has two names (C#/Db, F#/Gb) decides: if its key is not the name the concert key gives
     * by default, the instrument takes the other name.  Each measure gets the instrument's choice.
     */
    enharmonicKeysFromPartKeys(): void;
    isRest(index: number): boolean;
    /**
     * for the purposes of breaking up multimeasure rests, isRepeat is true if
     * the next bar has a start repeat, or the current bar has an end repeat.
     * @param index
     * @returns
     */
    isRepeat(index: number): boolean;
    isRepeatSymbol(index: number): boolean;
    isRehearsal(index: number): boolean;
    hasNonRestNotes(): boolean;
    hasInstrument(): boolean;
    findSimlarOverlap(modifier: StaffModifierBase): StaffModifierBase[];
    removeTabStaves(delList: SmoTabStave[]): void;
    updateTabStave(ts: SmoTabStave): void;
    get maxVoiceCount(): number;
    /**
     * Get all the pitches that start ties to the next measure, so that their
     * accidentals may be preserved
     * @param selector
     * @returns
     */
    getTiedPitchesForNextMeasure(measureIndex: number): Pitch[];
    getTabStaveForMeasure(selector: SmoSelector): SmoTabStave | undefined;
    getTabStavesForMeasureRow(measures: SmoMeasure[]): SmoTabStave[];
    /**
     * Replace all the staff modifiers: text brackets go in `textBrackets`, everything else in `modifiers`.
     * @param mods the slurs, ties, hairpins, text brackets and so on
     */
    _setRenderableModifiers(mods: StaffModifierBase[]): void;
    addStaffModifier(modifier: StaffModifierBase): void;
    removeStaffModifier(modifier: StaffModifierBase): void;
    /**
     * Slurs on the same notes are different slurs if they start or end on different grace notes (a
     * single `pitches` entry).  Other modifiers don't compare pitches.
     */
    static sameSlurEnds(a: StaffModifierBase, b: StaffModifierBase): boolean;
    /**
     * Remove the staff modifiers (slurs, ties, hairpins, brackets and so on) that start or end in a measure.
     * Used when the notes of the measure are removed.  Modifiers that only pass over the measure are kept.
     * @param measureIndex the index of the measure
     */
    removeModifiersInMeasure(measureIndex: number): void;
    getVoltaMap(startIndex: number, endIndex: number): SmoVolta[];
    /**
     * The endings with at least one measure from startIndex to endIndex.  An ending that crosses a system
     * or page break is in the range of each system or page it crosses, where getVoltaMap leaves it out.
     * @param startIndex the first measure index of the range
     * @param endIndex the last measure index of the range
     */
    getVoltasCrossing(startIndex: number, endIndex: number): SmoVolta[];
    getVoltasForMeasure(ix: number): SmoVolta[];
    getModifiersAt(selector: SmoSelector): StaffModifierBase[];
    getModifier(modData: any): StaffModifierBase | undefined;
    setLyricFont(fontInfo: FontInfo): void;
    setLyricAdjustWidth(adjustNoteWidth: boolean): void;
    setChordFont(fontInfo: FontInfo): void;
    setChordAdjustWidth(adjustNoteWidth: boolean): void;
    /**
     * Add a copy of a text bracket, replacing a text bracket with the same endpoints.  The copy keeps
     * the bracket's id, so that it can be found again (to edit, undo or remove it).
     */
    addTextBracket(bracketParams: SmoStaffTextBracket): void;
    /** Remove the text bracket with these endpoints */
    removeTextBracket(bracketParams: SmoStaffTextBracket): void;
    getTextBracketsStartingAt(selector: SmoSelector): SmoStaffTextBracket[];
    getSlursStartingAt(selector: SmoSelector): StaffModifierBase[];
    getSlursEndingAt(selector: SmoSelector): StaffModifierBase[];
    getTiesStartingAt(selector: SmoSelector): SmoTie[];
    getTiesEndingAt(selector: SmoSelector): StaffModifierBase[];
    getHairpinsStartingAt(selector: SmoSelector): SmoStaffHairpin[];
    getPedalMarkingsContaining(selector: SmoSelector): StaffModifierBase[];
    getModifiers(): StaffModifierBase[];
    applyBeams(): void;
    addRehearsalMark(index: number, parameters: SmoRehearsalMarkParams): void;
    removeTempo(index: number): void;
    addTempo(tempo: SmoTempoParams, index: number): void;
    removeRehearsalMark(index: number): void;
    /**
     * Make the staff modifiers (slurs, hairpins and so on) that start in a measure the same as they are in
     * the full score.  This staff is the one on display, and the score view may have fewer staves.
     *
     * This staff gets its own copies, with the same ids.  The two scores are edited separately, so a
     * modifier that was in both would be moved twice when a measure is added or deleted before it.
     * @param measureIndex the modifiers that start in this measure
     * @param ostaff the same staff in the full score
     */
    syncStaffModifiers(measureIndex: number, ostaff: SmoSystemStaff): void;
    /** Every place a staff modifier has: its ends, and the places inside a pedal marking where the pedal is released */
    private static placesOf;
    /**
     * Move every place a staff modifier has.  It gets new selectors, because one selector can be used for
     * both ends, or in the displayed and the full score.
     * @param moved gives the new selector for a selector
     */
    private static moveModifier;
    /**
     * Change the measure numbers of a slur, hairpin, text bracket or other staff modifier.
     * @param renumber gives the new number for a measure number
     */
    private static renumberModifier;
    /**
     * Change the measures the instruments of this staff start in.  Call it when a measure has been added or
     * deleted.  Each instrument goes on to the measure before the next one starts, the last one to the end.
     *
     * The instruments get new selectors, which are worked out from the measures they start in: the displayed
     * and the full score can have the same instrument.
     * @param newStart gives the new number for the measure an instrument starts in
     */
    private renumberInstruments;
    /**
     * Change the measure numbers of the endings (voltas) in this staff.  Call it when a measure is added or
     * deleted: an ending is kept in the measure it starts in, but it has the numbers of its measures too.
     * @param renumber gives the new number for a measure number
     */
    private renumberEndings;
    deleteMeasure(index: number): void;
    addKeySignature(measureIndex: number, key: string): void;
    _updateKeySignatures(): void;
    numberMeasures(): void;
    addDefaultMeasure(index: number, params: SmoMeasure): void;
    /**
     * Add the measure at the specified index, splicing the array as required.
     * @param index
     * @param measure
     * @param prototypeIndex the measure that `measure` has its settings from.  It has the instrument of that
     * measure.  By default, it is the measure that is at index now (or the last one, if there is none),
     * as in {@link SmoScore.addMeasure}.
     */
    addMeasure(index: number, measure: SmoMeasure, prototypeIndex?: number): void;
}
