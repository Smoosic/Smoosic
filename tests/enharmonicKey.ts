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
import { SmoSelection, SmoSelector } from '../src/smo/xform/selections';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { PasteBuffer } from '../src/smo/xform/copypaste';
import { UndoBuffer } from '../src/smo/xform/undo';
import { XmlToSmo } from '../src/smo/mxml/xmlToSmo';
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
      notes[ix].noteType = 'n';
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

// ---------------------------------------------------------------- US2: the instrument picks the other name
{
  const score = transposedScore('b', 2, true);
  check('US2-1: concert B, 2, setting on: the part reads in Db', partKey(score) === 'db', partKey(score));
  check('US2-1: its notes are spelled in flats', partNotes(score) === 'db5 f5', partNotes(score));
  check('US2-1: the concert key is still B', concertKey(score) === 'b', concertKey(score));
  check('US2-1: each measure has the instrument\'s choice', score.staves[0].measures.every((m) => m.enharmonicKey));
}
{
  const score = transposedScore('ab', -2, true, ['ab4', 'c5']);
  check('US2-2: concert Ab, -2, setting on: the part reads in F#', partKey(score) === 'f#', partKey(score));
  check('US2-2: its notes are spelled in sharps', partNotes(score) === 'f#4 a#4', partNotes(score));
}
{
  const score = transposedScore('eb', 2, true, ['eb4', 'g4']);
  check('US2-3: a part key with one name (F) is unchanged', partKey(score) === 'f', partKey(score));
}
{
  // Part keys C# then F#: concert B, then concert E in the second measure
  const score = transposedScore('b', 2, true);
  score.addKeySignature(1, 'e');
  check('US2-4: a key change keeps the other name: Db then Gb', partKey(score, 0) === 'db' && partKey(score, 1) === 'gb',
    `${partKey(score, 0)} ${partKey(score, 1)}`);
  check('US2-4: the new concert key is E', concertKey(score, 1) === 'e', concertKey(score, 1));
}
{
  const score = transposedScore('b', 2, true);
  setInstrument(score, 1, 1, 2, false);
  check('US2-5: two instruments on one staff keep their own choices', partKey(score, 0) === 'db' && partKey(score, 1) === 'c#',
    `${partKey(score, 0)} ${partKey(score, 1)}`);
  check('US2-5: and their own spellings', partNotes(score, 0) === 'db5 f5' && partNotes(score, 1) === 'c#5 e#5',
    `${partNotes(score, 0)} | ${partNotes(score, 1)}`);
}
{
  const score = transposedScore('b', 2, true);
  setInstrument(score, 0, 1, 2, false);
  check('US2-6: turning the setting off goes back to C#', partKey(score) === 'c#', partKey(score));
  check('US2-6: and to sharps', partNotes(score) === 'c#5 e#5', partNotes(score));
  setInstrument(score, 0, 1, 2, true);
  check('US2-6: and on again to Db and flats', partKey(score) === 'db' && partNotes(score) === 'db5 f5',
    `${partKey(score)} ${partNotes(score)}`);
}
{
  const score = transposedScore('gb', 0, true, ['gb4', 'bb4']);
  check('US2-7: an instrument with no transposition is unchanged', partKey(score) === 'gb' && partNotes(score) === 'gb4 bb4',
    `${partKey(score)} ${partNotes(score)}`);
}
{
  // A horn in concert Gb: the concert key and the part key both have two names
  const score = transposedScore('gb', 7, true, ['gb4', 'bb4']);
  check('US2: a horn in concert Gb with the setting reads in C#', partKey(score) === 'c#', partKey(score));
  check('US2: and its concert key is still Gb', concertKey(score) === 'gb', concertKey(score));
  setInstrument(score, 0, 1, 7, false);
  check('US2: without the setting it reads in Db, concert Gb', partKey(score) === 'db' && concertKey(score) === 'gb',
    `${partKey(score)} ${concertKey(score)}`);
}

