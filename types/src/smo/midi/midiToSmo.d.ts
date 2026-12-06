import { Clef, Pitch } from "../data/common";
import { SmoMeasure } from "../data/measure";
import { SmoTempo, SmoTimeSignature } from "../data/measureModifiers";
import { SmoNote } from "../data/note";
import { SmoScore } from "../data/score";
import { SmoTuplet } from "../data/tuplet";
export type MidiEventType = 'text' | 'copyrightNotice' | 'trackName' | 'instrumentName' | 'lyrics' | 'marker' | 'cuePoint' | 'channelPrefix' | 'portPrefix' | 'endOfTrack' | 'setTempo' | 'smpteOffset' | 'timeSignature' | 'keySignature' | 'sequencerSpecific' | 'unknownMeta' | 'noteOff' | 'noteOn' | 'noteAftertouch' | 'controller' | 'programChange' | 'channelAftertouch' | 'pitchBend';
/**
 * These are the midi events as defined by the parser.
 * @category serialization
 */
export interface MidiTrackEvent {
    deltaTime: number;
    meta?: boolean;
    numerator?: number;
    denominator?: number;
    microsecondsPerBeat?: number;
    scale?: number;
    key?: number;
    metronome?: number;
    thirtyseconds?: number;
    type: MidiEventType;
    channel?: number;
    noteNumber?: number;
    velocity?: number;
}
/**
 * @category serialization
 */
export interface RunningMetadata {
    keySignature: string;
    timeSignature: SmoTimeSignature;
    tempo: SmoTempo;
}
/**
 * No longer used: notes are matched as {@link MidiImportedNote}.  Kept for code that imports the type.
 * @category serialization
 */
export interface MidiNoteOn {
    channel: number;
    note: number;
    smoIndex: number;
}
/**
 * @category serialization
 */
export interface MidiTupletInfo {
    numNotes: number;
    stemTicks: number;
    totalTicks: number;
    isLast: boolean;
}
/**
 * @category serialization
 */
export interface EventSmoData {
    pitches: Pitch[];
    durationTicks: number;
    tupletInfo: MidiTupletInfo | null;
    isRest: boolean;
    isTied: boolean;
    timeSignature: SmoTimeSignature;
    tempo: SmoTempo;
    keySignature: string;
    measure: number;
    tick: number;
}
/**
 * One played note, from its note-on to the release matched with it.  Times are in Smoosic ticks.
 * @category serialization
 */
export interface MidiImportedNote {
    start: number;
    end: number;
    noteNumber: number;
    channel: number;
}
/**
 * Notes that start and end together, within {@link MidiToSmo.tolerance}.  A chord goes in one voice.
 * @category serialization
 */
export interface MidiImportedChord {
    start: number;
    end: number;
    /** MIDI note numbers */
    notes: number[];
    /** the highest note */
    top: number;
}
/**
 * A tie found when a note is split at a bar line: the measure the tie ends in, and the voice
 * @category serialization
 */
export interface MidiTieEnd {
    measure: number;
    voice: number;
}
/**
 * @returns the value of the latest change at or before the tick
 */
export declare function getValueForTick<T>(arg: Record<number, T>, tick: number): T;
/**
 * Converts a JSON midi file to a {@link SmoScore}
 * @category serialization
 */
