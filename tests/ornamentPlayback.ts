/**
 * Playing grace notes and ornaments: the played notes PopulateAudioData works out for grace notes
 * (on the beat, plain and slashed), trills, mordents and turns (neighbours, accidentals, Delayed,
 * chords) and the compound ornaments; the MIDI file written from them; and every library score.
 * See specs/050-ornament-playback.
 *
 * Run with: npm run test:ornament-playback
 */
import * as fs from 'fs';
import * as path from 'path';
import { SmoScore } from '../src/smo/data/score';
import { SmoNote, PlayedNote } from '../src/smo/data/note';
import { SmoGraceNote, SmoOrnament, SmoArticulation } from '../src/smo/data/noteModifiers';
import { SmoTie } from '../src/smo/data/staffModifiers';
import { Pitch } from '../src/smo/data/common';
import { SmoSelector } from '../src/smo/xform/selections';
import { ScoreRoadMapBuilder } from '../src/smo/xform/roadmap';
import { PopulateAudioData } from '../src/smo/xform/updateAudio';
import { SmoToMidi } from '../src/smo/midi/smoToMidi';
import { parseMidi } from '../src/common/midi-parser';
import { SmoScoreArchive } from '../src/ui/fileio/scoreArchive';
import { Checks, siblingFolder } from './schemaHelpers';

const checks = new Checks();
const quarter = 4096;
const half = 8192;

/** 'c#5' -> pitch */
const pitch = (text: string): Pitch => {
  const match = /^([a-g])(##|bb|#|b|n)?(\d)$/.exec(text)!;
  return { letter: match[1] as Pitch['letter'], accidental: match[2] ?? 'n', octave: parseInt(match[3], 10) };
};
/** pitch -> 'c#5', with no 'n' for naturals */
const pitchName = (p: Pitch): string => `${p.letter}${p.accidental === 'n' ? '' : p.accidental}${p.octave}`;
const makeNote = (pitches: string[], ticks: number, noteType: SmoNote['noteType'] = 'n'): SmoNote => {
  const params = SmoNote.defaults;
  params.pitches = pitches.map(pitch);
  params.ticks = { numerator: ticks, denominator: 1, remainder: 0 };
  params.noteType = noteType;
  return new SmoNote(params);
};
const graceNote = (pitches: string[], ticks = 2048, slash = false): SmoGraceNote => new SmoGraceNote({
  pitches: pitches.map(pitch),
  ticks: { numerator: ticks, denominator: 1, remainder: 0 },
  slash
});
const ornament = (code: string, options: { above?: string, below?: string, delayed?: boolean } = {}): SmoOrnament => {
  const params = SmoOrnament.defaults;
  params.ornament = code;
  params.accidentalAbove = options.above ?? '';
  params.accidentalBelow = options.below ?? '';
  params.offset = options.delayed ? SmoOrnament.offsets.after : SmoOrnament.offsets.on;
  return new SmoOrnament(params);
};
/** A one-staff score whose first measure holds these notes, in this key */
const scoreOf = (notes: SmoNote[], key = 'c'): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  const measure = score.staves[0].measures[0];
  measure.voices[0].notes = notes;
  measure.keySignature = key;
  return score;
};
const populate = (score: SmoScore) => {
  const roadmap = new ScoreRoadMapBuilder(score);
  roadmap.populate(0);
  PopulateAudioData(score, roadmap);
};
const round = (n: number) => Math.round(n);
/** played notes as text: 'd5:2048 c5:2048', a hold as '[c5 e5]' after the played note that starts it */
const played = (note: SmoNote): string => note.audioData.playedNotes.map((pn: PlayedNote) =>
  `${pn.pitches.map(pitchName).join('+')}:${round(pn.duration)}${pn.holdPitches ? `[${pn.holdPitches.map(pitchName).join(' ')}]` : ''}`
).join(' ');
const pitchesOnly = (note: SmoNote): string[] => note.audioData.playedNotes.map((pn) => pn.pitches.map(pitchName).join('+'));
const total = (note: SmoNote): number => note.audioData.playedNotes.map((pn) => pn.duration).reduce((a, b) => a + b, 0);
/** Play one note with these modifiers; return it */
const playOne = (pitches: string[], ticks: number, setup: (note: SmoNote) => void, key = 'c'): SmoNote => {
  const note = makeNote(pitches, ticks);
  setup(note);
  const score = scoreOf([note], key);
  populate(score);
  return score.staves[0].measures[0].voices[0].notes[0];
};
const fits = (note: SmoNote, length: number) => Math.abs(total(note) - length) < 0.01;
/** the trill part: alternating pitches */
const alternates = (names: string[], first: string, second: string) =>
  names.length > 2 && names.every((name, ix) => name === (ix % 2 === 0 ? first : second));

