import { SmoNoteModifierBase } from '../data/noteModifiers';
import { Pitch } from '../data/common';
import { SmoSelector } from '../xform/selections';
import { XmlTupletData } from './xmlState';
/**
 * @category serialization
 */
export interface XmlOrnamentData {
    ctor: string;
    params: Record<string, string>;
}
/**
 * @category serialization
 */
export interface XmlSmoMap {
    xml: string;
    smo: string;
}
/**
 * @category serialization
 */
export interface XmlDurationAlteration {
    noteCount: number;
    noteDuration: number;
}
/**
 * @category serialization
 */
export interface XmlDuration {
    tickCount: number;
    duration: number;
    alteration: XmlDurationAlteration;
}
/**
 * Store slur information when parsing xml
 * @category serialization
 */
export interface XmlSlurType {
    number: number;
    type: string;
    orientation: string;
    placement: string;
    controlX: number;
    controlY: number;
    selector: SmoSelector;
    yOffset: number;
}
/**
 * Store tie  information when parsing xml
 * @category serialization
 */
export interface XmlTieType {
    number: number;
    type: string;
    orientation: string;
    selector: SmoSelector;
    pitchIndex: number;
}
/**
 * Store tuplet information when parsing xml
 * @category serialization
 */
export interface XmlTupletType {
    number: number;
    type: string;
    data: XmlTupletData | null;
}
/**
 * @category serialization
 */
export interface XmlTimeModificationType {
    actualNotes: number;
    normalNotes: number;
    normalType: number;
}
/**
 * @category serialization
 */
export interface XmlEndingData {
    numbers: number[];
    type: string;
}
export type LyricSyllabic = 'begin' | 'end' | 'middle' | 'single';
/**
 * Store lyric information when parsing xml
 * @category serialization
 */
export interface XmlLyricData {
    _text: string;
    verse: number | string;
    syllabic: LyricSyllabic;
}
/**
 * Utilities for parsing and serialzing musicXML.
 * @category serialization
 */
export declare class XmlHelpers {
    /**
     * mxml note 'types', really s/b stem types.
     * For grace notes, we use the note type and not duration
     * to get the flag
     */
    static get noteTypesToSmoMap(): Record<string, number>;
    static readonly _ticksToNoteTypeMap: Record<number, string>;
    static get ticksToNoteTypeMap(): Record<number, string>;
    /**
     * The MusicXML notehead for each VexFlow notehead code Smoosic stores in SmoNote.noteHead.
     * Codes ending in a digit draw the same head for every duration: 0 and 1 hollow, 2 and 3 filled.
     */
    static readonly noteHeadToXmlMap: Record<string, string>;
    /** The codes that draw a filled head whatever the note's value */
    static readonly filledNoteHeads: string[];
    /** The codes that draw a hollow head whatever the note's value */
    static readonly hollowNoteHeads: string[];
    /**
     * For a MusicXML notehead, the code that draws it for any value, and the codes that draw it hollow
     * or filled whatever the value, used when the file's `filled` attribute says otherwise.
     */
    static readonly xmlToNoteHeadMap: Record<string, {
        code: string;
        hollow?: string;
        filled?: string;
    }>;
    /**
     * The MusicXML notehead for a note's head code and written value (stem ticks), or null for a
     * normal head.  `filled` is given only when the head is not filled the usual way, which is
     * hollow for half notes and longer.
     */
    static noteHeadToXml(noteHead: string, stemTicks: number): {
        value: string;
        filled?: 'yes' | 'no';
    } | null;
    /**
     * The head code for a note's MusicXML notehead element, '' for a normal head or one Smoosic
     * can't draw.  A slash head is a slash note (noteType '/'), not a head code.
     */
    static noteHeadFromXml(noteElement: Element, stemTicks: number): string;
    /** true if the note's MusicXML notehead is a slash */
    static isSlashNoteHead(noteElement: Element): boolean;
    static closestStemType(ticks: number): string;
    static get beamStates(): Record<string, number>;
    static get ornamentXmlToSmoMap(): Record<string, XmlOrnamentData>;
    /**
     * The document type of a partwise MusicXML 3.1 score, as Finale writes it
     */
    static readonly doctypePublic: string;
    static readonly doctypeSystem: string;
    /**
     * The same score with the XML declaration and the MusicXML document type in front of it.
     * Formatting the document (an XSLT transform) leaves the document type out.
     * @param doc a score-partwise document
     */
    static withDocumentType(doc: Document): XMLDocument;
    static createRootElement(): XMLDocument;
    static getNumberFromElement(parent: Element, path: string, defaults: number): number;
    static getTextFromElement(parent: Element, path: string, defaults: number | string | null): string;
    static getNumberFromAttribute(node: Element, attribute: string, defaults: number): number;
    static getTextFromAttribute(node: Element, attribute: string, defaults: string): string;
    static getChildrenFromPath(parent: Element, pathAr: string[]): Element[];
    static getStemType(noteElement: Element): number;
    static getEnding(barlineNode: Element): XmlEndingData | null;
    static getBarline(barlineNode: Element): number;
    static assignDefaults(node: Element, defObj: any, parameters: XmlSmoMap[]): void;
    static nodeAttributes(node: Element): Record<string, string>;
    static getStaffId(node: Element): number;
    static noteBeamState(noteNode: Element): number;
    static getVoiceId(node: Element): number;
    static smoPitchFromNote(noteNode: Element, defaultPitch: Pitch): Pitch;
    static isGrace(noteNode: Element): boolean;
    static isSystemBreak(measureNode: Element): boolean;
    static durationFromType(noteNode: Element, def: number): number;
    /**
     * The written value of a note in ticks: its type and its dots.  A dotted quarter is 6144, whatever
     * its duration in a tuplet.
     * @param noteNode a note element
     * @param def the value when the note has no type
     */
    static writtenTicksFromType(noteNode: Element, def: number): number;
    static durationFromNode(noteNode: Element, def: number): number;
    static ticksFromDuration(noteNode: Element, divisions: number, def: number): XmlDuration;
    static getTieData(noteNode: Element, selector: SmoSelector, pitchIndex: number): XmlTieType[];
    static getSlurData(noteNode: Element, selector: SmoSelector): XmlSlurType[];
    static getCrescendoData(directionElement: Element): {};
    static getTimeModificationType(noteNode: Element): XmlTimeModificationType | null;
    static getTupletData(noteNode: Element): XmlTupletType[];
    static articulationsAndOrnaments(noteNode: Element): SmoNoteModifierBase[];
    static lyrics(noteNode: Element): XmlLyricData[];
    static getTimeAlteration(noteNode: Element): XmlDurationAlteration | null;
    static createTextElementChild(parentElement: Element, elementName: string, obj: any, field: string): Element;
    static createAttributes(element: Element, obj: any): void;
    static createAttribute(element: Element, name: string, value: any): void;
}
