// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
/**
 * Convert midi to Smo object model.  Midi parsing code from:
 * @module /smo/midi/midiToSmo
 */
import { SmoToMidi } from "./smoToMidi";
import { Clef, Pitch } from "../data/common";
import { SmoMeasure } from "../data/measure";
import { SmoTempo, SmoTimeSignature } from "../data/measureModifiers";
import { SmoMusic } from "../data/music";
import { SmoNote } from "../data/note";
import { SmoScore } from "../data/score";
import { SmoLayoutManager } from "../data/scoreModifiers";
import { SmoTie } from "../data/staffModifiers";
import { SmoSystemStaff } from "../data/systemStaff";
import {SmoTuplet, SmoTupletTree} from "../data/tuplet";
import { SmoOperation } from "../xform/operations";

export type MidiEventType = 'text' | 'copyrightNotice' | 'trackName' | 'instrumentName' | 'lyrics' | 'marker' |
  'cuePoint' | 'channelPrefix' | 'portPrefix' | 'endOfTrack' | 'setTempo' | 'smpteOffset' | 'timeSignature' | 'keySignature' |
  'sequencerSpecific' | 'unknownMeta' |
  'noteOff' | 'noteOn' | 'noteAftertouch' | 'controller' | 'programChange' | 'channelAftertouch' | 'pitchBend';

/**
 * These are the midi events as defined by the parser.
 * @category serialization
 */
export interface MidiTrackEvent {
  deltaTime: number,
  meta?: boolean,
  numerator?: number,
  denominator?: number,
  microsecondsPerBeat?: number,
  scale?: number,
  key?: number,
  metronome?: number,
  thirtyseconds?: number,
  type: MidiEventType,
  channel?: number,
  noteNumber?: number,
  velocity?: number
}
/**
 * @category serialization
 */
export interface RunningMetadata {
  keySignature: string,
  timeSignature: SmoTimeSignature,
  tempo: SmoTempo
}
/**
 * No longer used: notes are matched as {@link MidiImportedNote}.  Kept for code that imports the type.
 * @category serialization
 */
export interface MidiNoteOn {
  channel: number,
  note: number,
  smoIndex: number
}
/**
 * @category serialization
 */
export interface MidiTupletInfo {
  numNotes: number,
  stemTicks: number,
  totalTicks: number,
  isLast: boolean
}
/**
 * @category serialization
 */
export interface EventSmoData {
  pitches: Pitch[],
  durationTicks: number,
  tupletInfo: MidiTupletInfo | null,
  isRest: boolean,
  isTied: boolean,
  timeSignature: SmoTimeSignature,
  tempo: SmoTempo,
  keySignature: string,
  measure: number,
  tick: number
}
/**
 * One played note, from its note-on to the release matched with it.  Times are in Smoosic ticks.
 * @category serialization
 */
export interface MidiImportedNote {
  start: number,
  end: number,
  noteNumber: number,
  channel: number
}
/**
 * Notes that start and end together, within {@link MidiToSmo.tolerance}.  A chord goes in one voice.
 * @category serialization
 */
export interface MidiImportedChord {
  start: number,
  end: number,
  /** MIDI note numbers */
  notes: number[],
  /** the highest note */
  top: number
}
/**
 * A tie found when a note is split at a bar line: the measure the tie ends in, and the voice
 * @category serialization
 */
export interface MidiTieEnd {
  measure: number,
  voice: number
}

/**
 * @returns the value of the latest change at or before the tick
 */
export function getValueForTick<T>(arg: Record<number, T>, tick: number) {
  const keys = Object.keys(arg);
  let maxKey = 0;
  let rv = arg[0];
  keys.forEach((key) => {
    const keyInt = parseInt(key, 10);
    if (keyInt <= tick && keyInt > maxKey && arg[keyInt]) {
      rv = arg[keyInt];
      maxKey = keyInt;
    }
  });
  return rv;
}
/**
 * Converts a JSON midi file to a {@link SmoScore}
 * @category serialization
 */
