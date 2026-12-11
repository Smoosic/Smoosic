/**
 * Headless checks for the enharmonic key choice of transposed parts (issue #87).  A transposed part key
 * with two names (C#/Db, F#/Gb) follows its concert key by default: the sharp name from a sharp key and
 * the flat name from a flat key.  The instrument's enharmonicKey setting gives the other name.
 *
 * Run with: npm run test:enharmonic-key
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoMusic } from '../src/smo/data/music';
import { Pitch } from '../src/smo/data/common';
import { SmoInstrument } from '../src/smo/data/staffModifiers';
import { SmoSelection } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';

noteModifierDynamicCtorInit();
measureModifierDynamicCtorInit();
staffModifierDynamicCtorInit();
scoreModifierDynamicCtorInit();

let failures = 0;
export const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

const pairs = SmoMusic.enharmonicKeyPairs;
const pitchName = (p: Pitch) => p.letter + (p.accidental === 'n' ? '' : p.accidental) + p.octave;
const pitchOf = (name: string): Pitch => {
  const m = /^([a-g])(#{1,2}|b{1,2}|n)?(\d)$/.exec(name)!;
  return { letter: m[1] as any, accidental: m[2] ?? 'n', octave: parseInt(m[3], 10) };
};

/**
 * A score of `measures` measures in the concert key, with the given concert pitches as quarter notes in
 * each measure, then an instrument with the given transposition and enharmonic key choice on the whole
 * staff.
 */
export const transposedScore = (concertKey: string, keyOffset: number, enharmonicKey: boolean,
  pitches: string[] = ['b4', 'd#5'], measures: number = 2): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < measures) {
    score.addMeasure(score.staves[0].measures.length);
  }
  for (let i = 0; i < measures; ++i) {
    score.addKeySignature(i, concertKey);
    const notes = score.staves[0].measures[i].voices[0].notes;
    pitches.forEach((p, ix) => {
      notes[ix].pitches = [pitchOf(p)];
    });
  }
  setInstrument(score, 0, measures - 1, keyOffset, enharmonicKey);
  return score;
};
export const setInstrument = (score: SmoScore, from: number, to: number, keyOffset: number, enharmonicKey: boolean) => {
  // A new score's instrument has no end measure; a loaded score's runs to the end.  Give it one, so the
  // change of instrument splits it the way it does in a loaded score.
  Object.values(score.staves[0].measureInstrumentMap).forEach((inst) => {
    if (inst.endSelector.measure < inst.startSelector.measure) {
      inst.endSelector.measure = score.staves[0].measures.length - 1;
    }
  });
  const instrument = new SmoInstrument({ ...SmoInstrument.defaults, instrument: keyOffset ? 'clarinet' : 'piano',
    keyOffset, enharmonicKey });
  const selections: SmoSelection[] = [];
  for (let i = from; i <= to; ++i) {
    selections.push(SmoSelection.measureSelection(score, 0, i)!);
  }
  SmoOperation.changeInstrument(instrument, score, selections);
};
export const partKey = (score: SmoScore, measure: number = 0, staff: number = 0) =>
  score.staves[staff].measures[measure].keySignature.toLowerCase();
export const partNotes = (score: SmoScore, measure: number = 0, staff: number = 0) =>
  score.staves[staff].measures[measure].voices[0].notes.slice(0, 2).map((n) => pitchName(n.pitches[0])).join(' ');
/** The concert key of a measure, as the score saves it */
export const concertKey = (score: SmoScore, measure: number = 0, staff: number = 0) => {
  const mm = score.staves[staff].measures[measure];
  return SmoMusic.vexKeySigWithOffset(mm.keySignature, -1 * mm.transposeIndex, mm.enharmonicKey);
};

