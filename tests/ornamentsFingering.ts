/**
 * Ornament accidentals and delayed ornaments (#79), and finger and string numbers on the pitches of a
 * note (#15): saving and loading, the defaults that aren't saved, the transforms, numbers staying on
 * their pitch when chord pitches change, copy, paste, clone, rebar, undo, and the strict schema.
 * See specs/049-ornaments-fingering.
 *
 * Run with: npm run test:ornaments-fingering
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoOrnament, SmoFingering, SmoFingeringEntry } from '../src/smo/data/noteModifiers';
import { SmoTimeSignature } from '../src/smo/data/measureModifiers';
import { Pitch } from '../src/smo/data/common';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
import { UndoBuffer } from '../src/smo/xform/undo';
import { PasteBuffer } from '../src/smo/xform/copypaste';
import { Checks, saveDocument, validateStrict, formatErrors } from './schemaHelpers';

const checks = new Checks();

const pitch = (letter: Pitch['letter'], octave = 4): Pitch => ({ letter, accidental: 'n', octave });
/** A one-staff score with four measures of quarter-note Cs */
const newScore = (): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < 4) {
    score.addMeasure(score.staves[0].measures.length);
  }
  score.staves[0].measures.forEach((measure) => measure.voices[0].notes.forEach((note) => {
    note.noteType = 'n';
    note.pitches = [pitch('c')];
  }));
  return score;
}
const load = (doc: any): SmoScore => SmoScore.deserialize(JSON.stringify(doc));
const reload = (score: SmoScore): SmoScore => load(saveDocument(score));
const sel = (score: SmoScore, measure: number, tick: number): SmoSelection =>
  SmoSelection.noteSelection(score, 0, measure, 0, tick)!;
const note = (score: SmoScore, measure: number, tick: number): SmoNote =>
  score.staves[0].measures[measure].voices[0].notes[tick];
const ornament = (code: string): SmoOrnament => new SmoOrnament({ ornament: code });
const strictOk = (score: SmoScore): boolean => {
  const result = validateStrict(saveDocument(score));
  if (!result.valid) {
    console.log(formatErrors(result.errors).join('\n'));
  }
  return result.valid;
}
/** The finger on each pitch, by letter, e.g. 'c:1 e:3' */
const fingers = (n: SmoNote): string => (n.fingering?.entries ?? [])
  .map((entry) => `${n.pitches[entry.pitchIndex]?.letter ?? '?'}:${entry.finger}${entry.stringNumber ? '/' + entry.stringNumber : ''}`).join(' ');
const chord = (n: SmoNote, letters: Pitch['letter'][]) => {
  n.pitches = letters.map((ll) => pitch(ll));
}
const entry = (pitchIndex: number, finger: string, more: Partial<SmoFingeringEntry> = {}): Partial<SmoFingeringEntry> =>
  ({ pitchIndex, finger, ...more });