// --- US1: grace notes sound on the beat
{
  const n = playOne(['c5'], quarter, (note) => note.addGraceNote(graceNote(['d5']), 0));
  checks.check('US1-1 a plain 8th grace note takes half of a quarter note, on the beat', played(n) === 'd5:2048 c5:2048', played(n));
}
{
  const n = playOne(['c5'], half, (note) => {
    note.addGraceNote(graceNote(['d5'], 2048), 0);
    note.addGraceNote(graceNote(['e5'], 1024), 1);
  });
  const [g1, g2, main] = n.audioData.playedNotes;
  checks.check('US1-2 two plain grace notes share half of a half note, the 8th longer than the 16th',
    pitchesOnly(n).join(' ') === 'd5 e5 c5' && g1.duration > g2.duration && Math.abs(g1.duration + g2.duration - quarter) < 1
    && Math.abs(g1.duration / g2.duration - 2) < 0.01 && fits(n, half), played(n));
  checks.check('US1-2 the main note gets the other half', main !== undefined && Math.abs(main.duration - quarter) < 1, played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => note.addGraceNote(graceNote(['d5'], 2048, true), 0));
  checks.check('US1-3 a slashed 8th grace note is a 32nd', played(n) === 'd5:512 c5:3584', played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => ['d5', 'e5', 'f5', 'g5'].forEach((p, ix) => note.addGraceNote(graceNote([p], 2048, true), ix)));
  checks.check('US1-4 four slashed grace notes share at most a quarter of the main note',
    played(n) === 'd5:256 e5:256 f5:256 g5:256 c5:3072', played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => {
    note.addGraceNote(graceNote(['d5'], 2048, true), 0);
    note.addGraceNote(graceNote(['e5'], 2048, false), 1);
  });
  checks.check('US1 grace notes are quick only when all of them are slashed', played(n) === 'd5:1024 e5:1024 c5:2048', played(n));
}
{
  const first = makeNote(['e5'], quarter);
  const second = makeNote(['c5'], quarter);
  second.addGraceNote(graceNote(['d5']), 0);
  const score = scoreOf([first, second, makeNote(['c5'], quarter), makeNote(['c5'], quarter)]);
  populate(score);
  const notes = score.staves[0].measures[0].voices[0].notes;
  checks.check('US1-5 the note before the grace notes is not shortened', played(notes[0]) === 'e5:4096', played(notes[0]));
  checks.check('US1-5 grace notes on a later note are heard on its beat', played(notes[1]) === 'd5:2048 c5:2048', played(notes[1]));
}
{
  const n = playOne(['c5'], quarter, (note) => note.addGraceNote(graceNote(['d5']), 0));
  checks.check('US1-5 grace notes on the first note of the score are heard', played(n) === 'd5:2048 c5:2048', played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => {
    note.addGraceNote(graceNote(['d5']), 0);
    note.toggleArticulation(new SmoArticulation({ articulation: SmoArticulation.articulations.staccato }));
  });
  const main = n.audioData.playedNotes[n.audioData.playedNotes.length - 1];
  checks.check('US1-6 a staccato note still plays its grace note', played(n) === 'd5:2048 c5:2048', played(n));
  checks.check('US1-6 the main note is short as staccato', main.durationPct === 0.6, String(main.durationPct));
}
{
  const n = playOne(['c5'], quarter, (note) => note.addGraceNote(graceNote(['d5', 'f5']), 0));
  checks.check('US1-7 a grace chord sounds together', played(n) === 'd5+f5:2048 c5:2048', played(n));
}
{
  // a quarter tied to a quarter: the grace note takes half of the first quarter; the rest sounds for the tie
  const notes = [makeNote(['c5'], quarter), makeNote(['c5'], quarter), makeNote(['c5'], quarter), makeNote(['c5'], quarter)];
  notes[0].addGraceNote(graceNote(['d5']), 0);
  const score = scoreOf(notes);
  const staff = score.staves[0];
  const tie = new SmoTie(SmoTie.defaults);
  tie.startSelector = { ...SmoSelector.default, staff: 0, measure: 0, voice: 0, tick: 0 };
  tie.endSelector = { ...SmoSelector.default, staff: 0, measure: 0, voice: 0, tick: 1 };
  tie.lines = SmoTie.createLines(notes[0], notes[1]);
  staff.addStaffModifier(tie);
  populate(score);
  const voice = staff.measures[0].voices[0].notes;
  checks.check('US1 edge: grace notes on a tied note take half of the first note', played(voice[0]) === 'd5:2048 c5:6144', played(voice[0]));
  checks.check('US1 edge: the tied-to note plays nothing', played(voice[1]) === '', played(voice[1]));
}
{
  const rest = makeNote(['b4'], quarter, 'r');
  rest.addGraceNote(graceNote(['d5']), 0);
  const score = scoreOf([rest]);
  populate(score);
  const n = score.staves[0].measures[0].voices[0].notes[0];
  checks.check('US1 edge: grace notes before a rest make no sound', n.audioData.playedNotes.length === 1 && fits(n, quarter), played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => {
    note.addGraceNote(graceNote(['e5']), 0);
    note.setOrnament(ornament('mordent'), true);
  });
  checks.check('US1 edge: the ornament plays in what the grace notes leave', played(n) === 'e5:2048 c5:512 d5:512 c5:1024', played(n));
}

