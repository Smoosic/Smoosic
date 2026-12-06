/**
 * MIDI import with several voices in one track: note-on and note-off matching, chords, the voice each
 * part goes in, voices over bar lines (ties, triplets, voices that rest), the tolerance for played
 * MIDI, and the three sample MIDI files.  Each check builds a small MIDI file byte by byte.
 * See specs/051-midi-voices.
 *
 * Run with: npm run test:midi-voices
 */
import * as fs from 'fs';
import * as path from 'path';
import { SmoScore } from '../src/smo/data/score';
import { SmoMusic } from '../src/smo/data/music';
import { MidiToSmo } from '../src/smo/midi/midiToSmo';
import { parseMidi } from '../src/common/midi-parser';
import { Checks, siblingFolder } from './schemaHelpers';

const checks = new Checks();
// MIDI ticks per quarter note in the files built here
const q = 480;

/** A note in MIDI ticks.  noOff leaves it unreleased. */
interface TestNote { start: number, dur: number, pitch: number, channel?: number, noOff?: boolean }
/** A raw note event, for releases with no note */
interface RawEvent { t: number, on: boolean, pitch: number, channel: number, velocity: number }
interface FileOptions {
  numerator?: number,
  denominator?: number,
  /** write releases as note-on with velocity 0 */
  zeroOff?: boolean,
  /** one track with the metadata and every note (format 0) */
  format0?: boolean,
  extra?: RawEvent[]
}
const vlq = (n: number): number[] => {
  const bytes = [n & 0x7f];
  n >>= 7;
  while (n > 0) {
    bytes.unshift((n & 0x7f) | 0x80);
    n >>= 7;
  }
  return bytes;
};
const chunk = (id: string, data: number[]): number[] => {
  const len = data.length;
  return [...id.split('').map((c) => c.charCodeAt(0)), (len >> 24) & 255, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...data];
};
const noteEvents = (notes: TestNote[], options: FileOptions): RawEvent[] => {
  const evs: RawEvent[] = [];
  notes.forEach((n) => {
    const channel = n.channel ?? 0;
    evs.push({ t: n.start, on: true, pitch: n.pitch, channel, velocity: 80 });
    if (!n.noOff) {
      evs.push({ t: n.start + n.dur, on: false, pitch: n.pitch, channel, velocity: 0 });
    }
  });
  evs.push(...(options.extra ?? []));
  // releases before note-ons at the same moment, as sequencers write them
  evs.sort((a, b) => a.t - b.t || (a.on === b.on ? 0 : a.on ? 1 : -1));
  return evs;
};
const trackBytes = (evs: RawEvent[], options: FileOptions, meta: number[] = []): number[] => {
  const data: number[] = [...meta];
  let last = 0;
  evs.forEach((e) => {
    const status = e.on || options.zeroOff ? 0x90 : 0x80;
    data.push(...vlq(e.t - last), status | e.channel, e.pitch, e.on ? e.velocity : 0);
    last = e.t;
  });
  data.push(0, 0xff, 0x2f, 0);
  return data;
};
/** A MIDI file: a conductor track and one track per list of notes (or one track for format 0) */
const midiFile = (tracks: TestNote[][], options: FileOptions = {}): Uint8Array => {
  const numerator = options.numerator ?? 4;
  const denominatorPower = Math.log2(options.denominator ?? 4);
  // time signature, then 120 bpm
  const meta = [0, 0xff, 0x58, 4, numerator, denominatorPower, 24, 8, 0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20];
  if (options.format0) {
    const header = chunk('MThd', [0, 0, 0, 1, (q >> 8) & 255, q & 255]);
    return new Uint8Array([...header, ...chunk('MTrk', trackBytes(noteEvents(tracks.flat(), options), options, meta))]);
  }
  const header = chunk('MThd', [0, 1, 0, tracks.length + 1, (q >> 8) & 255, q & 255]);
  const bytes = [...header, ...chunk('MTrk', [...meta, 0, 0xff, 0x2f, 0])];
  tracks.forEach((notes) => bytes.push(...chunk('MTrk', trackBytes(noteEvents(notes, options), options))));
  return new Uint8Array(bytes);
};
const importFile = (bytes: Uint8Array, quantize = 1024): SmoScore => new MidiToSmo(parseMidi(bytes), quantize).convert();
const importNotes = (notes: TestNote[], options: FileOptions = {}, quantize = 1024): SmoScore =>
  importFile(midiFile([notes], options), quantize);

