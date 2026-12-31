import { Pitch } from '../data/common';
import { SmoNote } from '../data/note';
import { SmoMeasure, SmoVoice } from '../data/measure';
import { SmoSystemStaff } from '../data/systemStaff';
import { SmoScore } from '../data/score';
import { SmoTimeSignature } from '../data/measureModifiers';
import { SmoSelector } from '../xform/selections';
import { SmoTuplet } from '../data/tuplet';
import { SmoTempo } from '../data/measureModifiers';
/**
 * @category serialization
 */
export interface SlurXml {
    startSelector: SmoSelector;
    endSelector: SmoSelector;
    number: number;
    /** the stop is written and the start is still to come, later in the measure */
    stopped?: boolean;
}
/**
 * Keep state of the xml document as we are generating it
 * @category serialization
 */
export interface SmoState {
    divisions: number;
    measureNumber: number;
    measureIndex: number;
    transposeOffset: number;
    tickCount: number;
    voiceIndex: number;
    keySignature: string;
    voiceTickIndex: number;
    voice?: SmoVoice;
    partStaves: SmoSystemStaff[];
    staffPartIx: number;
    slurs: SlurXml[];
    ties: SlurXml[];
    tieds: SlurXml[];
    lyricState: Record<number, string>;
    measureTicks: number;
    /** the time the current voice of the measure has taken so far, in divisions */
    measureDuration: number;
    note?: SmoNote;
    beamState: number;
    beamTicks: number;
    timeSignature?: SmoTimeSignature;
    tempo?: SmoTempo;
    currentTupletLevel: number;
}
/**
 * A number as a fraction of two integers
 * @category serialization
 */
export interface XmlFraction {
    num: number;
    den: number;
}
/**
 * How a note is written and how long it lasts.  The duration is exact: a note of a triplet lasts
 * 2/3 of its written value, which is not a whole number of ticks.
 * @category serialization
 */
export interface XmlNoteTiming {
    /** the written value in ticks, with its dots: a dotted quarter is 6144 */
    written: number;
    /** the MusicXML type of the written value: 'quarter' */
    type: string;
    dots: number;
    /** for a tuplet note, the time-modification: actual notes in the time of normal notes */
    actualNotes: number;
    normalNotes: number;
    /** the MusicXML type the normal notes are counted in, when it isn't the note's own type */
    normalType: string | null;
    /** the duration in ticks, as a fraction */
    duration: XmlFraction;
}
/**
 * Convert {@link SmoScore} object into a music XML serialization
 *
 * usage: `xdoc: XmlDocument = SmoToXml.convert(score)`
 * @category serialization
 */