// --- US2: trills, mordents and turns sound the way they are drawn
{
  const n = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('mordent'), true));
  checks.check('US2-1 mordent plays main, upper, main', played(n) === 'c5:1024 d5:1024 c5:2048', played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('mordent_inverted'), true));
  checks.check('US2-2 mordent_inverted plays main, lower, main', played(n) === 'c5:1024 b4:1024 c5:2048', played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('turn'), true));
  checks.check('US2-3 turn plays upper, main, lower, main', played(n) === 'd5:512 c5:512 b4:512 c5:2560', played(n));
  const inv = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('turn_inverted'), true));
  checks.check('US2-3 turn_inverted plays lower, main, upper, main', played(inv) === 'b4:512 c5:512 d5:512 c5:2560', played(inv));
}
{
  const n = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('turn', { below: '#' }), true));
  checks.check('US2-4 a sharp below raises the lower neighbour', pitchesOnly(n).join(' ') === 'd5 c5 b#4 c5', played(n));
  const flat = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('turn', { above: 'b' }), true));
  checks.check('US2-4 a flat above lowers the upper neighbour', pitchesOnly(flat).join(' ') === 'db5 c5 b4 c5', played(flat));
  const sharpKey = playOne(['e5'], quarter, (note) => note.setOrnament(ornament('mordent', { above: 'n' }), true), 'g');
  checks.check('US2-4 a natural above in G major gives F natural', pitchesOnly(sharpKey).join(' ') === 'e5 f5 e5', played(sharpKey));
  const inKey = playOne(['e5'], quarter, (note) => note.setOrnament(ornament('mordent'), true), 'g');
  checks.check('US2-4 without an accidental the neighbour follows the key', pitchesOnly(inKey).join(' ') === 'e5 f#5 e5', played(inKey));
}
{
  const n = playOne(['e5'], quarter, (note) => note.setOrnament(ornament('tr', { above: '#' }), true));
  checks.check('US2-5 a trill with a sharp above alternates E and F#, starting on E', alternates(pitchesOnly(n), 'e5', 'f#5'), played(n));
  checks.check('US2-5 the trill fills the note', fits(n, quarter), played(n));
}
{
  const n = playOne(['c5'], half, (note) => note.setOrnament(ornament('turn', { delayed: true }), true));
  checks.check('US2-6 a delayed turn holds the main note, then turns at the end at its usual speed',
    played(n) === 'c5:4096 d5:1024 c5:1024 b4:1024 c5:1024', played(n));
  const mordent = playOne(['c5'], quarter, (note) => note.setOrnament(ornament('mordent', { delayed: true }), true));
  checks.check('US2-6 a delayed mordent holds the main note, then plays upper, main at the end',
    played(mordent) === 'c5:2048 d5:1024 c5:1024', played(mordent));
}
{
  const n = playOne(['c5'], half, (note) => note.setOrnament(ornament('tr', { delayed: true }), true));
  const names = pitchesOnly(n);
  checks.check('US2-7 a delayed trill holds the main note for the first half', played(n).startsWith('c5:4096 '), played(n));
  checks.check('US2-7 then trills in the second half, starting on the upper note', alternates(names.slice(1), 'd5', 'c5') && fits(n, half), played(n));
}
{
  const n = playOne(['c5', 'e5', 'g5'], quarter, (note) => note.setOrnament(ornament('mordent'), true));
  checks.check('US2-8 on a chord only the top pitch is ornamented; the others hold', played(n) === 'g5:1024[c5 e5] a5:1024 g5:2048', played(n));
}
{
  const n = playOne(['c5', 'e5'], quarter, (note) => note.setOrnament(ornament('tr'), true));
  const names = pitchesOnly(n);
  checks.check('US2-9 a trill on a chord trills the top pitch only', alternates(names, 'e5', 'f5'), played(n));
  checks.check('US2-9 the lower pitch holds from the start', n.audioData.playedNotes[0].holdPitches?.map(pitchName).join(' ') === 'c5', played(n));
  checks.check('US2-9 nothing plays after the note ends', fits(n, quarter), played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => {
    note.setOrnament(ornament('tr'), true);
    note.toggleArticulation(new SmoArticulation({ articulation: SmoArticulation.articulations.staccato }));
  });
  checks.check('US2 edge: a staccato note plays no trill', played(n) === 'c5:4096', played(n));
}
{
  const n = playOne(['c5'], quarter, (note) => {
    note.setOrnament(ornament('tr'), true);
    note.setOrnament(ornament('mordent'), true);
  });
  checks.check('US2 edge: of a trill and a mordent on one note, the mordent plays', played(n) === 'c5:1024 d5:1024 c5:2048', played(n));
}
{
  // a short note with grace notes: the turn still fits
  const n = playOne(['c5'], 1024, (note) => {
    note.addGraceNote(graceNote(['e5'], 2048), 0);
    note.setOrnament(ornament('turn', { delayed: true }), true);
  });
  checks.check('US2 edge: a delayed turn on a short note with a grace note fits in the note', fits(n, 1024), played(n));
}

