/**
 * The guitar tab features: articulations and annotations on tab notes, tab ties, fret text, vibrato,
 * bends and hiding the music stave.  Saving and loading, undo, copy and paste, and whether the menu
 * entries that need a tab stave are shown.  See specs/047-guitar-tab.
 *
 * Run with: npm run test:guitar-tab
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoTabStave, SmoInstrument } from '../src/smo/data/staffModifiers';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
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

checks.finish();
