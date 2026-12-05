/**
 * Editing grace notes: adding and deleting at a position, lengths and dots, pitches and chords, beam
 * states (and the legacy endBeam), slurs that start or end on grace notes, undo, copy and paste.
 * See specs/048-grace-note-editing.
 *
 * Run with: npm run test:grace-notes
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoSlur } from '../src/smo/data/staffModifiers';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection, SmoSelector } from '../src/smo/xform/selections';
import { UndoBuffer } from '../src/smo/xform/undo';
import { PasteBuffer } from '../src/smo/xform/copypaste';
import { SmoGraceNote } from '../src/smo/data/noteModifiers';
import { SmoNote } from '../src/smo/data/note';
import { Pitch } from '../src/smo/data/common';
import { SmoMusic } from '../src/smo/data/music';
import { Checks, saveDocument, validateStrict, formatErrors } from './schemaHelpers';

const checks = new Checks();

const c4: Pitch = { letter: 'c', accidental: 'n', octave: 4 };
/** A one-staff score with four measures of quarter-note Cs */
const newScore = (): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < 4) {
    score.addMeasure(score.staves[0].measures.length);
  }
  score.staves[0].measures.forEach((measure) => measure.voices[0].notes.forEach((note) => {
    note.noteType = 'n';
    note.pitches = [JSON.parse(JSON.stringify(c4))];
  }));
  return score;
}
const load = (doc: any): SmoScore => SmoScore.deserialize(JSON.stringify(doc));
const reload = (score: SmoScore): SmoScore => load(saveDocument(score));
const sel = (score: SmoScore, measure: number, tick: number): SmoSelection =>
  SmoSelection.noteSelection(score, 0, measure, 0, tick)!;
const note = (score: SmoScore, measure: number, tick: number): SmoNote =>
  score.staves[0].measures[measure].voices[0].notes[tick];
/** A grace note with a pitch and length */
const grace = (letter: Pitch['letter'], ticks = 2048): SmoGraceNote => new SmoGraceNote({
  pitches: [{ letter, accidental: 'n', octave: 4 }],
  ticks: { numerator: ticks, denominator: 1, remainder: 0 }
});
/** Add grace notes with these letters to a note */
const addGraces = (score: SmoScore, measure: number, tick: number, letters: Pitch['letter'][]) => {
  letters.forEach((letter) => {
    SmoOperation.addGraceNote(sel(score, measure, tick), grace(letter), note(score, measure, tick).graceNotes.length);
  });
}
const letters = (n: SmoNote): string => n.graceNotes.map((g) => g.pitches.map((p) => p.letter).join('+')).join(',');
const slurs = (score: SmoScore): SmoSlur[] => score.staves[0].modifiers.filter((m) => m.ctor === 'SmoSlur') as SmoSlur[];
const selText = (s: SmoSelector): string => `${s.measure}.${s.tick}[${(s.pitches ?? []).join(',')}]`;
const slurText = (slur: SmoSlur): string => `${selText(slur.startSelector)}-${selText(slur.endSelector)}`;
const addSlur = (score: SmoScore, slur: SmoSlur): SmoSlur => {
  score.staves[0].addStaffModifier(slur);
  return slur;
}
const strictOk = (score: SmoScore): boolean => {
  const result = validateStrict(saveDocument(score));
  if (!result.valid) {
    console.log(formatErrors(result.errors).join('\n'));
  }
  return result.valid;
}

// --- #74: adding and deleting at a position
{
  const score = newScore();
  addGraces(score, 1, 0, ['d', 'e', 'f']);
  checks.check('grace notes are added in order', letters(note(score, 1, 0)) === 'd,e,f', letters(note(score, 1, 0)));
  SmoOperation.addGraceNote(sel(score, 1, 0), grace('g'), 1);
  checks.check('a grace note added after the first goes second', letters(note(score, 1, 0)) === 'd,g,e,f', letters(note(score, 1, 0)));
  SmoOperation.addGraceNote(sel(score, 1, 0), grace('a'), 99);
  checks.check('an index past the end adds at the end', letters(note(score, 1, 0)) === 'd,g,e,f,a', letters(note(score, 1, 0)));
  SmoOperation.removeGraceNotes(sel(score, 1, 0), [3, 1]);
  checks.check('deleting the selected grace notes removes only those', letters(note(score, 1, 0)) === 'd,e,a', letters(note(score, 1, 0)));
  SmoOperation.removeGraceNote(sel(score, 1, 0), 7);
  checks.check('deleting an index past the end changes nothing', letters(note(score, 1, 0)) === 'd,e,a');
  checks.check('the main note is unchanged', note(score, 1, 0).pitches[0].letter === 'c' && note(score, 1, 0).tickCount === 4096);
}