export class MidiToSmo {
  SmoTimeSignatureMap: Record<number, SmoTimeSignature> = {};
  tempoMap: Record<number, SmoTempo> = {};
  keySignatureMap: Record<number, string> = {};
  /** for each staff, the tied notes found when splitting at bar lines: the measure the tie ends in, and the voice */
  tieMap: Record<number, MidiTieEnd[]> = {};
  timeDivision: number = 480;
  trackIndex: number = 0;
  maxMeasure: number = 0;
  quantizeTicks: number = MidiToSmo.quantizeTicksDefault;
  /**
   * The times of the current track's note events that weren't part of a note, in order.  Smoosic writes a
   * rest as a note-on with velocity 0 and a release.  Rests are split at these times, and the track
   * runs at least to the last one.
   */
  silentTimes: number[] = [];

  midi: any; // MIDI JSON from MIDI parser
  static get quantizeTicksDefault() {
    return 1024;
  }
  /**
   * The most voices a staff gets.  A part that would need another voice is left out.
   */
  static get maxVoices() {
    return 4;
  }
  /**
   * Overlaps shorter than this count as legato, and notes that start and end within this of each other
   * are a chord: half the quantize value, in Smoosic ticks
   */
  get tolerance() {
    return this.quantizeTicks / 2;
  }
  /**
   * Since midi has very little metadata, we don't know the original clef.
   * so just use the one (treble or bass) that uses the fewest ledger lines, in all voices
   * @internal
   * @param notes notes in measure
   * @returns
   */
  static guessClefForNotes(measure: SmoMeasure): Clef {
    let trebleMax = 0;
    let bassMax = 0;
    measure.voices.forEach((voice) => {
      voice.notes.forEach((note) => {
        if (note.noteType === 'r') {
          return;
        }
        note.pitches.forEach((pitch) => {
          const tl = Math.abs(SmoMusic.pitchToStaffLine('treble', pitch));
          const bl = Math.abs(SmoMusic.pitchToStaffLine('bass', pitch));
          trebleMax = Math.max(trebleMax, tl);
          bassMax = Math.max(bassMax, bl);
        });
      });
    });
    const clef: Clef = trebleMax <= bassMax ? 'treble' : 'bass';
    measure.clef = clef;
    // For rests, make sure the rest is centered in the clef
    measure.voices.forEach((voice) => {
      voice.notes.forEach((note) => {
        if (note.noteType === 'r') {
          note.pitches = [SmoMeasure.defaultPitchForClef[clef]];
        }
        note.clef = clef;
      });
    });
    return clef;
  }
  /**
   * Create an object to convert MIDI to a {@link SmoScore}
   * @param midi the output of midi parser
   * @param quantizeDuration ticks to quantize (1024 == 16th note)
   */
  constructor(midi: any, quantizeDuration: number) {
    this.midi = midi;
    // console.log(JSON.stringify(midi, null, ''));
    this.SmoTimeSignatureMap[0] = new SmoTimeSignature(SmoTimeSignature.defaults);
    this.tempoMap[0] = new SmoTempo(SmoTempo.defaults);
    this.keySignatureMap[0] = 'c';
    this.timeDivision = midi.header.ticksPerBeat;
    this.quantizeTicks = quantizeDuration;
  }
  /**
   * @internal
   * @param ticks 
   * @returns 
   */
  getTempo(ticks: number) {
    if (this.tempoMap[ticks]) {
      return this.tempoMap[ticks];
    }
    return getValueForTick(this.tempoMap, ticks);
  }
  /**
   * @internal
   * @param ticks 
   * @returns 
   */
  getSmoTimeSignature(ticks: number): SmoTimeSignature {
    if (this.SmoTimeSignatureMap[ticks]) {
      return this.SmoTimeSignatureMap[ticks];
    }
    return getValueForTick(this.SmoTimeSignatureMap, ticks);
  }
  /**
   * @internal
   * @param ticks 
   * @returns 
   */
  getKeySignature(ticks: number) {
    if (this.keySignatureMap[ticks]) {
      return this.keySignatureMap[ticks];
    }
    return getValueForTick(this.keySignatureMap, ticks);
  }
  /**
   * Get metadata from the map for this point in the score
   * @param ticks current point in track
   * @returns 
   */
  getMetadata(ticks: number) {
    return { tempo: this.getTempo(ticks), 
      timeSignature: this.getSmoTimeSignature(ticks), keySignature: this.getKeySignature(ticks).toLowerCase() };
  }
  /**
   * We process 3 types of metadata at present:  time signature, tempo and keysignature.
   * @param trackEvent 
   * @param ticks 
   */
  handleMetadata(trackEvent: MidiTrackEvent, ticks: number) {
    if (trackEvent.meta) {
      const mtype = trackEvent.type;
      if (mtype === 'timeSignature') {
        /**
         * whenever we get a time signature event, recompute ticks per measure
         */
        const numerator = trackEvent.numerator!;
        const denominator = trackEvent.denominator!;
        const tsDef = SmoTimeSignature.defaults;
        tsDef.times = [{actualBeats: numerator, beatDuration:denominator}];
        const ts = new SmoTimeSignature(tsDef);
        this.SmoTimeSignatureMap[ticks] = ts;
      } else if (mtype === 'setTempo') {
        const bpm = 60 / (trackEvent.microsecondsPerBeat! / 1000000);
        const tempoDef = SmoTempo.defaults;
        tempoDef.bpm = bpm;
        this.tempoMap[ticks] = new SmoTempo(tempoDef);
      } else if (mtype === 'keySignature') {
        const mdata = trackEvent.key!;
        if (mdata === 0) {
          this.keySignatureMap[ticks] = 'c';
        } else {
          // there seem to be different ways to encode this...
          let signed = mdata / 256;
          if (signed > 7) {
            signed = -1 * (256 - signed);
          }
          if (Math.abs(mdata) < 256) {
            signed = mdata;
          }
          this.keySignatureMap[ticks] = SmoMusic.midiKeyToVexKey(signed);
        }
      }
    }
  }
  /**
   * Convert from Midi PPQ to Smoosic (and vex) ticks
   * @internal
   */
  getSmoTicks(midiTicks: number) {
    return 4096 * midiTicks / this.timeDivision;
  }
  /**
   * @internal
   */
  createNewEvent(metadata: RunningMetadata): EventSmoData {
    return {
      pitches: [], durationTicks: 0, tupletInfo: null, isRest: false, timeSignature: new SmoTimeSignature(metadata.timeSignature),
      tempo: new SmoTempo(metadata.tempo), keySignature: metadata.keySignature, measure: 0, tick: 0, isTied: false
    };
  }
  /**
   * @internal
   */
  static copyEvent(o: EventSmoData): EventSmoData {
    const pitches = JSON.parse(JSON.stringify(o.pitches));
    const timeSignature = new SmoTimeSignature(o.timeSignature);
    const tempo = new SmoTempo(o.tempo);
    return ({
      pitches, durationTicks: o.durationTicks, tupletInfo: o.tupletInfo, isRest: o.isRest, timeSignature, tempo, keySignature: o.keySignature,
      measure: o.measure, tick: o.tick, isTied: o.isTied
    });
  }
  /**
   * @internal
   */
  addToTieMap(measureIndex: number, voice: number) {
    const staffIx = this.trackIndex;
    if (typeof (this.tieMap[staffIx]) === 'undefined') {
      this.tieMap[staffIx] = [];
    }
    this.tieMap[staffIx].push({ measure: measureIndex, voice });
  }
  /**
   * Step 3 in the 3-step process.  Quantize the note durations of one voice and convert the midi
   * events into SmoNotes.  Each measure returned holds the voice's notes as its only voice.
   * @param events
   * @param voice the voice the events are for, for its triplets and ties
   * @returns
   */
  createNotesFromEvents(events: EventSmoData[], voice: number = 0): SmoMeasure[] {
    let measureIndex = 0;
    const measures: SmoMeasure[] = [];
    let measure: SmoMeasure | null = null;
    let deficit = 0;
    // If the midi event is smaller than the smallest note..
    const smallest = 1 * (this.quantizeTicks / 4);
    events.forEach((ev) => {
      if (measure === null || ev.measure > measureIndex) {
        const measureDefs = SmoMeasure.defaults;
        measureDefs.keySignature = ev.keySignature;
        measureDefs.timeSignature = new SmoTimeSignature(ev.timeSignature);
        measureDefs.tempo = new SmoTempo(ev.tempo);
        measure = new SmoMeasure(measureDefs);
        measure.voices.push({ notes: [] });
        measureIndex = ev.measure;
        measures.push(measure);
      }
      if (Math.abs(ev.durationTicks - deficit) < smallest && !(ev.tupletInfo !== null)) {
        deficit = deficit - ev.durationTicks;
      } else {
        const best = SmoMusic.midiTickSearch(ev.durationTicks - deficit, this.quantizeTicks);
        deficit += best.result - ev.durationTicks;
        ev.durationTicks = best.result;
        const defs = SmoNote.defaults;
        defs.ticks.numerator = ev.durationTicks;
        defs.pitches = JSON.parse(JSON.stringify(ev.pitches));
        defs.noteType = ev.isRest ? 'r' : 'n';
        const note = new SmoNote(defs);
        SmoNote.sortPitches(note);
        measure.voices[0].notes.push(note);
        if (ev.tupletInfo !== null && ev.tupletInfo.isLast === true) {
          const voiceLen = measure.voices[0].notes.length;
          const tupletNotes = [note, measure.voices[0].notes[voiceLen - 2], measure.voices[0].notes[voiceLen - 3]];
          const defs = SmoTuplet.defaults;
          defs.stemTicks = ev.tupletInfo.stemTicks;
          defs.numNotes = ev.tupletInfo.numNotes;
          defs.totalTicks = ev.tupletInfo.totalTicks;
          defs.startIndex = voiceLen - 3;
          defs.endIndex = voiceLen - 1;
          defs.voice = voice;
          const tuplet = new SmoTuplet(defs);
          this.adjustTupletNotes(tupletNotes, tuplet);
          const tupletTree: SmoTupletTree = new SmoTupletTree({tuplet: tuplet});
          measure.tupletTrees.push(tupletTree);
        }
        if (ev.isTied) {
          this.addToTieMap(measureIndex, voice);
        }
      }
    });
    return measures;
  }
  /**
   * Rests that add up to the ticks: the longest standard rest that fits, then the next, and so on
   * @internal
   */
  /**
   * Note lengths, longest first: whole note to 128th, plain and dotted
   */
  static get standardLengths(): number[] {
    return [16384, 12288, 8192, 6144, 4096, 3072, 2048, 1536, 1024, 768, 512, 256, 128];
  }
  static restsFor(ticks: number): SmoNote[] {
    const rv: SmoNote[] = [];
    let left = Math.round(ticks);
    MidiToSmo.standardLengths.forEach((length) => {
      while (left >= length) {
        const defs = SmoNote.defaults;
        defs.ticks.numerator = length;
        defs.noteType = 'r';
        rv.push(new SmoNote(defs));
        left -= length;
      }
    });
    return rv;
  }
  /**
   * Put the voices of a staff together.  Each voice's measures come from {@link createNotesFromEvents}.
   * A voice is in a measure if it has a note there, or if a higher-numbered voice does; voice 1 always is.
   * A voice that has to be in a measure it doesn't reach gets a rest for each beat, and every voice is
   * filled with rests to the end of the measure.
   * @internal
   */
  assembleMeasures(voiceMeasures: SmoMeasure[][]): SmoMeasure[] {
    const rv: SmoMeasure[] = [];
    const count = Math.max(...voiceMeasures.map((vm) => vm.length));
    for (let m = 0; m < count; ++m) {
      const present = voiceMeasures.map((vm) => vm[m]);
      const base = present.find((mm) => mm) as SmoMeasure;
      let last = 0;
      present.forEach((mm, vi) => {
        if (mm && mm.voices[0].notes.some((note) => note.noteType !== 'r')) {
          last = vi;
        }
      });
      const measureDefs = SmoMeasure.defaults;
      measureDefs.keySignature = base.keySignature;
      measureDefs.timeSignature = new SmoTimeSignature(base.timeSignature);
      measureDefs.tempo = new SmoTempo(base.tempo);
      const measure = new SmoMeasure(measureDefs);
      const measureTicks = SmoMusic.timeSignatureToTicks(base.timeSignature.actualBeats, base.timeSignature.beatDuration);
      for (let vi = 0; vi <= last; ++vi) {
        const source = present[vi];
        if (!source) {
          measure.voices.push({ notes: SmoMeasure.timeSignatureNotes(base.timeSignature, 'treble') });
          continue;
        }
        const notes = source.voices[0].notes;
        const sum = notes.reduce((total, note) => total + note.tickCount, 0);
        const tiedOn = (this.tieMap[this.trackIndex] ?? []).some((tie) => tie.measure === m + 1 && tie.voice === vi);
        const lastNote = notes[notes.length - 1];
        if (sum < measureTicks && tiedOn && lastNote && lastNote.noteType === 'n' && !lastNote.isTuplet) {
          // the note tied into the next measure was quantized a little short: it lasts to the bar line, if
          // that is a note length; otherwise the measure is left short, so the tie isn't lost
          const length = lastNote.tickCount + measureTicks - sum;
          if (measureTicks - sum <= this.quantizeTicks && MidiToSmo.standardLengths.indexOf(length) >= 0) {
            lastNote.ticks = { numerator: length, denominator: 1, remainder: 0 };
            lastNote.stemTicks = length;
          }
        } else if (sum < measureTicks) {
          notes.push(...MidiToSmo.restsFor(measureTicks - sum));
        }
        measure.voices.push({ notes });
        measure.tupletTrees.push(...source.tupletTrees);
      }
      measure.clef = MidiToSmo.guessClefForNotes(measure);
      rv.push(measure);
    }
    return rv;
  }