const pitchName = (p: { letter: string, accidental: string, octave: number }) => `${p.letter}${p.accidental === 'n' ? '' : p.accidental}${p.octave}`;
/** Each voice of a measure as text: 'c5/4096 r/4096 c4+e4/8192' */
const voicesOf = (score: SmoScore, measure: number, staff = 0): string[] =>
  score.staves[staff].measures[measure].voices.map((v) => v.notes.map((n) =>
    (n.noteType === 'r' ? 'r' : n.pitches.map(pitchName).join('+')) + '/' + n.tickCount).join(' '));
const ties = (score: SmoScore, staff = 0): string[] => score.staves[staff].modifiers
  .filter((mod: any) => mod.ctor === 'SmoTie')
  .map((t: any) => `${t.startSelector.measure}/${t.startSelector.voice}/${t.startSelector.tick}-${t.endSelector.measure}/${t.endSelector.voice}/${t.endSelector.tick}`);
/** Voices in any measure that don't add up to the measure */
const badTotals = (score: SmoScore): string[] => {
  const rv: string[] = [];
  score.staves.forEach((staff, si) => staff.measures.forEach((mm, mi) => {
    const ticks = SmoMusic.timeSignatureToTicks(mm.timeSignature.actualBeats, mm.timeSignature.beatDuration);
    mm.voices.forEach((v, vi) => {
      const sum = v.notes.reduce((a, n) => a + n.tickCount, 0);
      if (sum !== ticks) {
        rv.push(`staff ${si} measure ${mi} voice ${vi}: ${sum} of ${ticks}`);
      }
    });
  }));
  return rv;
};
/** Check the voices of measure 0 (or the measures given), and that every voice fills its measure */
const expectVoices = (name: string, score: SmoScore, expected: string[][], staff = 0) => {
  const actual = expected.map((_, mi) => voicesOf(score, mi, staff));
  checks.check(name, JSON.stringify(actual) === JSON.stringify(expected) && score.staves[staff].measures.length === expected.length,
    `expected ${JSON.stringify(expected)}, got ${JSON.stringify(score.staves[staff].measures.map((_, mi) => voicesOf(score, mi, staff)))}`);
  const bad = badTotals(score);
  checks.check(`${name}: every voice fills its measure`, bad.length === 0, bad);
};

// C4 held for a whole note under the quarter notes E5 F5 G5 A5
const heldBass: TestNote[] = [
  { start: 0, dur: 4 * q, pitch: 60 },
  { start: 0, dur: q, pitch: 76 }, { start: q, dur: q, pitch: 77 }, { start: 2 * q, dur: q, pitch: 79 }, { start: 3 * q, dur: q, pitch: 81 }
];
const melodyOnly: string[] = ['e5/4096 f5/4096 g5/4096 a5/4096'];
const quarters = (pitches: number[], from = 0): TestNote[] => pitches.map((pitch, ix) => ({ start: from + ix * q, dur: q, pitch }));

// --- User story 1: notes that overlap go in separate voices
expectVoices('US1-1 a whole note held under four quarter notes is a second voice', importNotes(heldBass),
  [[...melodyOnly, 'c4/16384']]);