// --- #75: lengths, dots, pitches and chords change only the grace note
{
  const score = newScore();
  addGraces(score, 0, 1, ['d', 'e']);
  const before = saveDocument(score);
  const [g0, g1] = note(score, 0, 1).graceNotes;
  SmoOperation.dotGraceNoteDuration(sel(score, 0, 1), [g0]);
  checks.check('dotting an eighth grace note makes it a dotted eighth', g0.tickCount() === 3072 && g0.dots === 1);
  checks.check('and draws it as a dotted eighth', g0.toVexGraceNote().duration === '8d', g0.toVexGraceNote().duration);
  SmoOperation.dotGraceNoteDuration(sel(score, 0, 1), [g0]);
  checks.check('dotting a dotted grace note leaves it alone', g0.tickCount() === 3072);
  SmoOperation.undotGraceNoteDuration(sel(score, 0, 1), [g0]);
  checks.check('undotting puts it back', g0.tickCount() === 2048 && g0.dots === 0);
  SmoOperation.undotGraceNoteDuration(sel(score, 0, 1), [g0]);
  checks.check('undotting an undotted grace note leaves it alone', g0.tickCount() === 2048);
  SmoOperation.halveGraceNoteDuration(sel(score, 0, 1), [g1]);
  SmoOperation.dotGraceNoteDuration(sel(score, 0, 1), [g1]);
  checks.check('a halved, dotted grace note is a dotted sixteenth', g1.tickCount() === 1536 && g1.toVexGraceNote().duration === '16d');
  const after = saveDocument(score);
  const otherNotes = (doc: any) => JSON.stringify(doc.staves[0].measures.map((m: any) =>
    m.voices[0].notes.map((n: any) => ({ ...n, graceNotes: undefined }))));
  checks.check('no note before or after changes length', otherNotes(before) === otherNotes(after));
  checks.check('the measure still has four beats',
    score.staves[0].measures[0].voices[0].notes.reduce((a, n) => a + n.tickCount, 0) === 4 * 4096);

  SmoOperation.setGraceNotePitch(sel(score, 0, 1), [g0], 'g');
  checks.check('a pitch letter sets the grace note pitch', g0.pitches.length === 1 && g0.pitches[0].letter === 'g');
  checks.check('and not the main note', note(score, 0, 1).pitches[0].letter === 'c');
  SmoOperation.addGraceNoteInterval(sel(score, 0, 1), [g0], 2);
  checks.check('an interval makes a grace chord', g0.pitches.length === 2 && g0.pitches[1].letter === 'b',
    JSON.stringify(g0.pitches));
  SmoOperation.addGraceNoteInterval(sel(score, 0, 1), [g0], -2);
  checks.check('an interval down adds below', g0.pitches.length === 3 && g0.pitches[0].letter === 'e', JSON.stringify(g0.pitches));
  SmoOperation.transposeGraceNotes(sel(score, 0, 1), [g0], 1, 1);
  checks.check('transposing with a chord pitch selected moves only that pitch',
    g0.pitches[0].letter === 'e' && g0.pitches[2].letter === 'b' &&
    SmoMusic.smoPitchToInt(g0.pitches[1]) === SmoMusic.smoPitchToInt({ letter: 'g', accidental: 'n', octave: 4 }) + 1,
    JSON.stringify(g0.pitches));
  checks.check('a grace chord with dots passes the strict schema', strictOk(score));
  const loaded = reload(score);
  const lg = note(loaded, 0, 1).graceNotes;
  checks.check('a grace chord and dotted grace notes load as saved',
    lg[0].pitches.length === 3 && lg[1].tickCount() === 1536, letters(note(loaded, 0, 1)));
}