// --- US3: compound ornaments
const compound = (code: string, options: { above?: string, below?: string, delayed?: boolean } = {}) =>
  playOne(['c5'], half, (note) => note.setOrnament(ornament(code, options), true));
{
  const n = compound('prallprall');
  checks.check('US3-1 prallprall plays M U M U M', played(n) === 'c5:1024 d5:1024 c5:1024 d5:1024 c5:4096', played(n));
}
{
  const n = compound('lineprall');
  checks.check('US3-2 lineprall leans on U, then plays M U M', played(n) === 'd5:2048 c5:1024 d5:1024 c5:4096', played(n));
}
{
  const n = compound('upprall');
  const names = pitchesOnly(n);
  checks.check('US3-3 upprall plays L M, then trills to the end',
    names[0] === 'b4' && names[1] === 'c5' && alternates(names.slice(2), 'd5', 'c5') && fits(n, half), played(n));
}
{
  const n = compound('upmordent');
  checks.check('US3-4 upmordent plays L M U M', played(n) === 'b4:1024 c5:1024 d5:1024 c5:5120', played(n));
}
{
  const n = compound('downmordent');
  checks.check('US3-5 downmordent plays U M L M', played(n) === 'd5:1024 c5:1024 b4:1024 c5:5120', played(n));
}
{
  const n = compound('prallup');
  const names = pitchesOnly(n);
  checks.check('US3-6 prallup trills, then ends L M U M', alternates(names.slice(0, -4), 'c5', 'd5')
    && names.slice(-4).join(' ') === 'b4 c5 d5 c5' && fits(n, half), played(n));
}
{
  const n = compound('pralldown');
  const names = pitchesOnly(n);
  checks.check('US3-7 pralldown trills, then ends U M L M', alternates(names.slice(0, -4), 'c5', 'd5')
    && names.slice(-4).join(' ') === 'd5 c5 b4 c5' && fits(n, half), played(n));
}
{
  const n = compound('upprall', { below: '#' });
  checks.check('US3-8 upprall with a sharp below starts on B#', pitchesOnly(n)[0] === 'b#4', played(n));
}
{
  const n = compound('upprall', { delayed: true });
  const names = pitchesOnly(n);
  checks.check('US3 delayed upprall holds M for half, then L M and a trill',
    played(n).startsWith('c5:4096 b4:1024 c5:1024 ') && alternates(names.slice(3), 'd5', 'c5') && fits(n, half), played(n));
}
{
  const n = compound('upmordent', { delayed: true });
  checks.check('US3 delayed upmordent holds M, then L M U M at the end', played(n) === 'c5:4096 b4:1024 c5:1024 d5:1024 c5:1024', played(n));
}
{
  const n = playOne(['c5', 'e5'], half, (note) => note.setOrnament(ornament('downmordent'), true));
  checks.check('US3 a compound ornament on a chord ornaments the top pitch', played(n) === 'f5:1024[c5] e5:1024 d5:1024 e5:5120', played(n));
}