// ------------------------------------------------------------------ #79 ornaments
{
  const trill = ornament(SmoOrnament.ornaments.trill);
  checks.check('a new ornament has no accidentals', trill.accidentalAbove === '' && trill.accidentalBelow === '');
  checks.check('an ornament without accidentals saves none', !('accidentalAbove' in trill.serialize()) && !('accidentalBelow' in trill.serialize()));
  checks.check('trills, mordents and turns take options',
    ['tr', 'mordent', 'mordent_inverted', 'turn', 'turn_inverted', 'upprall', 'prallup'].every((code) => ornament(code).hasOptions()));
  checks.check('other ornaments do not',
    ['breath', 'caesura', 'scoop', 'fall', 'doit', 'lineprall'].every((code) => !ornament(code).hasOptions()));
  const bad = new SmoOrnament({ ornament: 'tr', accidentalAbove: 'x#', accidentalBelow: 'b' });
  checks.check('an accidental Smoosic cannot draw loads as none', bad.accidentalAbove === '' && bad.accidentalBelow === 'b');
}
{
  const score = newScore();
  note(score, 0, 0).ornaments.push(ornament(SmoOrnament.ornaments.trill));
  note(score, 0, 1).ornaments.push(ornament(SmoOrnament.ornaments.turn), ornament(SmoOrnament.ornaments.breath));
  note(score, 0, 2).ornaments.push(ornament(SmoOrnament.ornaments.scoop));
  const selections = [sel(score, 0, 0), sel(score, 0, 1), sel(score, 0, 2)];
  SmoOperation.setOrnamentOptions(selections, { accidentalAbove: '#' });
  SmoOperation.setOrnamentOptions([sel(score, 0, 1)], { accidentalBelow: 'b', offset: 'after' });
  const trill = note(score, 0, 0).ornaments[0];
  const turn = note(score, 0, 1).ornaments[0];
  checks.check('setOrnamentOptions sets the accidental above on a trill', trill.accidentalAbove === '#' && trill.accidentalBelow === '');
  checks.check('and on a turn, with below and delayed', turn.accidentalAbove === '#' && turn.accidentalBelow === 'b' && turn.offset === 'after');
  checks.check('fields left out are unchanged', trill.offset === 'on');
  checks.check('a breath mark is left alone', note(score, 0, 1).ornaments[1].accidentalAbove === '' && note(score, 0, 1).ornaments[1].offset === 'on');
  checks.check('a jazz ornament is left alone', note(score, 0, 2).ornaments[0].accidentalAbove === '');
  SmoOperation.setOrnamentOptions([sel(score, 0, 0)], { accidentalAbove: 'q' });
  checks.check('a bad accidental is ignored', note(score, 0, 0).ornaments[0].accidentalAbove === '#');
  const saved = note(score, 0, 1).ornaments[0].serialize() as any;
  checks.check('the turn saves its accidentals and offset', saved.accidentalAbove === '#' && saved.accidentalBelow === 'b' && saved.offset === 'after');
  const again = reload(score);
  const turnAgain = note(again, 0, 1).ornaments[0];
  checks.check('accidentals and delayed survive save and load', turnAgain.accidentalAbove === '#' && turnAgain.accidentalBelow === 'b'
    && turnAgain.offset === 'after' && note(again, 0, 0).ornaments[0].accidentalAbove === '#');
  checks.check('cloning keeps the accidentals', SmoNote.clone(note(score, 0, 1)).ornaments[0].accidentalBelow === 'b');
  SmoOperation.setOrnamentOptions([sel(score, 0, 1)], { accidentalAbove: '', offset: 'on' });
  checks.check('none and on clear them again', note(score, 0, 1).ornaments[0].accidentalAbove === '' && note(score, 0, 1).ornaments[0].offset === 'on');
  checks.check('the score with ornament options passes the strict schema', strictOk(again));
}
// a delayed ornament saved before this feature
{
  const score = newScore();
  const doc = saveDocument(score);
  doc.staves[0].measures[0].voices[0].notes[0].ornaments = [{ ctor: 'SmoOrnament', ornament: 'turn', offset: 'after' }];
  const loaded = load(doc);
  const turn = note(loaded, 0, 0).ornaments[0];
  checks.check('an older delayed turn loads delayed, with no accidentals', turn.offset === 'after' && turn.accidentalAbove === '' && turn.accidentalBelow === '');
  const resaved = saveDocument(loaded).staves[0].measures[0].voices[0].notes[0].ornaments[0];
  checks.check('and saves the same', JSON.stringify(resaved) === JSON.stringify({ ctor: 'SmoOrnament', ornament: 'turn', offset: 'after' }), JSON.stringify(resaved));
}