// --- #76: beam states
{
  checks.check('grace note beam states match note beam states',
    JSON.stringify(SmoGraceNote.beamStates) === JSON.stringify(SmoNote.beamStates));
  const score = newScore();
  addGraces(score, 0, 0, ['d', 'e', 'f', 'g']);
  const gs = note(score, 0, 0).graceNotes;
  checks.check('a grace note saves no beam state by default',
    saveDocument(score).staves[0].measures[0].voices[0].notes[0].graceNotes.every((g: any) => !('beamState' in g) && !('endBeam' in g)));
  SmoOperation.toggleGraceBeamBreak([gs[1]]);
  const saved = saveDocument(score).staves[0].measures[0].voices[0].notes[0].graceNotes;
  checks.check('a beam break saves "end" by name', saved[1].beamState === 'end', JSON.stringify(saved[1]));
  checks.check('and the strict schema accepts it', strictOk(score));
  checks.check('a beam break loads', note(reload(score), 0, 0).graceNotes[1].beamState === SmoGraceNote.beamStates.end);
  SmoOperation.toggleGraceBeamBreak([gs[1]]);
  checks.check('toggling again goes back to auto', gs[1].beamState === SmoGraceNote.beamStates.auto);
  SmoOperation.beamGraceNotes(gs.slice(0, 3));
  checks.check('beaming grace notes together continues and then ends the beam',
    gs.map((g) => g.beamState).join(',') === '1,1,2,0', gs.map((g) => g.beamState).join(','));
  SmoOperation.setGraceBeamState([gs[0]], SmoGraceNote.beamStates.secondary);
  checks.check('secondary saves by name',
    saveDocument(score).staves[0].measures[0].voices[0].notes[0].graceNotes[0].beamState === 'secondary');

  // legacy endBeam
  const legacy = new SmoGraceNote({ endBeam: true } as any);
  checks.check('a legacy endBeam: true loads as end', legacy.beamState === SmoGraceNote.beamStates.end);
  checks.check('and saves without endBeam', !('endBeam' in legacy.serialize()) && (legacy.serialize() as any).beamState === 'end');
  const legacyFalse = new SmoGraceNote({ endBeam: false } as any);
  checks.check('a legacy endBeam: false loads as auto and saves nothing',
    legacyFalse.beamState === SmoGraceNote.beamStates.auto && !('endBeam' in legacyFalse.serialize()) && !('beamState' in legacyFalse.serialize()));
  const doc = saveDocument(newScore());
  doc.staves[0].measures[0].voices[0].notes[0].graceNotes = [
    { ctor: 'SmoGraceNote', pitches: [c4], endBeam: true }, { ctor: 'SmoGraceNote', pitches: [c4] }];
  const fromLegacy = load(doc);
  checks.check('a score with a legacy endBeam loads it as end',
    note(fromLegacy, 0, 0).graceNotes[0].beamState === SmoGraceNote.beamStates.end);
  checks.check('and saves it without endBeam',
    !JSON.stringify(saveDocument(fromLegacy)).includes('endBeam'));
  const numeric = new SmoGraceNote({ beamState: 2 } as any);
  checks.check('a beam state saved as a number loads', numeric.beamState === SmoGraceNote.beamStates.end);
}