// ---------------------------------------------------------------- US3: the choice lasts
// Each case: a Bb part in concert B (part Db, notes db5 f5) and a horn in concert Gb (part C#, notes c#5 e#5),
// both with the setting on.
const cases = [
  { name: 'Bb in B', make: () => transposedScore('b', 2, true), key: 'db', notes: 'db5 f5', concert: 'b' },
  { name: 'horn in Gb', make: () => transposedScore('gb', 7, true, ['gb4', 'bb4']), key: 'c#', notes: 'c#5 e#5', concert: 'gb' }
];
const same = (label: string, c: typeof cases[number], score: SmoScore, measure: number = 0) => {
  check(`${label} (${c.name}): part key, notes and concert key are kept`,
    partKey(score, measure) === c.key && partNotes(score, measure) === c.notes && concertKey(score, measure) === c.concert,
    `${partKey(score, measure)} | ${partNotes(score, measure)} | ${concertKey(score, measure)}`);
};
cases.forEach((c) => {
  {
    const score = c.make();
    const json = JSON.parse(JSON.stringify(score.serialize()));
    const text = JSON.stringify(json);
    const loaded = SmoScore.deserialize(text);
    same('US3-1: save and load', c, loaded);
    check(`US3-1: the setting is saved on the instrument, not the measures (${c.name})`,
      Object.values(loaded.staves[0].measureInstrumentMap)[0].enharmonicKey === true && loaded.staves[0].measures[0].enharmonicKey === true
      && text.indexOf('"enharmonicKey"') >= 0 && JSON.stringify(score.staves[0].measures[0].serialize()).indexOf('enharmonicKey') < 0);
  }
  [UndoBuffer.bufferTypes.MEASURE, UndoBuffer.bufferTypes.COLUMN, UndoBuffer.bufferTypes.RECTANGLE].forEach((type) => {
    const score = c.make();
    const undo = new UndoBuffer();
    const sel = SmoSelection.noteSelection(score, 0, 0, 0, 0)!;
    const obj = type === UndoBuffer.bufferTypes.MEASURE ? sel.measure :
      type === UndoBuffer.bufferTypes.COLUMN ? { score, measureIndex: 0 } :
        { score, topLeft: sel.selector, bottomRight: sel.selector };
    undo.addBuffer('edit', type, sel.selector, obj, UndoBuffer.bufferSubtypes.NONE);
    SmoOperation.transpose(sel, 1);
    const undone = undo.undo(score, { 0: 0 }, true);
    same(`US3-2: undo of a note edit, ${UndoBuffer.bufferTypeLabel[type]} buffer`, c, undone);
  });
  {
    const score = c.make();
    const buffer = new PasteBuffer();
    buffer.setSelections(score, [0, 1].map((i) => SmoSelection.noteSelection(score, 0, 0, 0, i)!));
    buffer.pasteSelections({ staff: 0, measure: 1, voice: 0, tick: 0, pitches: [] });
    same('US3-3: paste', c, score, 1);
  }
  {
    const score = c.make();
    score.addMeasure(2);
    check(`US3-4: an added measure has the same part key (${c.name})`,
      partKey(score, 2) === c.key && concertKey(score, 2) === c.concert && score.staves[0].measures[2].enharmonicKey,
      `${partKey(score, 2)} ${concertKey(score, 2)}`);
  }
  {
    const score = c.make();
    const undo = new UndoBuffer();
    undo.addBuffer('change instrument', UndoBuffer.bufferTypes.SCORE, SmoSelector.default, score, UndoBuffer.bufferSubtypes.NONE);
    setInstrument(score, 0, 1, score.staves[0].measures[0].transposeIndex, false);
    const undone = undo.undo(score, { 0: 0 }, true);
    same('US2-8: undo of turning the setting off', c, undone);
    check(`US2-8: and the instrument has the setting again (${c.name})`,
      undone.staves[0].getStaffInstrument(0).enharmonicKey === true);
  }
  {
    const score = c.make();
    score.setTransposing();
    check(`US3-6: concert display shows the concert key (${c.name})`, partKey(score) === c.concert, partKey(score));
    score.setNonTransposing();
    same('US3-6: back to transposed display', c, score);
  }
  {
    const score = c.make();
    const json = score.staves[0].serialize({ skipMaps: false, preserveIds: true, transposeInstruments: true });
    const staff = SmoSystemStaff.deserialize(json, true);
    check(`US3-7: a part view's measures have the instrument's choice (${c.name})`,
      staff.measures.every((m) => m.enharmonicKey === true));
    staff.measures.forEach((m, ix) => {
      m.keySignature = score.staves[0].measures[ix].keySignature;
    });
    const mm = staff.measures[0];
    check(`US3-7: and the concert key from the part key (${c.name})`,
      SmoMusic.vexKeySigWithOffset(mm.keySignature, -1 * mm.transposeIndex, mm.enharmonicKey) === c.concert);
  }
});
{
  // An old score: the instrument has no enharmonicKey
  const score = transposedScore('b', 2, false);
  const json = JSON.parse(JSON.stringify(score.serialize()));
  const loaded = SmoScore.deserialize(JSON.stringify(json));
  check('US3-8: a score saved without the setting loads with it off',
    loaded.staves[0].getStaffInstrument(0).enharmonicKey === false && partKey(loaded) === 'c#', partKey(loaded));
}

// ---------------------------------------------------------------- US4: MusicXML keeps the key a part is written in
// (The whole import and export, which needs a DOM, is checked in the Demos logic page.)
{
  const got = [-7, -6, -5, -1, 0, 5, 6, 7].map((f) => XmlToSmo.keyForFifths(f)).join(' ');
  check('US4: MusicXML fifths read as keys, 5 and 6 flats as Db and Gb', got === 'B Gb Db F C B F# C#', got);
}
/** A staff whose measures have part keys as an import gives them: written key, transposition 2 */
const importedStaff = (keys: string[], keyOffset: number = 2) => {
  const score = transposedScore('c', keyOffset, false, ['c4', 'e4'], keys.length);
  const staff = score.staves[0];
  staff.measures.forEach((m, ix) => {
    m.keySignature = keys[ix];
  });
  staff.enharmonicKeysFromPartKeys();
  return staff;
};
{
  const staff = importedStaff(['db', 'db']);
  check('US4-1: a Bb part written in Db turns the setting on', staff.getStaffInstrument(0).enharmonicKey === true
    && staff.measures.every((m) => m.enharmonicKey && m.keySignature === 'db'));
  const concert = SmoMusic.vexKeySigWithOffset(staff.measures[0].keySignature, -2, staff.measures[0].enharmonicKey);
  check('US4-1: and its concert key is B', concert === 'b', concert);
}
{
  const staff = importedStaff(['c#', 'c#']);
  check('US4-2: a Bb part written in C# leaves the setting off', staff.getStaffInstrument(0).enharmonicKey === false
    && staff.measures.every((m) => !m.enharmonicKey && m.keySignature === 'c#'));
}
{
  const staff = importedStaff(['f', 'gb']);
  check('US4: the first part key with two names decides (F, then Gb from concert E)', staff.getStaffInstrument(0).enharmonicKey === true);
}
{
  const staff = importedStaff(['db', 'db'], 7);
  check('US4: a horn in Db, whose concert key also has two names, keeps Db with the setting off',
    staff.getStaffInstrument(0).enharmonicKey === false);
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
