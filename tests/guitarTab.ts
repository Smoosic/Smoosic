/**
 * The guitar tab features: articulations and annotations on tab notes, tab ties, fret text, vibrato,
 * bends and hiding the music stave.  Saving and loading, undo, copy and paste, and whether the menu
 * entries that need a tab stave are shown.  See specs/047-guitar-tab.
 *
 * Run with: npm run test:guitar-tab
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoTabStave, SmoInstrument, SmoTabTie, SmoTabTieKinds } from '../src/smo/data/staffModifiers';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection, SmoSelector } from '../src/smo/xform/selections';
import { UndoBuffer } from '../src/smo/xform/undo';
import { PasteBuffer } from '../src/smo/xform/copypaste';
import { SmoArticulation, SmoLyric } from '../src/smo/data/noteModifiers';
import { Checks, saveDocument, canonicalIds } from './schemaHelpers';

const checks = new Checks();

/** A score with two staves; the first has a tab stave on measures 1 and 2 */
const tabScore = (): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < 4) {
    score.addMeasure(score.staves[0].measures.length);
  }
  const staffParams = SmoSystemStaff.defaults;
  staffParams.staffId = 1;
  staffParams.measureInstrumentMap[0] = new SmoInstrument(SmoInstrument.defaults);
  score.addStaff(staffParams);
  score.staves.forEach((staff) => staff.measures.forEach((measure) => measure.voices[0].notes.forEach((note, ix) => {
    note.noteType = 'n';
    note.pitches = [{ letter: 'c', accidental: 'n', octave: 4 }];
    if (ix % 2) {
      note.pitches.push({ letter: 'g', accidental: 'n', octave: 4 });
    }
  })));
  const params = SmoTabStave.defaults;
  params.startSelector = { staff: 0, measure: 1, voice: 0, tick: 0, pitches: [] };
  params.endSelector = { staff: 0, measure: 2, voice: 0, tick: 0, pitches: [] };
  params.allMeasures = false;
  SmoOperation.setTabStave(score, new SmoTabStave(params));
  return score;
}
const load = (doc: any): SmoScore => SmoScore.deserialize(JSON.stringify(doc));
/** The saved form without the score version and generated ids, which change on every load */
const savedText = (doc: any): string => {
  const copy = JSON.parse(JSON.stringify(doc));
  delete copy.metadata.scoreInfo.version;
  return canonicalIds(JSON.stringify(copy));
}
/** True if a score saves the same after another load: the first load settles values such as the version */
const roundTrips = (score: SmoScore): boolean => {
  const settled = saveDocument(load(saveDocument(score)));
  return savedText(saveDocument(load(settled))) === savedText(settled);
}
const sel = (score: SmoScore, staff: number, measure: number, tick: number): SmoSelection =>
  SmoSelection.noteSelection(score, staff, measure, 0, tick)!;

// --- which selections have a tab stave
{
  const score = tabScore();
  checks.check('a note in a measure with a tab stave has one', SmoSelection.hasTabStave([sel(score, 0, 1, 0)]));
  checks.check('a note before the tab stave has none', !SmoSelection.hasTabStave([sel(score, 0, 0, 0)]));
  checks.check('a note after the tab stave has none', !SmoSelection.hasTabStave([sel(score, 0, 3, 0)]));
  checks.check('a note on another staff has none', !SmoSelection.hasTabStave([sel(score, 1, 1, 0)]));
  checks.check('a selection with one note that has a tab stave counts',
    SmoSelection.hasTabStave([sel(score, 0, 0, 0), sel(score, 0, 2, 3)]));
  checks.check('no selection has none', !SmoSelection.hasTabStave([]));
  checks.check('a score with no tab stave saves without one',
    !JSON.stringify(saveDocument(SmoScore.getDefaultScore(SmoScore.defaults, null))).includes('SmoTabStave'));
}

// --- #66: articulations and annotations are drawn on tab notes; nothing new is saved
{
  const score = tabScore();
  const note = score.staves[0].measures[1].voices[0].notes[0];
  note.setArticulation(new SmoArticulation({ articulation: 'accent', position: 'auto' }), true);
  const params = SmoLyric.defaults;
  params.text = 'let ring';
  params.parser = SmoLyric.parsers.annotation;
  note.addAnnotation(new SmoLyric(params));
  const saved = saveDocument(score);
  const savedNote = saved.staves[0].measures[1].voices[0].notes[0];
  checks.check('a note with an articulation and annotation saves them once, on the note',
    savedNote.articulations.length === 1 && savedNote.textModifiers.length === 1 && !savedNote.tabNote);
  checks.check('and saves the same after loading', roundTrips(score));
}

// --- #68: tab ties
const tabTiesOf = (score: SmoScore, staff: number = 0): SmoTabTie[] =>
  score.staves[staff].modifiers.filter((mod) => mod.ctor === 'SmoTabTie') as SmoTabTie[];