expectVoices('US1-2 a bass line entering under a half-note melody is voice 2, after a quarter rest', importNotes([
  { start: 0, dur: 2 * q, pitch: 72 }, { start: 2 * q, dur: 2 * q, pitch: 74 },
  { start: q, dur: q, pitch: 55 }, { start: 2 * q, dur: q, pitch: 57 }, { start: 3 * q, dur: q, pitch: 59 }
]), [['c5/8192 d5/8192', 'r/4096 g3/4096 a3/4096 b3/4096']]);
expectVoices('US1-3 notes that start and end together are one chord', importNotes([
  { start: 0, dur: 4 * q, pitch: 60 }, { start: 0, dur: 4 * q, pitch: 64 }, { start: 0, dur: 4 * q, pitch: 67 }
]), [['c4+e4+g4/16384']]);
expectVoices('US1-4 notes that start together and end apart keep their lengths, higher in voice 1', importNotes([
  { start: 0, dur: 2 * q, pitch: 72 }, { start: 0, dur: 4 * q, pitch: 64 }
]), [['c5/8192 r/8192', 'e4/16384']]);
expectVoices('US1-5 a fifth part is left out and the other four are unchanged', importNotes([
  { start: 0, dur: q, pitch: 84 }, { start: 0, dur: 2 * q, pitch: 81 }, { start: 0, dur: 3 * q, pitch: 77 },
  { start: 0, dur: 4 * q, pitch: 74 }, { start: 0, dur: 5 * q, pitch: 67 }
]), [['c6/4096 r/12288', 'a5/8192 r/8192', 'f5/12288 r/4096', 'd5/16384']]);
expectVoices('US1-6 a pitch struck again before its release: each release ends the earliest note', importNotes([
  { start: 0, dur: 4 * q, pitch: 79 }, { start: 0, dur: 2 * q, pitch: 72 }, { start: q, dur: 2 * q, pitch: 72 }
]), [['g5/16384', 'c5/8192 r/8192', 'r/4096 c5/8192 r/4096']]);
expectVoices('US1 a note never released ends at the end of the track',
  importNotes(heldBass.map((n, ix) => (ix === 0 ? { ...n, noOff: true } : n))), [[...melodyOnly, 'c4/16384']]);
expectVoices('US1 a release with no note is ignored', importNotes(heldBass, { extra: [{ t: 2 * q, on: false, pitch: 50, channel: 0, velocity: 0 }] }),
  [[...melodyOnly, 'c4/16384']]);
expectVoices('US1 a note-on with velocity 0 is a release', importNotes(heldBass, { zeroOff: true }), [[...melodyOnly, 'c4/16384']]);
expectVoices('US1 a release on one channel does not end the same pitch on another', importNotes([
  { start: 0, dur: 4 * q, pitch: 72, channel: 0 }, { start: q, dur: q, pitch: 72, channel: 1 }
]), [['c5/16384', 'r/4096 c5/4096 r/8192']]);
{
  const score = importFile(midiFile([quarters([76, 77, 79, 81]), [{ start: 0, dur: 4 * q, pitch: 48, channel: 1 }]], { format0: true }));
  checks.check('US1 a format 0 file is still split into a staff per channel', score.staves.length === 2 &&
    JSON.stringify(voicesOf(score, 0, 0)) === JSON.stringify(melodyOnly) && JSON.stringify(voicesOf(score, 0, 1)) === JSON.stringify(['c3/16384']),
    JSON.stringify(score.staves.map((_, si) => voicesOf(score, 0, si))));
}
{
  const score = importFile(midiFile([quarters([76, 77, 79, 81]), [{ start: 0, dur: 4 * q, pitch: 60 }]]));
  checks.check('US1 tracks with one part each import as one staff each, with one voice', score.staves.length === 2 &&
    score.staves.every((s) => s.measures[0].voices.length === 1), JSON.stringify(score.staves.map((_, si) => voicesOf(score, 0, si))));
}