  adjustTupletNotes(notes: SmoNote[], tuplet: SmoTuplet) {
    const numerator = tuplet.totalTicks / tuplet.numNotes;
    for (let i = 0; i < notes.length; ++i) {
      const note = notes[i];
      note.ticks = { numerator: Math.floor(numerator), denominator: 1, remainder: 0 }
      note.stemTicks = tuplet.stemTicks;
      note.tupletId = tuplet.attrs.id;
    }
    if (numerator % 1) {
      notes[0].ticks.numerator += 1;
    }
  }
  /**
   * @param ticks 
   * @returns the length in ticks of a triplet, if this looks like a triplet.  Otherwise 0
   */
  tripletType(ticks: number): number {
    const tripletBeat = Math.round(4096 / 3);
    const tripletHalf = Math.round((4096 * 2) / 3);
    const tripletEighth = Math.round((4096 / 2) / 3);
    const beatTrip = tripletBeat / ticks;
    const eigthTrip = tripletEighth / ticks;
    const halfTrip = tripletHalf / ticks;
    if (Math.abs(1 - beatTrip) < 0.05) {
      return 4096;
    }
    if (Math.abs(1 - eigthTrip) < 0.05) {
      return 2048;
    }
    if (Math.abs(1 - halfTrip) < 0.05) {
      return 4096 * 2;
    }
    return 0;
  }
  /**
   * step 2 in the 3 step process.  Divide the music up into measures based on
   * tick duration.  If there are events overlapping measures, create extra events in the
   * new measure (hence the expand) and shorten the original event.  Each measure is as long as the
   * time signature in effect where it starts, or that changes just after it (MIDI files written with rounded
   * times can put the change a little late).  The parts of an event after the first are tied to it.
   * @param events
   * @returns
   */
  expandMidiEvents(events: EventSmoData[]): EventSmoData[] {
    const rv: EventSmoData[] = [];
    if (events.length === 0) {
      return rv;
    }
    // durations are fractional (e.g. triplets), so ignore what is left over from rounding
    const epsilon = 0.5;
    const ticksFor = (ts: SmoTimeSignature) => SmoMusic.timeSignatureToTicks(ts.actualBeats, ts.beatDuration);
    let time = 0; // where the event starts, from the start of the track
    let measureStart = 0;
    // the time signature where a measure starts: a change up to half the quantize value later counts
    const timeSignatureAt = (time: number) => this.getSmoTimeSignature(time + this.quantizeTicks / 2);
    let measureTs = timeSignatureAt(0);
    let measureTicks = ticksFor(measureTs);
    let measure = 0;
    let tick = 0;
    let tripletCount = 0;
    let tripletValue = 0;
    const nextMeasure = () => {
      measureStart += measureTicks;
      measure += 1;
      tick = 0;
      tripletCount = 0;
      tripletValue = 0;
      measureTs = timeSignatureAt(measureStart);
      measureTicks = ticksFor(measureTs);
      this.maxMeasure = Math.max(this.maxMeasure, measure);
    };
    for (let i = 0; i < events.length; ++i) {
      const ev = events[i];
      // If it's too small, continue.  Don't record the event but do count the ticks
      if (ev.durationTicks < 128) {
        time += ev.durationTicks;
        continue;
      }
      let start = time;
      let remaining = ev.durationTicks;
      time += ev.durationTicks;
      while (remaining > epsilon) {
        while (start - measureStart >= measureTicks - epsilon) {
          nextMeasure();
        }
        const part = Math.min(remaining, measureStart + measureTicks - start);
        const nevent = MidiToSmo.copyEvent(ev);
        if (start > time - ev.durationTicks + epsilon) {
          // the part of a note in a later measure: tied to the part before, with the settings of its measure
          const metadata = this.getMetadata(start);
          nevent.tempo = new SmoTempo(metadata.tempo);
          nevent.keySignature = metadata.keySignature;
          nevent.isTied = true;
        }
        nevent.timeSignature = new SmoTimeSignature(measureTs);
        nevent.durationTicks = part;
        nevent.measure = measure;
        nevent.tick = tick;
        tick += 1;
        const whole = part === ev.durationTicks;
        // Try to infer the presence of triplets.  If it looks like a triplet, mark it and we will
        // create the tuplet when we create the measure.
        const possibleTriplet = whole ? this.tripletType(nevent.durationTicks) : 0;
        if (possibleTriplet > 0 && (tripletValue === 0 || possibleTriplet === tripletValue)) {
          tripletCount += 1;
          tripletValue = possibleTriplet;
          if (tripletCount === 3) {
            const tupletInfo = (isLast: boolean): MidiTupletInfo => ({
              numNotes: 3,
              stemTicks: possibleTriplet / 2,
              totalTicks: possibleTriplet,
              isLast
            });
            nevent.tupletInfo = tupletInfo(true);
            rv[rv.length - 1].tupletInfo = tupletInfo(false);
            rv[rv.length - 2].tupletInfo = tupletInfo(false);
            tripletCount = 0;
            tripletValue = 0;
          }
        } else {
          tripletCount = 0;
          tripletValue = 0;
        }
        rv.push(nevent);
        start += part;
        remaining -= part;
      }
    }
    return rv;
  }
  /**
   * Step 1a: the notes of a track.  Each note-on is matched with the next release of the same pitch on
   * the same channel, earliest note first.  A note-on with velocity 0 is a release.  A note that is
   * never released ends at the end of the track.  The metadata events fill the maps as they come.
   * Also sets {@link silentTimes}.
   * @param trackEvents
   * @returns the notes, in the order they start
   */
  collectNotes(trackEvents: MidiTrackEvent[]): MidiImportedNote[] {
    const notes: MidiImportedNote[] = [];
    const sounding: Record<string, MidiImportedNote[]> = {};
    let midiTicks = 0;
    this.silentTimes = [];
    for (let i = 0; i < trackEvents.length; ++i) {
      const ev = trackEvents[i];
      if (!ev || typeof (ev.type) === 'undefined') {
        break;
      }
      midiTicks += ev.deltaTime;
      const ticks = this.getSmoTicks(midiTicks);
      if (ev.type === 'endOfTrack') {
        break;
      }
      if (ev.type === 'noteOn' || ev.type === 'noteOff') {
        if (typeof (ev.noteNumber) !== 'number' || typeof (ev.channel) !== 'number') {
          continue;
        }
        const key = `${ev.channel}-${ev.noteNumber}`;
        if (!sounding[key]) {
          sounding[key] = [];
        }
        if (ev.type === 'noteOn' && ev.velocity) {
          const note: MidiImportedNote = { start: ticks, end: ticks, noteNumber: ev.noteNumber, channel: ev.channel };
          sounding[key].push(note);
          notes.push(note);
        } else {
          const note = sounding[key].shift();
          if (note) {
            note.end = ticks;
          } else {
            // Smoosic writes a rest as a note-on with velocity 0 and a release
            this.silentTimes.push(ticks);
          }
        }
      } else if (ev.meta) {
        this.handleMetadata(ev, ticks);
      }
    }
    const trackEnd = this.getSmoTicks(midiTicks);
    Object.keys(sounding).forEach((key) => sounding[key].forEach((note) => {
      note.end = trackEnd;
    }));
    return notes.filter((note) => note.end > note.start);
  }
  /**
   * Step 1b: notes that start and end together, within the tolerance, are a chord.
   * @param notes
   * @returns the chords in the order they start, the highest first when they start together
   */
  groupChords(notes: MidiImportedNote[]): MidiImportedChord[] {
    const tolerance = this.tolerance;
    const sorted = notes.slice().sort((a, b) => a.start - b.start || b.noteNumber - a.noteNumber);
    const chords: MidiImportedChord[] = [];
    sorted.forEach((note) => {
      let chord: MidiImportedChord | null = null;
      for (let i = chords.length - 1; i >= 0 && note.start - chords[i].start < tolerance; --i) {
        if (Math.abs(chords[i].end - note.end) < tolerance) {
          chord = chords[i];
          break;
        }
      }
      if (chord === null) {
        chords.push({ start: note.start, end: note.end, notes: [note.noteNumber], top: note.noteNumber });
      } else if (chord.notes.indexOf(note.noteNumber) < 0) {
        chord.notes.push(note.noteNumber);
        chord.top = Math.max(chord.top, note.noteNumber);
      }
    });
    return chords.sort((a, b) => a.start - b.start || b.top - a.top);
  }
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
  assignVoices(chords: MidiImportedChord[]): MidiImportedChord[][] {
    const tolerance = this.tolerance;
    const voices: MidiImportedChord[][] = [];
    const lastOf = (vi: number) => voices[vi][voices[vi].length - 1];
    chords.forEach((chord) => {
      const free: number[] = [];
      voices.forEach((_voice, vi) => {
        if (lastOf(vi).end - chord.start < tolerance) {
          free.push(vi);
        }
      });
      const continuing = free.filter((vi) => Math.abs(lastOf(vi).end - chord.start) < tolerance);
      let voiceIx = -1;
      if (continuing.length > 0) {
        let distance = Infinity;
        continuing.forEach((vi) => {
          const d = Math.abs(lastOf(vi).top - chord.top);
          if (d < distance) {
            distance = d;
            voiceIx = vi;
          }
        });
      } else if (free.length > 0) {
        voiceIx = free[0];
      } else if (voices.length < MidiToSmo.maxVoices) {
        voices.push([]);
        voiceIx = voices.length - 1;
      } else {
        return;
      }
      const voice = voices[voiceIx];
      if (voice.length > 0 && voice[voice.length - 1].end > chord.start) {
        voice[voice.length - 1].end = chord.start;
      }
      voice.push(chord);
    });
    return voices;
  }
  /**
   * Step 1d: the events of one voice, a rest for each gap and an event for each chord, each with the
   * metadata where it starts.  The voice runs to the end of the track.  Rests are split at {@link silentTimes}.
   * @param chords the chords of the voice
   * @param end the end of the track
   * @returns
   */
  voiceEvents(chords: MidiImportedChord[], end: number): EventSmoData[] {
    const rv: EventSmoData[] = [];
    let time = 0;
    // A rest, split at the silent note events in it, as Smoosic writes one rest event for each rest
    const rest = (from: number, to: number) => {
      const times = this.silentTimes.filter((tt) => tt > from && tt < to);
      [from, ...times].forEach((start, ix) => {
        const ev = this.createNewEvent(this.getMetadata(start));
        ev.durationTicks = (ix < times.length ? times[ix] : to) - start;
        ev.isRest = true;
        rv.push(ev);
      });
    };
    chords.forEach((chord) => {
      if (chord.start > time) {
        rest(time, chord.start);
      }
      const metadata = this.getMetadata(chord.start);
      const ev = this.createNewEvent(metadata);
      ev.durationTicks = chord.end - chord.start;
      ev.pitches = chord.notes.slice().sort((a, b) => a - b).map((note) => SmoMusic.getEnharmonicInKey(SmoMusic.smoIntToPitch(note - 12), metadata.keySignature));
      rv.push(ev);
      time = chord.end;
    });
    if (end > time) {
      rest(time, end);
    }
    return rv;
  }
  getTrackData(midi: any) {
    if (midi.header.format !== 0) {
      return midi.tracks;
    }
    // Format 0: one track for every channel.  Split it into a track per channel, with each event's
    // delta time counted from the previous event of its own channel.
    const trackData: any[] = [];
    const trackHash: Record<number | string, MidiTrackEvent[]> = {};
    const lastTime: Record<number | string, number> = {};
    const trackEvents: MidiTrackEvent[] = midi.tracks[0];
    let time = 0;
    trackEvents.forEach((ev) => {
      time += ev.deltaTime;
      const channel = ev.channel ?? 0;
      if (!trackHash[channel]) {
        trackHash[channel] = [];
        lastTime[channel] = 0;
      }
      trackHash[channel].push({ ...ev, deltaTime: time - lastTime[channel] });
      lastTime[channel] = time;
    });
    const trackKeys = Object.keys(trackHash);
    trackKeys.forEach((trackKey) => {
      trackData.push(trackHash[trackKey]);
    });
    return trackData;
  }