// --- MIDI export plays the same notes, with held chord pitches
{
  const notes = [makeNote(['c5', 'e5'], quarter), makeNote(['c5'], quarter), makeNote(['c5'], quarter), makeNote(['c5'], quarter)];
  notes[0].setOrnament(ornament('mordent'), true);
  notes[1].setOrnament(ornament('turn', { below: '#' }), true);
  notes[2].addGraceNote(graceNote(['d5']), 0);
  const score = scoreOf(notes);
  const bytes = SmoToMidi.convert(score);
  const midi: any = parseMidi(bytes);
  const track = midi.tracks.find((t: any[]) => t.some((e: any) => e.type === 'noteOn'));
  let tick = 0;
  const events: string[] = [];
  track.forEach((e: any) => {
    tick += e.deltaTime;
    if ((e.type === 'noteOn' && e.velocity > 0) || e.type === 'noteOff') {
      // C4 note-offs are the silences after notes
      if (e.type === 'noteOff' && e.noteNumber === 60) {
        return;
      }
      events.push(`${tick}:${e.type === 'noteOn' ? '+' : '-'}${e.noteNumber}`);
    }
  });
  // 128 MIDI ticks to a quarter.  Mordent on C5+E5: E5 F5 E5 on top, C5 (72) held for the whole quarter
  const firstNote = events.filter((e) => parseInt(e.split(':')[0], 10) < 128 || e === '128:-72');
  checks.check('MIDI: the held chord pitch starts with the ornament and stops when the note ends',
    firstNote.includes('0:+72') && firstNote.includes('128:-72'), events.join(' '));
  checks.check('MIDI: the top pitch plays the mordent', ['0:+76', '32:+77', '64:+76'].every((e) => events.includes(e)), events.join(' '));
  checks.check('MIDI: the turn uses its sharp below (B#4 sounds as C5)',
    ['128:+74', '144:+72', '160:+72', '176:+72'].every((e) => events.includes(e)), events.join(' '));
  checks.check('MIDI: the grace note sounds on the beat', events.includes('256:+74') && events.includes('320:+72'), events.join(' '));
}

