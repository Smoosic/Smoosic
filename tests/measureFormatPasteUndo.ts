/**
 * Headless checks that a measure's format (left padding and the rest) is kept when the measure is
 * replaced by a paste or an undo (issue #10).  Formats are saved with the score by its formatting
 * manager, not with each measure, so a measure rebuilt from its saved form used to get the default
 * format.
 *
 * Run with: npm run test:measure-format-paste-undo
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoInstrument } from '../src/smo/data/staffModifiers';
import { SmoMeasureFormat } from '../src/smo/data/measureModifiers';
import { SmoSelection, SmoSelector } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';
import { PasteBuffer } from '../src/smo/xform/copypaste';
import { UndoBuffer } from '../src/smo/xform/undo';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';

noteModifierDynamicCtorInit();
measureModifierDynamicCtorInit();
staffModifierDynamicCtorInit();
scoreModifierDynamicCtorInit();

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

const padding = 40;

/** A score of 2 staves and 3 measures, with left padding on measure `padded` */
const paddedScore = (padded: number): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  const params = SmoSystemStaff.defaults;
  params.staffId = 1;
  params.measureInstrumentMap = { 0: new SmoInstrument(SmoInstrument.defaults) } as any;
  score.addStaff(params);
  score.addMeasure(1);
  score.addMeasure(2);
  setPadding(score, padded, padding);
  return score;
};
const setPadding = (score: SmoScore, measure: number, padLeft: number) => {
  const format = new SmoMeasureFormat({ ...SmoMeasureFormat.defaults, padLeft, measureIndex: measure });
  SmoOperation.setMeasureFormat(score, SmoSelection.measureSelection(score, 0, measure)!, format);
};
const padOf = (score: SmoScore, staff: number, measure: number) => score.staves[staff].measures[measure].format.padLeft;
const savedPad = (score: SmoScore, measure: number) => {
  const saved = score.formattingManager!.measureFormats[measure];
  return saved ? saved.padLeft : 0;
};

// Paste a note into a measure with padding
{
  const score = paddedScore(1);
  const buffer = new PasteBuffer();
  buffer.setSelections(score, [SmoSelection.noteSelection(score, 0, 0, 0, 0)!]);
  buffer.pasteSelections({ staff: 0, measure: 1, voice: 0, tick: 0, pitches: [] });
  check('paste: the padded measure keeps its padding', padOf(score, 0, 1) === padding, `${padOf(score, 0, 1)}`);
  check('paste: the other staff is unchanged', padOf(score, 1, 1) === padding, `${padOf(score, 1, 1)}`);
}
// Paste from a padded measure into a measure without padding: the padding stays where it was
{
  const score = paddedScore(0);
  const buffer = new PasteBuffer();
  buffer.setSelections(score, [SmoSelection.noteSelection(score, 0, 0, 0, 0)!]);
  buffer.pasteSelections({ staff: 0, measure: 2, voice: 0, tick: 0, pitches: [] });
  check('paste: the copied measure keeps its padding', padOf(score, 0, 0) === padding, `${padOf(score, 0, 0)}`);
  check('paste: padding is not copied to the destination', padOf(score, 0, 2) === 0, `${padOf(score, 0, 2)}`);
}
// Paste over the bar line: both measures written keep their own formats
{
  const score = paddedScore(1);
  const notes = score.staves[0].measures[0].voices[0].notes;
  const buffer = new PasteBuffer();
  buffer.setSelections(score, notes.map((_n, i) => SmoSelection.noteSelection(score, 0, 0, 0, i)!));
  buffer.pasteSelections({ staff: 0, measure: 0, voice: 0, tick: 2, pitches: [] });
  check('paste over a bar line: the next measure keeps its padding', padOf(score, 0, 1) === padding, `${padOf(score, 0, 1)}`);
  check('paste over a bar line: the first measure stays unpadded', padOf(score, 0, 0) === 0, `${padOf(score, 0, 0)}`);
}