  /**
   * Convert the midi to a score as best we can.  Each track (each channel, in a format 0 file) is a staff.
   * The conversion is made via a 3-step process.
   * 1. match the notes, group them into chords and give each chord one of up to 4 voices; then make a
   *    note or rest event with a duration for each chord and gap in each voice
   * 2. split each voice's events at the bar lines.
   * 3. Create the {@link SmoNote} objects from the events, and put the voices together in the measures.
   * @returns 
   */
  convert(): SmoScore {
    let staves: SmoSystemStaff[] = [];
    // go through the tracks.  If this is midi format 1, split tracks into their own channels
    const tracks = this.getTrackData(this.midi);
    try {
      tracks.forEach((trackEvents: MidiTrackEvent[], trackIx: number) => {
        this.trackIndex = trackIx;
        this.tieMap[trackIx] = [];
        const voices = this.assignVoices(this.groupChords(this.collectNotes(trackEvents)));
        if (voices.length === 0 && this.silentTimes.length > 0) {
          // a track of rests only (as Smoosic writes a voice that never plays) is still a staff
          voices.push([]);
        }
        const lastSilent = this.silentTimes.length > 0 ? this.silentTimes[this.silentTimes.length - 1] : 0;
        const end = voices.reduce((latest, voice) => (voice.length > 0 ? Math.max(latest, voice[voice.length - 1].end) : latest), lastSilent);
        const voiceMeasures = voices.map((voice, vi) => this.createNotesFromEvents(this.expandMidiEvents(this.voiceEvents(voice, end)), vi))
          .filter((measures) => measures.length > 0);
        if (voiceMeasures.length > 0) {
          const staffDef = SmoSystemStaff.defaults;
          staffDef.staffId = trackIx;
          staffDef.measures = this.assembleMeasures(voiceMeasures);

          const staff = new SmoSystemStaff(staffDef);
          // For notes that are tied across measures, add the tie, in the voice it was found in
          this.tieMap[trackIx].forEach((tieEnd) => {
            const mm = tieEnd.measure;
            const voice = tieEnd.voice;
            const startMeasure = staffDef.measures[mm - 1];
            const endMeasure = staffDef.measures[mm];
            if (!startMeasure || !endMeasure || !startMeasure.voices[voice] || !endMeasure.voices[voice]) {
              return;
            }
            const endIx = startMeasure.voices[voice].notes.length - 1;
            const startNote = startMeasure.voices[voice].notes[endIx];
            const endNote = endMeasure.voices[voice].notes[0];
            if (startNote.noteType === 'n' &&
              endNote.noteType === 'n' && SmoMusic.pitchArraysMatch(startNote.pitches, endNote.pitches)) {
              const tieDefs = SmoTie.defaults;
              tieDefs.startSelector = {
                staff: trackIx, measure: mm - 1, voice, tick: endIx,
                pitches: []
              }
              tieDefs.endSelector = {
                staff: trackIx, measure: mm, voice, tick: 0,
                pitches: []
              }
              tieDefs.lines.push({ from: 0, to: 0 });
              const tie = new SmoTie(tieDefs);
              staff.modifiers.push(tie);
            }
          });
          staves.push(staff);
        }
      });
    } catch (exception) {
      console.warn(exception);
    }
    if (staves.length === 0) {
      return SmoScore.getEmptyScore(SmoScore.defaults);
    }
    let longestStave = staves[0];
    staves.forEach((staff) => {
      if (staff.measures.length > longestStave.measures.length) {
        longestStave = staff;
      }
    });
    staves.forEach((staff) => {
      let i = 0;
      for (i = staff.measures.length; i < longestStave.measures.length; ++i) {
        const measure = SmoMeasure.getDefaultMeasure(longestStave.measures[i]);
        measure.voices.push({ notes: SmoMeasure.getDefaultNotes(longestStave.measures[i]) });
        staff.measures.push(measure);
      }
    });
    const scoreDefs = SmoScore.defaults;
    scoreDefs.staves = staves;

    const rv = new SmoScore(scoreDefs);
    const layoutDefaults = rv.layoutManager as SmoLayoutManager;
    // if no scale given in score, default to something small.
    layoutDefaults.globalLayout.svgScale = 0.65;
    layoutDefaults.globalLayout.zoomScale = 1.5;
    SmoOperation.clearAllBeamGroups(rv);
    return rv;
  }
}