// --- the score player: held pitches sound from the start of the ornament to the end of the note
{
  // the player module makes an audio context when it loads; nothing is played here
  if (!(globalThis as any).AudioContext) {
    (globalThis as any).AudioContext = class { state = 'suspended'; };
  }
  const { SuiAudioPlayer } = require('../src/render/audio/player');
  const notes = [makeNote(['c5', 'e5'], quarter), makeNote(['b#4'], quarter), makeNote(['c5'], quarter), makeNote(['c5'], quarter)];
  notes[0].setOrnament(ornament('mordent'), true);
  const score = scoreOf(notes);
  populate(score);
  const player = new SuiAudioPlayer({ startIndex: 0, view: { debug: { mask: 0 } }, score, audioAnimation: {} });
  const { measureNotes } = player.getNoteSoundData(0);
  const sPerTick = 60.0 / (score.staves[0].measures[0].getTempo().bpm * 4096);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const freqs: any[] = measureNotes[0][0].frequencies;
  const text = JSON.stringify(freqs.map((f) => ({ p: f.pitches.map((p: any) => p.midinumber), d: f.duration / sPerTick, at: f.delay / sPerTick })));
  checks.check('player: the ornamented chord has the top pitch\'s three notes and one held sound', freqs.length === 4, text);
  checks.check('player: the held pitch starts with the ornament and lasts the whole note',
    freqs[1].pitches[0].midinumber === 72 && near(freqs[1].delay, 0) && near(freqs[1].duration, quarter * sPerTick), text);
  checks.check('player: the held pitch does not delay the next ornament note',
    freqs[2].pitches[0].midinumber === 77 && near(freqs[2].delay, 1024 * sPerTick), text);
  const bSharp = measureNotes[quarter][0].frequencies[0].pitches[0].midinumber;
  checks.check('player: B#4 sounds as C5', bSharp === 72, String(bSharp));
}

// --- every library score: played notes work out, and no voice plays longer than it is written
{
  const root = siblingFolder('SmoScores');
  if (!fs.existsSync(root)) {
    console.log(`SKIP the library scores: SmoScores is not checked out at ${root}`);
  } else {
    (global as any).JSZip = require('../src/common/jszip.js');
    const files: string[] = [];
    const find = (dir: string) => fs.readdirSync(dir).forEach((name) => {
      const file = path.join(dir, name);
      if (name === '.git' || name === 'links' || name === 'node_modules') {
        return;
      }
      if (fs.statSync(file).isDirectory()) {
        find(file);
      } else if (/\.(smz|json)$/.test(name)) {
        files.push(file);
      }
    });
    find(root);
    const run = async () => {
      const failed: string[] = [];
      const overlong: string[] = [];
      let withOrnaments = 0;
      for (const file of files) {
        let score: SmoScore;
        try {
          score = await SmoScoreArchive.load(new Uint8Array(fs.readFileSync(file)));
        } catch {
          continue;  // not a score (e.g. a library index)
        }
        try {
          // play each measure once, in order, so every voice's played total can be compared with its written total
          score.staves.forEach((staff) => staff.measures.forEach((mm) => mm.voices.forEach((voice) => voice.notes.forEach((note) => {
            if (note.getGraceNotes().length || note.ornaments.length) {
              withOrnaments += 1;
            }
          }))));
          populate(score);
        } catch (e: any) {
          failed.push(`${path.relative(root, file)}: ${e.message}`);
          continue;
        }
        score.staves.forEach((staff, si) => staff.measures.forEach((mm, mi) => mm.voices.forEach((voice, vi) => {
          voice.notes.forEach((note, ni) => {
            // a played note's hold never outlasts the note: it is in the note's own played notes, and those fit
            const sum = total(note);
            if (sum > note.tickCount + 0.01 && !staff.getTiesStartingAt({ ...SmoSelector.default, staff: si, measure: mi, voice: vi, tick: ni }).length) {
              overlong.push(`${path.relative(root, file)} ${si}/${mi}/${vi}/${ni}: plays ${round(sum)} of ${note.tickCount}`);
            }
          });
        })));
      }
      checks.check(`every library score works out its played notes (${files.length} files, ${withOrnaments} notes with grace notes or ornaments)`,
        failed.length === 0, failed);
      checks.check('no untied library note plays longer than it is written', overlong.length === 0, overlong.slice(0, 10));
      checks.finish();
    };
    run();
  }
}
if (!fs.existsSync(siblingFolder('SmoScores'))) {
  checks.finish();
}
