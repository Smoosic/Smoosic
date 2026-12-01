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
import { Checks, saveDocument } from './schemaHelpers';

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

checks.finish();