// ---------------------------------------------------------------- naming (contract table)
{
  const table: [string, number, string, string][] = [
    ['b', 2, 'c#', 'db'], ['e', 2, 'f#', 'gb'], ['ab', -2, 'gb', 'f#'], ['eb', 3, 'gb', 'f#'],
    ['f#', 7, 'c#', 'db'], ['gb', 7, 'db', 'c#'], ['c', 1, 'c#', 'db'], ['c', 6, 'f#', 'gb'],
    ['gb', 0, 'gb', 'gb'], ['eb', 2, 'f', 'f'], ['B', 2, 'c#', 'db'], ['Gb', 0, 'gb', 'gb']
  ];
  table.forEach(([key, offset, plain, enh]) => {
    const a = SmoMusic.vexKeySigWithOffset(key, offset);
    const b = SmoMusic.vexKeySigWithOffset(key, offset, true);
    check(`naming: ${key} ${offset >= 0 ? '+' : ''}${offset} is ${plain}, enharmonic ${enh}`, a === plain && b === enh, `${a} ${b}`);
  });
  check('naming: a key with one name keeps it at offset 0', SmoMusic.vexKeySigWithOffset('Bb', 0) === 'bb');
  check('drawing: Gb is drawn as Gb', SmoMusic.vexKeySignatureTranspose('gb', 0) === 'Gb', SmoMusic.vexKeySignatureTranspose('gb', 0));
}
// ---------------------------------------------------------------- round trip
{
  const keys = ['c', 'f', 'g', 'bb', 'd', 'eb', 'a', 'ab', 'e', 'db', 'b', 'f#', 'c#', 'gb'];
  const pitchClass = (k: string) => SmoMusic.smoPitchToInt(SmoMusic.pitchKeyToPitch(SmoMusic.vexToSmoKey(k))) % 12;
  let bad: string[] = [];
  keys.forEach((k) => {
    for (let o = -12; o <= 24; ++o) {
      [false, true].forEach((e) => {
        const part = SmoMusic.vexKeySigWithOffset(k, o, e);
        const back = SmoMusic.vexKeySigWithOffset(part, -o, e);
        // A concert key on a pair can only be lost when its part key has one (normalised) name
        const exact = !(pairs[k] && !pairs[part]);
        if ((exact && back !== k) || pitchClass(back) !== pitchClass(k)) {
          bad.push(`${k}${o >= 0 ? '+' : ''}${o}${e ? 'e' : ''}=${part}->${back}`);
        }
      });
    }
  });
  check('round trip: concert to part and back gives the concert key', bad.length === 0, bad.slice(0, 8).join(' '));
}

// ---------------------------------------------------------------- US1: the default follows the concert key
{
  const score = transposedScore('b', 2, false);
  check('US1-1: concert B on a Bb instrument reads in C#', partKey(score) === 'c#', partKey(score));
  check('US1-5: its notes are spelled in sharps', partNotes(score) === 'c#5 e#5', partNotes(score));
  check('US1-1: the concert key is still B', concertKey(score) === 'b', concertKey(score));
}
{
  const score = transposedScore('ab', -2, false, ['ab4', 'c5']);
  check('US1-2: concert Ab with -2 reads in Gb', partKey(score) === 'gb', partKey(score));
  check('US1-5: its notes are spelled in flats', partNotes(score) === 'gb4 bb4', partNotes(score));
}
{
  const score = transposedScore('e', 2, false, ['e4', 'g#4']);
  check('US1-3: concert E with 2 reads in F#', partKey(score) === 'f#', partKey(score));
}
{
  const a = transposedScore('c', 1, false, ['c4', 'e4']);
  const b = transposedScore('c', 6, false, ['c4', 'e4']);
  check('US1-4: concert C with 1 and 6 reads in C# and F#, as before', partKey(a) === 'c#' && partKey(b) === 'f#', `${partKey(a)} ${partKey(b)}`);
}
{
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  score.addKeySignature(0, 'gb');
  check('US1-6: Gb on a staff that is not transposed stays Gb', partKey(score) === 'gb', partKey(score));
}

export const finish = () => {
  if (failures > 0) {
    console.log(`${failures} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log('All checks passed');
  }
};
if (require.main === module) {
  finish();
}