// --- User story 2: voices continue across bar lines
{
  const melody = quarters([72, 74, 76, 77, 79, 77, 76, 74, 72, 74, 76, 72]);
  const bass = [48, 43, 45, 41, 43, 48].map((pitch, ix) => ({ start: ix * 2 * q, dur: 2 * q, pitch }));
  expectVoices('US2-1 a bass line stays in voice 2 for three measures', importNotes([...melody, ...bass]), [
    ['c5/4096 d5/4096 e5/4096 f5/4096', 'c3/8192 g2/8192'],
    ['g5/4096 f5/4096 e5/4096 d5/4096', 'a2/8192 f2/8192'],
    ['c5/4096 d5/4096 e5/4096 c5/4096', 'g2/8192 c3/8192']]);
}
{
  const score = importNotes([...quarters([72, 74, 76, 77, 79, 77, 76, 74]),
    { start: 0, dur: 2 * q, pitch: 48 }, { start: 2 * q, dur: 4 * q, pitch: 50 }, { start: 6 * q, dur: 2 * q, pitch: 52 }]);
  expectVoices('US2-2 a voice 2 note held over a bar line is split', score, [
    ['c5/4096 d5/4096 e5/4096 f5/4096', 'c3/8192 d3/8192'],
    ['g5/4096 f5/4096 e5/4096 d5/4096', 'd3/8192 e3/8192']]);
  checks.check('US2-2 and tied in voice 2', JSON.stringify(ties(score)) === JSON.stringify(['0/1/1-1/1/0']), ties(score));
}
expectVoices('US2-3 a measure where voice 2 plays nothing has one voice', importNotes([
  ...quarters([72, 74, 76, 77, 79, 77, 76, 74, 72, 74, 76, 72]),
  { start: 0, dur: 4 * q, pitch: 48 }, { start: 8 * q, dur: 4 * q, pitch: 43 }]), [
  ['c5/4096 d5/4096 e5/4096 f5/4096', 'c3/16384'],
  ['g5/4096 f5/4096 e5/4096 d5/4096'],
  ['c5/4096 d5/4096 e5/4096 c5/4096', 'g2/16384']]);
expectVoices('US2-4 voice 2 is filled with rests where voice 3 plays and voice 2 does not', importNotes([
  ...quarters([76, 77, 79, 81, 84, 83, 81, 79]),
  { start: 0, dur: 4 * q, pitch: 67 }, { start: q, dur: 3 * q, pitch: 60 }, { start: 4 * q, dur: 4 * q, pitch: 60 }]), [
  ['e5/4096 f5/4096 g5/4096 a5/4096', 'g4/16384', 'r/4096 c4/12288'],
  ['c6/4096 b5/4096 a5/4096 g5/4096', 'r/16384', 'c4/16384']]);
expectVoices('US2-5 when both lines end together, the next note continues the line closest in pitch', importNotes([
  { start: 0, dur: 2 * q, pitch: 79 }, { start: q, dur: q, pitch: 48 }, { start: 2 * q, dur: 2 * q, pitch: 50 }
]), [['g5/8192 r/8192', 'r/4096 c3/4096 d3/8192']]);
{
  const score = importNotes([{ start: 0, dur: 4 * q, pitch: 84 },
    { start: 0, dur: q / 3, pitch: 48 }, { start: q / 3, dur: q / 3, pitch: 50 }, { start: 2 * q / 3, dur: q / 3, pitch: 52 },
    { start: q, dur: q, pitch: 53 }]);
  expectVoices('US2-6 a triplet in voice 2', score, [['c6/16384', 'c3/1365 d3/1365 e3/1366 f3/4096 r/8192']]);
  const trees = score.staves[0].measures[0].tupletTrees.map((t) => `${t.voice}:${t.startIndex}-${t.endIndex}`);
  checks.check('US2-6 and the triplet belongs to voice 2', JSON.stringify(trees) === JSON.stringify(['1:0-2']), trees);
}