const pairText = (ties: SmoTabTie[]): string =>
  ties.map((tie) => `${tie.startSelector.measure}.${tie.startSelector.tick}-${tie.endSelector.measure}.${tie.endSelector.tick}`).join(' ');
{
  // each kind is saved, and loads as the same kind
  SmoTabTieKinds.forEach((kind) => {
    const score = tabScore();
    SmoOperation.addTabTies(score, [sel(score, 0, 1, 0)], kind);
    const loaded = load(saveDocument(score));
    const ties = tabTiesOf(loaded);
    checks.check(`a ${kind} tab tie saves and loads as a ${kind}`, ties.length === 1 && ties[0].kind === kind,
      ties.map((tie) => tie.kind).join(','));
  });
  // a tie saved with no settings, as older scores may have, is a hammer-on
  checks.check('a tab tie with no settings is a hammer-on', new SmoTabTie(SmoTabTie.defaults).kind === 'hammerOn');
  const tap = new SmoTabTie({ ...SmoTabTie.defaults, ...SmoTabTie.paramsForKind('tap') });
  checks.check('a tap is saved as a pull-off with tap set',
    tap.isTap && tap.hammerType === SmoTabTie.hammerType.Pulloff && tap.slideType === SmoTabTie.slideType.None);
}
{
  const score = tabScore();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 0)], 'hammerOn');
  checks.check('one selected note is tied to the note after it', pairText(tabTiesOf(score)) === '1.0-1.1', pairText(tabTiesOf(score)));
}
{
  const score = tabScore();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 1)], 'pullOff');
  checks.check('two adjacent notes get one tie', pairText(tabTiesOf(score)) === '1.0-1.1', pairText(tabTiesOf(score)));
}
{
  const score = tabScore();
  const four = [sel(score, 0, 1, 2), sel(score, 0, 1, 0), sel(score, 0, 1, 3), sel(score, 0, 1, 1)];
  SmoOperation.addTabTies(score, four, 'pullOff');
  checks.check('four adjacent notes get a tie per pair, in any selection order',
    pairText(tabTiesOf(score)) === '1.0-1.1 1.1-1.2 1.2-1.3', pairText(tabTiesOf(score)));
}
{
  const score = tabScore();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 3), sel(score, 0, 2, 0)], 'slideUp');
  checks.check('adjacent notes across a bar line get a tie', pairText(tabTiesOf(score)) === '1.3-2.0', pairText(tabTiesOf(score)));
}
{
  const score = tabScore();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 2)], 'hammerOn');
  checks.check('notes that are not adjacent get no tie', tabTiesOf(score).length === 0, pairText(tabTiesOf(score)));
}
{
  const score = tabScore();
  score.staves[0].measures[1].voices[0].notes[1].makeRest();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 1)], 'hammerOn');
  checks.check('a rest gets no tie', tabTiesOf(score).length === 0, pairText(tabTiesOf(score)));
}
{
  // replacing a tie on the same pair, and undoing it in one step
  const score = tabScore();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 1)], 'hammerOn');
  const undo = new UndoBuffer();
  const result = SmoOperation.addTabTies(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 1), sel(score, 0, 1, 2)], 'slideDown');
  checks.check('adding a tie where there is one replaces it',
    tabTiesOf(score).length === 2 && result.replaced.length === 1 && tabTiesOf(score).every((tie) => tie.kind === 'slideDown'),
    tabTiesOf(score).map((tie) => tie.kind).join(','));
  // record the undo the way the view does: one group
  undo.grouping = true;
  result.replaced.forEach((tie) => undo.addBuffer('replace', UndoBuffer.bufferTypes.STAFF_MODIFIER, SmoSelector.default,
    { ...tie.serialize(), attrs: tie.attrs }, UndoBuffer.bufferSubtypes.REMOVE));
  result.added.forEach((tie) => undo.addBuffer('add', UndoBuffer.bufferTypes.STAFF_MODIFIER, SmoSelector.default,
    { ...tie.serialize(), attrs: tie.attrs }, UndoBuffer.bufferSubtypes.ADD));
  undo.grouping = false;
  undo.undo(score, { 0: 0, 1: 1 }, true);
  checks.check('one undo removes the new ties and puts back the one replaced',
    pairText(tabTiesOf(score)) === '1.0-1.1' && tabTiesOf(score)[0].kind === 'hammerOn',
    `${pairText(tabTiesOf(score))} ${tabTiesOf(score).map((tie) => tie.kind).join(',')}`);
}
{
  // copy and paste keeps tab ties between the copied notes
  const score = tabScore();
  SmoOperation.addTabTies(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 1)], 'pullOff');
  const buffer = new PasteBuffer();
  buffer.setSelections(score, [sel(score, 0, 1, 0), sel(score, 0, 1, 1)]);
  buffer.pasteSelections({ staff: 0, measure: 2, voice: 0, tick: 0, pitches: [] });
  const pasted = tabTiesOf(score).filter((tie) => tie.startSelector.measure === 2);
  checks.check('paste copies a tab tie between the copied notes',
    pasted.length === 1 && pasted[0].kind === 'pullOff' && pairText(pasted) === '2.0-2.1', pairText(tabTiesOf(score)));
}

checks.finish();