// --- #77: slurs to and from grace notes
{
  checks.check('graceIndex: one entry on a note with that grace note',
    (() => { const s = newScore(); addGraces(s, 0, 0, ['d', 'e']);
      return SmoSlur.graceIndex({ staff: 0, measure: 0, voice: 0, tick: 0, pitches: [1] }, note(s, 0, 0)) === 1; })());
  checks.check('graceIndex: an index past the end means the note',
    (() => { const s = newScore(); addGraces(s, 0, 0, ['d']);
      return SmoSlur.graceIndex({ staff: 0, measure: 0, voice: 0, tick: 0, pitches: [3] }, note(s, 0, 0)) === -1; })());
  checks.check('graceIndex: no grace notes means the note',
    SmoSlur.graceIndex({ staff: 0, measure: 0, voice: 0, tick: 0, pitches: [0] }, note(newScore(), 0, 0)) === -1);
  checks.check('graceIndex: two entries mean the note',
    (() => { const s = newScore(); addGraces(s, 0, 0, ['d', 'e']);
      return SmoSlur.graceIndex({ staff: 0, measure: 0, voice: 0, tick: 0, pitches: [0, 1] }, note(s, 0, 0)) === -1; })());

  // creating
  const score = newScore();
  addGraces(score, 1, 0, ['d', 'e', 'f']);
  const over = addSlur(score, SmoOperation.createGraceSlur(score, sel(score, 1, 0), 0, 2));
  const toNote = addSlur(score, SmoOperation.createGraceSlur(score, sel(score, 1, 0), 1, -1));
  checks.check('a slur over grace notes runs from the first to the last', slurText(over) === '1.0[0]-1.0[2]', slurText(over));
  checks.check('a slur to the note ends on the note', slurText(toNote) === '1.0[1]-1.0[]', slurText(toNote));
  const plain = SmoOperation.createSlur(score, sel(score, 2, 0), sel(score, 2, 2));
  checks.check('a new slur between notes has empty pitches even if a chord pitch was selected',
    (() => { const a = sel(score, 2, 0); a.selector.pitches = [1];
      const s = SmoOperation.createSlur(score, a, sel(score, 2, 2));
      return s.startSelector.pitches.length === 0 && s.endSelector.pitches.length === 0; })() &&
    plain.startSelector.pitches.length === 0);
  checks.check('grace slurs pass the strict schema', strictOk(score));
  const loaded = reload(score);
  checks.check('grace slurs load as saved', slurs(loaded).map(slurText).sort().join(' ') === '1.0[0]-1.0[2] 1.0[1]-1.0[]',
    slurs(loaded).map(slurText).join(' '));

  // index updates
  SmoOperation.addGraceNote(sel(score, 1, 0), grace('g'), 0);
  checks.check('adding a grace note before moves the slur indices along',
    slurText(over) === '1.0[1]-1.0[3]' && slurText(toNote) === '1.0[2]-1.0[]', `${slurText(over)} ${slurText(toNote)}`);
  SmoOperation.addGraceNote(sel(score, 1, 0), grace('a'), 4);
  checks.check('adding a grace note after leaves them', slurText(over) === '1.0[1]-1.0[3]');
  SmoOperation.removeGraceNote(sel(score, 1, 0), 2);
  checks.check('deleting the grace note a slur starts on moves it to the note',
    slurText(toNote) === '1.0[]-1.0[]', slurText(toNote));
  checks.check('and moves later indices back', slurText(over) === '1.0[1]-1.0[2]', slurText(over));
  checks.check('other notes\' slurs are not touched',
    (() => { const s = newScore(); addGraces(s, 0, 0, ['d']); addGraces(s, 0, 1, ['d', 'e']);
      const other = addSlur(s, SmoOperation.createGraceSlur(s, sel(s, 0, 1), 1, -1));
      SmoOperation.addGraceNote(sel(s, 0, 0), grace('e'), 0);
      return slurText(other) === '0.1[1]-0.1[]'; })());

  // loading old slurs
  const doc = saveDocument(newScore());
  doc.staves[0].measures[0].voices[0].notes[1].graceNotes = [{ ctor: 'SmoGraceNote', pitches: [c4] }];
  doc.staves[0].modifiers = [
    { ctor: 'SmoSlur', startSelector: { staff: 0, measure: 0, voice: 0, tick: 0, pitches: [1] },
      endSelector: { staff: 0, measure: 0, voice: 0, tick: 2, pitches: [0] } },
    { ctor: 'SmoSlur', startSelector: { staff: 0, measure: 0, voice: 0, tick: 1, pitches: [0] },
      endSelector: { staff: 0, measure: 0, voice: 0, tick: 3, pitches: [] } }
  ];
  const old = load(doc);
  const oldSlurs = slurs(old).map(slurText).sort().join(' ');
  checks.check('loading clears a pitches entry on a note without grace notes, and keeps one on a grace note',
    oldSlurs === '0.0[]-0.2[] 0.1[0]-0.3[]', oldSlurs);
  SmoOperation.addGraceNote(sel(old, 0, 0), grace('d'), 0);
  checks.check('so adding a grace note later doesn\'t move the old slur', slurs(old).some((s) => slurText(s) === '0.0[]-0.2[]'));
  const ties = saveDocument(newScore());
  ties.staves[0].modifiers = [{ ctor: 'SmoTie', startSelector: { staff: 0, measure: 0, voice: 0, tick: 0, pitches: [0] },
    endSelector: { staff: 0, measure: 0, voice: 0, tick: 1, pitches: [0] }, lines: [{ from: 0, to: 0 }] }];
  const tieScore = load(ties);
  checks.check('tie pitches are not cleared on load',
    tieScore.staves[0].modifiers[0].startSelector.pitches.length === 1);
}