// --- User story 3: played MIDI imports without stray voices
const overlap64 = q / 16;
expectVoices('US3-1 a legato line overlapping by a 64th is one voice', importNotes([
  { start: 0, dur: q + overlap64, pitch: 72 }, { start: q, dur: q + overlap64, pitch: 74 },
  { start: 2 * q, dur: q + overlap64, pitch: 76 }, { start: 3 * q, dur: q, pitch: 77 }]),
  [['c5/4096 d5/4096 e5/4096 f5/4096']]);
expectVoices('US3-2 a rolled chord is one chord', importNotes([
  { start: 0, dur: 4 * q, pitch: 60 }, { start: 15, dur: 4 * q - 25, pitch: 64 }, { start: 30, dur: 4 * q - 20, pitch: 67 }]),
  [['c4+e4+g4/16384']]);
expectVoices('US3-3 an overlap of an 8th makes a second voice', importNotes([
  { start: 0, dur: q + q / 2, pitch: 72 }, { start: q, dur: q, pitch: 74 }, { start: 2 * q, dur: 2 * q, pitch: 76 }]),
  [['c5/6144 r/8192 r/2048', 'r/4096 d5/4096 e5/8192']]);
{
  const notes: TestNote[] = [{ start: 0, dur: q + 100, pitch: 72 }, { start: q, dur: q + 100, pitch: 74 }, { start: 2 * q, dur: 2 * q, pitch: 76 }];
  expectVoices('US3-4 with an 8th quantize, an overlap shorter than a 16th is legato', importNotes(notes, {}, 2048),
    [['c5/4096 d5/4096 e5/8192']]);
  checks.check('US3-4 and with a 16th quantize, the same overlap makes a second voice',
    importNotes(notes, {}, 1024).staves[0].measures[0].voices.length === 2, voicesOf(importNotes(notes, {}, 1024), 0));
}

// --- Time signatures from the file
expectVoices('a 6/8 file imports in 6/8', importNotes([{ start: 0, dur: 3 * q / 2, pitch: 72 }, { start: 3 * q / 2, dur: 3 * q / 2, pitch: 74 }],
  { numerator: 6, denominator: 8 }), [['c5/6144 d5/6144']]);

// --- The sample files, when SmoScores is checked out beside Smoosic
const samples = path.join(siblingFolder('SmoScores'), 'miditest');
if (fs.existsSync(samples)) {
  const load = (name: string) => importFile(new Uint8Array(fs.readFileSync(path.join(samples, name))));
  const tiesScore = load('ties.mid');
  expectVoices('ties.mid imports as before', tiesScore, [['a4/4096 b4/4096 c5/4096 d5/4096'], ['d5/4096 c5/4096 b4/4096 a4/4096']]);
  checks.check('ties.mid keeps its tie', JSON.stringify(ties(tiesScore)) === JSON.stringify(['0/0/3-1/0/0']), ties(tiesScore));
  const triplet = load('triplet.mid');
  expectVoices('triplet.mid imports as before', triplet, [['a4/4096 b4/1365 b4/1365 b4/1366 c5/4096 d5/4096']]);
  const trees = triplet.staves[0].measures[0].tupletTrees.map((t) => `${t.voice}:${t.startIndex}-${t.endIndex}`);
  checks.check('triplet.mid keeps its triplet', JSON.stringify(trees) === JSON.stringify(['0:1-3']), trees);
  const keytime = load('keytime.mid');
  const m0 = keytime.staves[0].measures[0];
  const meter = `${m0.timeSignature.actualBeats}/${m0.timeSignature.beatDuration}`;
  checks.check('keytime.mid imports in 6/8 and E flat', meter === '6/8' && m0.keySignature === 'eb', `${meter} ${m0.keySignature}`);
  expectVoices('keytime.mid treble staff', keytime, [['ab4/6144 bb4/6144']]);
  expectVoices('keytime.mid bass staff', keytime, [['c3/12288']], 1);
}
checks.finish();