export declare class SmoToXml {
    /** the name in the encoding element of an exported file */
    static readonly software: string;
    static gcd(a: number, b: number): number;
    static lcm(a: number, b: number): number;
    /**
     * A number as a fraction in lowest terms, for tuplet ratios, which are fractions of small numbers
     */
    static toFraction(value: number, tolerance?: number): XmlFraction;
    /**
     * The time a tuplet takes, in its stem value: 2 for a triplet of eighths.  The tuplet's ticks are
     * whole numbers, so one that takes 2/3 of a quarter has 2731.  Allow a couple of ticks, so that
     * is 8 sixteenths in 3, not 2731 in 1024.
     */
    static tupletNormal(tuplet: SmoTuplet): XmlFraction;
    static reduceFraction(fraction: XmlFraction): XmlFraction;
    /**
     * The note value, with dots, nearest to a number of ticks
     */
    static nearestNoteValue(ticks: number): number;
    /**
     * How a note is written and how long it lasts.  A tuplet note's written value is its duration
     * times the tuplet ratio, which also works for imported tuplet notes, whose durations are fractions.
     * A tuplet holds numNotes notes in the time of totalTicks / stemTicks notes of its stem value.
     * @param note
     * @param measure
     * @param voiceIx
     * @param tickIx the index of the note in the voice
     */
    static noteTiming(note: SmoNote, measure: SmoMeasure, voiceIx: number, tickIx: number): XmlNoteTiming;
    /**
     * The divisions of a quarter note for the score: the fewest that make every duration a whole
     * number.  A score of eighth notes needs 2; triplet eighths need 3.
     */
    static computeDivisions(score: SmoScore): number;
    /**
     * A duration in ticks, in divisions
     */
    static durationInDivisions(duration: XmlFraction, divisions: number): number;
    static get beamStates(): Record<string, number>;
    static get defaultState(): SmoState;
    /**
     * see usage
     * @param score
     * @returns
     */
    static convert(score: SmoScore): XMLDocument;
    /**
     * /score-partwise/part/measure
     * @param measureElement
     * @param smoState
     * @returns
     */
    static measure(measureElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/part/measure/barline
     * A barline element at the left or right of the measure, from the first staff of the part.  Its
     * children are in the order the schema gives: bar-style, ending, repeat.
     * @param measureElement
     * @param smoState
     * @param start true for the left barline
     */
    static barline(measureElement: Element, smoState: SmoState, start: boolean): void;
    /**
     * /score-partwise/part/measure/note/tie
     * @param notationsElement
     * @param smoState
     */
    static tied(notationsElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/part/measure/note/tie
     * @param noteElement
     * @param smoState
     */
    static tie(noteElement: Element, smoState: SmoState): void;
    /**
   * /score-partwise/part/measure/note/notations/slur
   * @param notationsElement
   * @param smoState
   */
    static slur(notationsElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/measure/note/time-modification
     * /score-partwise/measure/note/tuplet
     */
    static tupletTime(noteElement: Element, timing: XmlNoteTiming): void;
    /**
     * /score-partwise/measure/note/notations/tuplet
     * The bracket of each tuplet that starts or stops on the note.  A tuplet shows numNotes notes of
     * its stem value in the time of totalTicks / stemTicks of them.
     */
    static tupletNotation(notationsElement: Element, note: SmoNote, measure: SmoMeasure, smoState: SmoState): void;
    /**
     * /score-partwise/measure/note/pitch
     * @param pitch
     * @param noteElement
     */
    static pitch(pitch: Pitch, noteElement: Element): void;
    /**
     * /score-partwise/measure/beam
     * @param noteElement
     * @param smoState
     * @returns
     */
    static beamNote(noteElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/measure/direction/direction-type
     * @param measureElement
     * @param smoState
     * @param beforeNote
     */
    static direction(measureElement: Element, smoState: SmoState, beforeNote: boolean): void;
    /**
     * /score-partwise/measure/note/lyric
     * @param noteElement
     * @param smoState
     */
    static lyric(noteElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/measure/note
     * @param measureElement
     * @param smoState
     */
    /**
     * /score-partwise/measure/note/accidental
     * Only a courtesy accidental is written; a reader works out the others from the key and the
     * alter of the pitch.
     */
    static accidental(pitch: Pitch, noteElement: Element): void;
    /**
     * /score-partwise/measure/note/grace
     * The grace notes of a note come before it, and take no time.
     */
    static graceNotes(measureElement: Element, note: SmoNote, smoState: SmoState): void;
    /**
     * /score-partwise/measure/note
     * One note element for each pitch of the note; the pitches after the first are the chord.
     * @param measureElement
     * @param measure
     * @param note
     * @param smoState
     */
    static note(measureElement: Element, measure: SmoMeasure, note: SmoNote, smoState: SmoState): void;
    /**
     * /score-partwise/measure/attributes/key
     * @param attributesElement
     * @param smoState
     * @returns
     */
    static key(attributesElement: Element, measure: SmoMeasure, smoState: SmoState): void;
    /**
     * /score-partwise/part/measure/attributes/time
     * @param attributesElement
     * @param smoState
     * @returns
     */
    static time(attributesElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/part/measure/attributes/clef
     * @param attributesElement
     * @param smoState
     * @returns
     */
    static clef(attributesElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/part/measure/attributes
     * @param measureElement
     * @param smoState
     */
    static attributes(measureElement: Element, measure: SmoMeasure, smoState: SmoState): void;
    static staves(attributesElement: Element, smoState: SmoState): void;
    /**
     * /score-partwise/part/measure/attributes/transpose
     * @param attributesElement
     * @param smoState
     * @returns
     */
    /**
     * The diatonic steps of a transposition of some semitones, for the commonly used intervals: a Bb
     * instrument sounds a major second (2 semitones, 1 step) below its written pitch, an Eb alto saxophone
     * a major sixth (9 semitones, 5 steps).  The tritone is an augmented fourth.
     */
    static diatonicSteps(semitones: number): number;
    static transpose(attributesElement: Element, smoState: SmoState): void;
}