// --- undo: the measure and the slurs it changed come back in one step
{
  const score = newScore();
  addGraces(score, 1, 0, ['d', 'e']);
  const slur = addSlur(score, SmoOperation.createGraceSlur(score, sel(score, 1, 0), 1, -1));
  const undo = new UndoBuffer();
  undo.grouping = true;
  undo.addBuffer('add grace note', UndoBuffer.bufferTypes.MEASURE, sel(score, 1, 0).selector, score.staves[0].measures[1],
    UndoBuffer.bufferSubtypes.NONE);
  SmoOperation.graceSlursAt(score.staves[0], sel(score, 1, 0).selector).forEach((s) => {
    undo.addBuffer('add grace note', UndoBuffer.bufferTypes.STAFF_MODIFIER, SmoSelector.default,
      { ...s.serialize(), attrs: s.attrs }, UndoBuffer.bufferSubtypes.UPDATE);
  });
  undo.grouping = false;
  SmoOperation.addGraceNote(sel(score, 1, 0), grace('f'), 0);
  checks.check('before undo the slur moved along', slurText(slur) === '1.0[2]-1.0[]');
  const undone = undo.undo(score, { 0: 0 }, true);
  checks.check('undo puts back the grace notes', letters(note(undone, 1, 0)) === 'd,e', letters(note(undone, 1, 0)));
  checks.check('and the slur index, in one step', slurs(undone).length === 1 && slurText(slurs(undone)[0]) === '1.0[1]-1.0[]',
    slurs(undone).map(slurText).join(' '));
}

// --- copy and paste keep beam states and grace slurs
{
  const score = newScore();
  addGraces(score, 0, 1, ['d', 'e', 'f']);
  SmoOperation.toggleGraceBeamBreak([note(score, 0, 1).graceNotes[0]]);
  SmoOperation.dotGraceNoteDuration(sel(score, 0, 1), [note(score, 0, 1).graceNotes[2]]);
  addSlur(score, SmoOperation.createGraceSlur(score, sel(score, 0, 1), 0, -1));
  addSlur(score, SmoOperation.createGraceSlur(score, sel(score, 0, 1), 1, 2));
  const buffer = new PasteBuffer();
  buffer.setSelections(score, [sel(score, 0, 1)]);
  buffer.pasteSelections({ staff: 0, measure: 2, voice: 0, tick: 1, pitches: [] });
  const pasted = note(score, 2, 1);
  checks.check('paste copies the grace notes', letters(pasted) === 'd,e,f', letters(pasted));
  checks.check('with their beam states and lengths',
    pasted.graceNotes[0].beamState === SmoGraceNote.beamStates.end && pasted.graceNotes[2].tickCount() === 3072);
  const pastedSlurs = slurs(score).filter((s) => s.startSelector.measure === 2).map(slurText).sort().join(' ');
  checks.check('paste copies slurs on grace notes with their indices',
    pastedSlurs === '2.1[0]-2.1[] 2.1[1]-2.1[2]', pastedSlurs);
  const cloned = SmoNote.clone(note(score, 0, 1));
  checks.check('cloning a note keeps its grace beam states', cloned.graceNotes[0].beamState === SmoGraceNote.beamStates.end);
}

checks.finish();