// ------------------------------------------------------------------ #15 fingering
{
  const normal = SmoFingering.normalize([
    entry(2, '5'), entry(0, '1'), entry(0, '2'), { pitchIndex: 1 }, entry(-1, '3'), entry(3, 'x'),
    { pitchIndex: 4, stringNumber: 12 }, { pitchIndex: 5, finger: 'T', fingerPosition: 'left' as any, stringNumber: 3, stringPosition: 2 }
  ]);
  checks.check('entries are sorted, one per pitch, the last one wins', normal.map((ee) => `${ee.pitchIndex}:${ee.finger}`).join(' ') === '0:2 2:5 5:T',
    normal.map((ee) => `${ee.pitchIndex}:${ee.finger}`).join(' '));
  checks.check('positions are read from names or numbers', normal[2].fingerPosition === SmoFingering.positions.left
    && normal[2].stringPosition === SmoFingering.positions.below);
  const fingering = new SmoFingering({ entries: normal });
  const saved = fingering.serialize();
  checks.check('defaults are not saved', JSON.stringify(saved.entries[0]) === '{"pitchIndex":0,"finger":"2"}', JSON.stringify(saved.entries[0]));
  checks.check('positions are saved by name', saved.entries[2].fingerPosition === 'left' && saved.entries[2].stringPosition === 'below'
    && saved.entries[2].stringNumber === 3);
}
{
  const score = newScore();
  chord(note(score, 0, 0), ['c', 'e', 'g']);
  chord(note(score, 0, 1), ['d', 'f']);
  checks.check('a note without fingering saves none', !('fingering' in note(score, 0, 0).serialize()));
  const entries = [entry(0, '1'), entry(1, '3', { stringNumber: 2, stringPosition: SmoFingering.positions.below }), entry(2, '5', { fingerPosition: SmoFingering.positions.left })];
  SmoOperation.setFingering([sel(score, 0, 0), sel(score, 0, 1), sel(score, 0, 2)], entries);
  checks.check('setFingering sets each pitch of a chord', fingers(note(score, 0, 0)) === 'c:1 e:3/2 g:5', fingers(note(score, 0, 0)));
  checks.check('pitch positions a note does not have are skipped', fingers(note(score, 0, 1)) === 'd:1 f:3/2', fingers(note(score, 0, 1)));
  checks.check('a single note gets the first row', fingers(note(score, 0, 2)) === 'c:1', fingers(note(score, 0, 2)));
  const again = reload(score);
  checks.check('fingering survives save and load', fingers(note(again, 0, 0)) === 'c:1 e:3/2 g:5'
    && note(again, 0, 0).fingering!.entries[2].fingerPosition === SmoFingering.positions.left
    && note(again, 0, 0).fingering!.entries[1].stringPosition === SmoFingering.positions.below);
  checks.check('the score with fingering passes the strict schema', strictOk(again));
  checks.check('cloning keeps the fingering', fingers(SmoNote.clone(note(score, 0, 0))) === 'c:1 e:3/2 g:5');
  SmoOperation.setFingering([sel(score, 0, 2)], []);
  checks.check('an empty list removes the fingering', note(score, 0, 2).fingering === undefined && !('fingering' in note(score, 0, 2).serialize()));
  SmoOperation.setFingering([sel(score, 0, 2)], [entry(0, '')]);
  checks.check('an entry with no finger and no string is dropped', note(score, 0, 2).fingering === undefined);

  // numbers stay on their pitch
  const n = note(score, 0, 0);
  n.addPitchOffset(-5); // g3, below c
  checks.check('a pitch added below keeps the numbers on their pitches', fingers(n) === 'c:1 e:3/2 g:5' && n.pitches[0].letter === 'g'
    && n.fingering!.entries[0].pitchIndex === 1, `${fingers(n)} ${n.pitches.map((p) => p.letter).join('')}`);
  n.toggleAddPitch(pitch('e'));
  checks.check('toggling a fingered pitch off removes its numbers', fingers(n) === 'c:1 g:5', fingers(n));
  n.toggleAddPitch(pitch('a'));
  checks.check('toggling a pitch on keeps the others', fingers(n) === 'c:1 g:5' && n.pitches.length === 4, fingers(n));
  n.removePitchAt(n.pitches.findIndex((p) => p.letter === 'c'));
  checks.check('removing a chord pitch removes its numbers and keeps the rest', fingers(n) === 'g:5', fingers(n));
  const before = n.pitches.map((p) => `${p.letter}${p.octave}`).join(' ');
  n.removePitchAt(5);
  checks.check('removing a pitch that is not there changes nothing', n.pitches.map((p) => `${p.letter}${p.octave}`).join(' ') === before);
}
// a hand-edited file with an entry past the last pitch
{
  const score = newScore();
  const doc = saveDocument(score);
  doc.staves[0].measures[0].voices[0].notes[0].fingering = { ctor: 'SmoFingering', entries: [{ pitchIndex: 3, finger: '2' }] };
  const loaded = load(doc);
  checks.check('an entry past the last pitch still loads', note(loaded, 0, 0).fingering?.entries[0].pitchIndex === 3);
}
// copy and paste
{
  const score = newScore();
  chord(note(score, 0, 1), ['c', 'e']);
  SmoOperation.setFingering([sel(score, 0, 1)], [entry(0, '1'), entry(1, '2', { stringNumber: 4 })]);
  const buffer = new PasteBuffer();
  buffer.setSelections(score, [sel(score, 0, 1)]);
  buffer.pasteSelections({ staff: 0, measure: 2, voice: 0, tick: 1, pitches: [] });
  checks.check('paste copies the fingering', fingers(note(score, 2, 1)) === 'c:1 e:2/4', fingers(note(score, 2, 1)));
}
// rebar: the tied continuation of a split note has no fingering
{
  const score = newScore();
  const measure = score.staves[0].measures[0];
  const half = (letter: Pitch['letter']): SmoNote => {
    const nn = SmoNote.cloneWithDuration(measure.voices[0].notes[0], 8192);
    nn.pitches = [pitch(letter)];
    return nn;
  };
  measure.voices[0].notes = [half('c'), half('e')];
  measure.voices[0].notes[1].setFingering([entry(0, '3')]);
  const ts = SmoTimeSignature.defaults;
  ts.times = [{ actualBeats: 3, beatDuration: 4 }];
  SmoOperation.rebarMeasures(score, 0, 0, new SmoTimeSignature(ts));
  const first = score.staves[0].measures[0].voices[0].notes;
  const second = score.staves[0].measures[1].voices[0].notes;
  const firstE = first[first.length - 1];
  checks.check('rebar keeps the fingering on the first part of a split note', fingers(firstE) === 'e:3', fingers(firstE));
  checks.check('and drops it from the tied continuation', second[0].pitches[0].letter === 'e' && second[0].fingering === undefined,
    `${second[0].pitches[0].letter} ${fingers(second[0])}`);
}
// undo
{
  const score = newScore();
  const undo = new UndoBuffer();
  undo.addBuffer('fingering', UndoBuffer.bufferTypes.MEASURE, sel(score, 1, 0).selector, score.staves[0].measures[1],
    UndoBuffer.bufferSubtypes.NONE);
  SmoOperation.setFingering([sel(score, 1, 0)], [entry(0, '4')]);
  note(score, 1, 0).ornaments.push(ornament('tr'));
  SmoOperation.setOrnamentOptions([sel(score, 1, 0)], { accidentalAbove: 'n' });
  checks.check('before undo the note has fingering and a trill', fingers(note(score, 1, 0)) === 'c:4');
  const undone = undo.undo(score, { 0: 0 }, true);
  checks.check('undo removes the fingering and the ornament change', note(undone, 1, 0).fingering === undefined
    && note(undone, 1, 0).ornaments.length === 0);
}

checks.finish();