// Change a note in a padded measure, then undo
{
  const score = paddedScore(0);
  const undo = new UndoBuffer();
  const sel = SmoSelection.noteSelection(score, 0, 0, 0, 0)!;
  undo.addBuffer('change pitch', UndoBuffer.bufferTypes.MEASURE, sel.selector, sel.measure, UndoBuffer.bufferSubtypes.NONE);
  SmoOperation.transpose(sel, 2);
  const undone = undo.undo(score, { 0: 0, 1: 1 }, true);
  check('undo a note change: the measure keeps its padding', padOf(undone, 0, 0) === padding, `${padOf(undone, 0, 0)}`);
  check('undo a note change: the saved format keeps its padding', savedPad(undone, 0) === padding, `${savedPad(undone, 0)}`);
}
// Undo of a column (used by many operations) keeps the padding of every staff
{
  const score = paddedScore(0);
  const undo = new UndoBuffer();
  undo.addBuffer('column', UndoBuffer.bufferTypes.COLUMN, SmoSelector.default, { score, measureIndex: 0 }, UndoBuffer.bufferSubtypes.NONE);
  SmoOperation.transpose(SmoSelection.noteSelection(score, 1, 0, 0, 0)!, 2);
  const undone = undo.undo(score, { 0: 0, 1: 1 }, true);
  check('undo a column: staff 1 keeps its padding', padOf(undone, 0, 0) === padding, `${padOf(undone, 0, 0)}`);
  check('undo a column: staff 2 keeps its padding', padOf(undone, 1, 0) === padding, `${padOf(undone, 1, 0)}`);
}
// Undo of a rectangle keeps the padding
{
  const score = paddedScore(1);
  const undo = new UndoBuffer();
  const topLeft = { staff: 0, measure: 0, voice: 0, tick: 0, pitches: [] };
  const bottomRight = { staff: 1, measure: 2, voice: 0, tick: 0, pitches: [] };
  undo.addBuffer('rectangle', UndoBuffer.bufferTypes.RECTANGLE, topLeft, { score, topLeft, bottomRight }, UndoBuffer.bufferSubtypes.NONE);
  const undone = undo.undo(score, { 0: 0, 1: 1 }, true);
  check('undo a rectangle: the padded measure keeps its padding',
    padOf(undone, 0, 1) === padding && padOf(undone, 1, 1) === padding, `${padOf(undone, 0, 1)} ${padOf(undone, 1, 1)}`);
  check('undo a rectangle: other measures stay unpadded', padOf(undone, 0, 0) === 0 && padOf(undone, 0, 2) === 0);
}
// Undo the padding itself: the measure and the saved format both go back
{
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  score.addMeasure(1);
  const undo = new UndoBuffer();
  undo.addBuffer('set measure format', UndoBuffer.bufferTypes.COLUMN, SmoSelector.default, { score, measureIndex: 1 }, UndoBuffer.bufferSubtypes.NONE);
  setPadding(score, 1, padding);
  const undone = undo.undo(score, { 0: 0 }, true);
  check('undo setting the padding: the measure has none', padOf(undone, 0, 1) === 0, `${padOf(undone, 0, 1)}`);
  check('undo setting the padding: the saved format has none', savedPad(undone, 1) === 0, `${savedPad(undone, 1)}`);
}
// Undo changing the padding goes back to the old padding
{
  const score = paddedScore(0);
  const undo = new UndoBuffer();
  undo.addBuffer('set measure format', UndoBuffer.bufferTypes.COLUMN, SmoSelector.default, { score, measureIndex: 0 }, UndoBuffer.bufferSubtypes.NONE);
  setPadding(score, 0, 80);
  const undone = undo.undo(score, { 0: 0, 1: 1 }, true);
  check('undo changing the padding: the old padding is back', padOf(undone, 0, 0) === padding, `${padOf(undone, 0, 0)}`);
  check('undo changing the padding: the saved format has the old padding', savedPad(undone, 0) === padding, `${savedPad(undone, 0)}`);
}

// A part keeps its own formats.  Undoing a format change made while the part is shown puts back the
// part's format too; undoing another change leaves it as it is.
const partPad = (score: SmoScore, staff: number, measure: number) => {
  const format = score.staves[staff].partInfo.measureFormatting[measure];
  return format ? format.padLeft : null;
};
const setPartPadding = (score: SmoScore, measure: number, padLeft: number) => {
  setPadding(score, measure, padLeft);
  score.staves[0].partInfo.measureFormatting[measure] =
    new SmoMeasureFormat({ ...SmoMeasureFormat.defaults, padLeft, measureIndex: measure });
};
{
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  const undo = new UndoBuffer();
  undo.addBuffer('set measure format', UndoBuffer.bufferTypes.COLUMN, SmoSelector.default, { score, measureIndex: 0 }, UndoBuffer.bufferSubtypes.NONE);
  setPartPadding(score, 0, padding);
  const undone = undo.undo(score, { 0: 0 }, true);
  check("undo setting a part's padding: the part has no format for the measure", partPad(undone, 0, 0) === null, `${partPad(undone, 0, 0)}`);
  check("undo setting a part's padding: the measure has none", padOf(undone, 0, 0) === 0, `${padOf(undone, 0, 0)}`);
}
{
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  setPartPadding(score, 0, padding);
  const undo = new UndoBuffer();
  undo.addBuffer('set measure format', UndoBuffer.bufferTypes.COLUMN, SmoSelector.default, { score, measureIndex: 0 }, UndoBuffer.bufferSubtypes.NONE);
  setPartPadding(score, 0, 80);
  const undone = undo.undo(score, { 0: 0 }, true);
  check("undo changing a part's padding: the part has the old padding", partPad(undone, 0, 0) === padding, `${partPad(undone, 0, 0)}`);
}
{
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  score.staves[0].partInfo.measureFormatting[0] = new SmoMeasureFormat({ ...SmoMeasureFormat.defaults, padLeft: padding });
  const undo = new UndoBuffer();
  const topLeft = { staff: 0, measure: 0, voice: 0, tick: 0, pitches: [] };
  undo.addBuffer('rectangle', UndoBuffer.bufferTypes.RECTANGLE, topLeft, { score, topLeft, bottomRight: topLeft }, UndoBuffer.bufferSubtypes.NONE);
  SmoOperation.transpose(SmoSelection.noteSelection(score, 0, 0, 0, 0)!, 2);
  const undone = undo.undo(score, { 0: 0 }, true);
  check('undo a note change: the part keeps its own padding', partPad(undone, 0, 0) === padding, `${partPad(undone, 0, 0)}`);
  check('undo a note change: the score format is unchanged', padOf(undone, 0, 0) === 0, `${padOf(undone, 0, 0)}`);
}

// The saved score is unchanged: formats are saved once, not with each measure
{
  const score = paddedScore(0);
  const saved = JSON.stringify(score.staves[0].measures[0].serialize());
  check('a saved measure has no format of its own', !('format' in JSON.parse(saved)), saved);
  check('a cloned measure for paste or undo keeps the format',
    SmoMeasure.cloneForPasteOrUndo(score.staves[0].measures[0]).format.padLeft === padding);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('All checks passed');
}