export declare class MidiToSmo {
    SmoTimeSignatureMap: Record<number, SmoTimeSignature>;
    tempoMap: Record<number, SmoTempo>;
    keySignatureMap: Record<number, string>;
    /** for each staff, the tied notes found when splitting at bar lines: the measure the tie ends in, and the voice */
    tieMap: Record<number, MidiTieEnd[]>;
    timeDivision: number;
    trackIndex: number;
    maxMeasure: number;
    quantizeTicks: number;
    /**
     * The times of the current track's note events that weren't part of a note, in order.  Smoosic writes a
     * rest as a note-on with velocity 0 and a release.  Rests are split at these times, and the track
     * runs at least to the last one.
     */
    silentTimes: number[];
    midi: any;
    static get quantizeTicksDefault(): number;
    /**
     * The most voices a staff gets.  A part that would need another voice is left out.
     */
    static get maxVoices(): number;
    /**
     * Overlaps shorter than this count as legato, and notes that start and end within this of each other
     * are a chord: half the quantize value, in Smoosic ticks
     */
    get tolerance(): number;
    /**
     * Since midi has very little metadata, we don't know the original clef.
     * so just use the one (treble or bass) that uses the fewest ledger lines, in all voices
     * @internal
     * @param notes notes in measure
     * @returns
     */
    static guessClefForNotes(measure: SmoMeasure): Clef;
    /**
     * Create an object to convert MIDI to a {@link SmoScore}
     * @param midi the output of midi parser
     * @param quantizeDuration ticks to quantize (1024 == 16th note)
     */
    constructor(midi: any, quantizeDuration: number);
    /**
     * @internal
     * @param ticks
     * @returns
     */
    getTempo(ticks: number): SmoTempo;
    /**
     * @internal
     * @param ticks
     * @returns
     */
    getSmoTimeSignature(ticks: number): SmoTimeSignature;
    /**
     * @internal
     * @param ticks
     * @returns
     */
    getKeySignature(ticks: number): string;
    /**
     * Get metadata from the map for this point in the score
     * @param ticks current point in track
     * @returns
     */
    getMetadata(ticks: number): {
        tempo: SmoTempo;
        timeSignature: SmoTimeSignature;
        keySignature: string;
    };
    /**
     * We process 3 types of metadata at present:  time signature, tempo and keysignature.
     * @param trackEvent
     * @param ticks
     */
    handleMetadata(trackEvent: MidiTrackEvent, ticks: number): void;
    /**
     * Convert from Midi PPQ to Smoosic (and vex) ticks
     * @internal
     */
    getSmoTicks(midiTicks: number): number;
    /**
     * @internal
     */
    createNewEvent(metadata: RunningMetadata): EventSmoData;
    /**
     * @internal
     */
    static copyEvent(o: EventSmoData): EventSmoData;
    /**
     * @internal
     */
    addToTieMap(measureIndex: number, voice: number): void;
    /**
     * Step 3 in the 3-step process.  Quantize the note durations of one voice and convert the midi
     * events into SmoNotes.  Each measure returned holds the voice's notes as its only voice.
     * @param events
     * @param voice the voice the events are for, for its triplets and ties
     * @returns
     */
    createNotesFromEvents(events: EventSmoData[], voice?: number): SmoMeasure[];
    /**
     * Rests that add up to the ticks: the longest standard rest that fits, then the next, and so on
     * @internal
     */
    /**
     * Note lengths, longest first: whole note to 128th, plain and dotted
     */
    static get standardLengths(): number[];
    static restsFor(ticks: number): SmoNote[];
    /**
     * Put the voices of a staff together.  Each voice's measures come from {@link createNotesFromEvents}.
     * A voice is in a measure if it has a note there, or if a higher-numbered voice does; voice 1 always is.
     * A voice that has to be in a measure it doesn't reach gets a rest for each beat, and every voice is
     * filled with rests to the end of the measure.
     * @internal
     */
    assembleMeasures(voiceMeasures: SmoMeasure[][]): SmoMeasure[];
    adjustTupletNotes(notes: SmoNote[], tuplet: SmoTuplet): void;
    /**
     * @param ticks
     * @returns the length in ticks of a triplet, if this looks like a triplet.  Otherwise 0
     */
    tripletType(ticks: number): number;
    /**
     * step 2 in the 3 step process.  Divide the music up into measures based on
     * tick duration.  If there are events overlapping measures, create extra events in the
     * new measure (hence the expand) and shorten the original event.  Each measure is as long as the
     * time signature in effect where it starts, or that changes just after it (MIDI files written with rounded
     * times can put the change a little late).  The parts of an event after the first are tied to it.
     * @param events
     * @returns
     */
    expandMidiEvents(events: EventSmoData[]): EventSmoData[];
    /**
     * Step 1a: the notes of a track.  Each note-on is matched with the next release of the same pitch on
     * the same channel, earliest note first.  A note-on with velocity 0 is a release.  A note that is
     * never released ends at the end of the track.  The metadata events fill the maps as they come.
     * Also sets {@link silentTimes}.
     * @param trackEvents
     * @returns the notes, in the order they start
     */
    collectNotes(trackEvents: MidiTrackEvent[]): MidiImportedNote[];
    /**
     * Step 1b: notes that start and end together, within the tolerance, are a chord.
     * @param notes
     * @returns the chords in the order they start, the highest first when they start together
     */
    groupChords(notes: MidiImportedNote[]): MidiImportedChord[];
    /**
     * Step 1c: give each chord a voice, in the order the chords start (the highest first when they start
     * together).  A voice is free when its last chord has ended, within the tolerance.  A chord continues a
     * free voice whose last chord ended where this one starts, the closest in pitch if there are several;
     * otherwise it takes the lowest free voice, or a new one.  A chord that would need more than
     * {@link maxVoices} voices is left out.  When a chord starts just before the previous chord in its voice
     * ends (legato), the previous chord ends where it starts.
     * @param chords
     * @returns the chords of each voice
     */
    assignVoices(chords: MidiImportedChord[]): MidiImportedChord[][];
    /**
     * Step 1d: the events of one voice, a rest for each gap and an event for each chord, each with the
     * metadata where it starts.  The voice runs to the end of the track.  Rests are split at {@link silentTimes}.
     * @param chords the chords of the voice
     * @param end the end of the track
     * @returns
     */
    voiceEvents(chords: MidiImportedChord[], end: number): EventSmoData[];
    getTrackData(midi: any): any;
    /**
     * Convert the midi to a score as best we can.  Each track (each channel, in a format 0 file) is a staff.
     * The conversion is made via a 3-step process.
     * 1. match the notes, group them into chords and give each chord one of up to 4 voices; then make a
     *    note or rest event with a duration for each chord and gap in each voice
     * 2. split each voice's events at the bar lines.
     * 3. Create the {@link SmoNote} objects from the events, and put the voices together in the measures.
     * @returns
     */
    convert(): SmoScore;
}
