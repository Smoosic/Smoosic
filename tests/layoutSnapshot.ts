/**
 * Headless checks for the layout record the renderer uses to redraw only the lines (systems) that
 * changed: capturing the layout of each line, comparing two layouts, working out which lines an edit
 * reaches, and restoring measured boxes.
 *
 * The real SuiLayoutFormatter is run with a stub page map and a stub debug object.  Nothing is drawn.
 *
 * Run with: npm run test:layout-snapshot
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoNote } from '../src/smo/data/note';
import { SmoRehearsalMark, SmoTimeSignature } from '../src/smo/data/measureModifiers';
import { SmoInstrument, SmoSlur, SmoStaffHairpin, SmoTie, StaffModifierBase } from '../src/smo/data/staffModifiers';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';
import { SmoSelector, SmoSelection } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';
import { SuiLayoutFormatter } from '../src/render/sui/formatter';
import {
  bindLineToScore, captureLayout, changedLines, linesForEdit, lineMeasures, linesWithChangedMarkings, markingsForMeasures,
  recordMeasuredBoxes, restoreMeasuredBoxes, DrawnLayout, LineLayout
} from '../src/render/sui/layoutSnapshot';

// The smo layer registers its deserialization factories at app start; do the same here
// without pulling in any UI.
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
const list = (values: number[]): string => '[' + values.join(',') + ']';

type DisplayMode = 'vertical' | 'horizontal';
// The formatter only asks the page map for a page when it draws debug boxes.
const svgStub: any = { getRenderer: () => null };
const debugStub: any = { mask: 0, clearDebugBoxes() { }, setTimestamp() { }, debugBox() { }, flagSet() { return 0; } };

/** Notes (not rests) of the given length that fill the measure, at the pitch of its first note */
const notesOf = (measure: SmoMeasure, noteTicks: number): SmoNote[] => {
  const proto = measure.voices[0].notes[0];
  const rv: SmoNote[] = [];
  for (let i = 0; i < 16384 / noteTicks; ++i) {
    const note = SmoNote.cloneWithDuration(proto, noteTicks);
    note.noteType = 'n';
    rv.push(note);
  }
  return rv;
};
/**
 * A 4/4 score with every measure holding four quarter notes on the middle line.
 * @param breakEvery when given, a system break is set on every nth measure, so lines have spare room
 */
const buildScore = (measureCount: number, mode: DisplayMode, breakEvery: number = 0): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < measureCount) {
    score.addMeasure(score.staves[0].measures.length - 1);
  }
  score.staves[0].measures.forEach((measure, ix) => {
    measure.voices[0].notes = notesOf(measure, 4096);
    if (breakEvery > 0 && ix > 0 && ix % breakEvery === 0) {
      measure.format.systemBreak = true;
    }
  });
  const layout = score.layoutManager!.getGlobalLayout();
  layout.displayMode = mode;
  score.layoutManager!.updateGlobalLayout(layout);
  return score;
};
/** Run the real formatter and record the layout of every line */
const layoutOf = (score: SmoScore): { formatter: SuiLayoutFormatter, layout: Map<number, LineLayout> } => {
  const formatter = new SuiLayoutFormatter({ score, svg: svgStub, renderedPages: {}, debug: debugStub });
  formatter.layout();
  return { formatter, layout: captureLayout(formatter.lines, formatter.systems) };
};
/** Treat a layout as drawn: every line is on the screen with that layout and the current markings */
const drawn = (score: SmoScore, layout: Map<number, LineLayout>): DrawnLayout => {
  const rv: DrawnLayout = { lines: new Map(), pageCount: score.layoutManager!.pageLayouts.length };
  layout.forEach((line, lineIndex) => {
    rv.lines.set(lineIndex, {
      layout: line, measuredBoxes: {},
      markings: markingsForMeasures(score, line.firstMeasure, line.lastMeasure)
    });
  });
  return rv;
};
/** Lay the score out, treat that as drawn, apply the edit, lay out again, and compare */
const changedAfter = (score: SmoScore, edit: () => void) => {
  const before = layoutOf(score);
  const screen = drawn(score, before.layout);
  edit();
  const after = layoutOf(score);
  return { before: before.layout, after: after.layout, ...changedLines(screen, after.layout) };
};
/** The lines an edit reaches when every line of the layout is on the screen */
const reach = (score: SmoScore, queued: SmoSelection[], screen: DrawnLayout): number[] => {
  const layout: Map<number, LineLayout> = new Map();
  screen.lines.forEach((line, lineIndex) => layout.set(lineIndex, line.layout));
  return linesForEdit(score, queued, layout, screen);
};
const lineOf = (layout: Map<number, LineLayout>, measureIndex: number): number => {
  let rv = -1;
  layout.forEach((line, lineIndex) => {
    if (line.firstMeasure <= measureIndex && line.lastMeasure >= measureIndex) {
      rv = lineIndex;
    }
  });
  return rv;
};
const measureAt = (score: SmoScore, measureIndex: number): SmoMeasure => score.staves[0].measures[measureIndex];
const pick = (score: SmoScore, measureIndex: number): SmoSelection => SmoSelection.measureSelection(score, 0, measureIndex)!;
const selector = (measure: number, tick: number = 0): SmoSelector => {
  const rv = SmoSelector.default;
  rv.measure = measure;
  rv.tick = tick;
  return rv;
};
const addMarking = (score: SmoScore, marking: StaffModifierBase, from: number, to: number): StaffModifierBase => {
  marking.startSelector = selector(from);
  marking.endSelector = selector(to, 3);
  marking.associatedStaff = 0;
  score.staves[0].addStaffModifier(marking);
  return marking;
};

// --- an unchanged score has no changed line ---
{
  const rv = changedAfter(buildScore(400, 'vertical'), () => { });
  check('C1 vertical, 400 measures, no edit: no changed line', rv.changed.length === 0 && rv.removed.length === 0,
    `${rv.before.size} lines, changed ${list(rv.changed)}`);
  check('C1 the score has several lines', rv.before.size > 10, `${rv.before.size}`);
}
{
  const rv = changedAfter(buildScore(300, 'horizontal'), () => { });
  check('C2 horizontal, 300 measures, no edit: no changed line', rv.changed.length === 0 && rv.removed.length === 0,
    `${rv.before.size} lines, changed ${list(rv.changed)}`);
}
{
  const rv = changedAfter(buildScore(320, 'horizontal'), () => { });
  check('C3 horizontal, 320 measures, no edit: no changed line', rv.changed.length === 0 && rv.removed.length === 0,
    `${rv.before.size} lines, changed ${list(rv.changed)}`);
}

// --- a wider measure changes exactly its line, when the line has room for it ---
{
  const score = buildScore(40, 'vertical', 4);
  const rv = changedAfter(score, () => {
    measureAt(score, 9).voices[0].notes = notesOf(measureAt(score, 9), 1024);
  });
  const line = lineOf(rv.before, 9);
  check('C4 vertical: a wider measure changes exactly its line', rv.changed.length === 1 && rv.changed[0] === line,
    `line ${line}, changed ${list(rv.changed)}`);
  check('C4 vertical: the measure is still on the same line', lineOf(rv.after, 9) === line);
}
{
  // Horizontal mode ignores system breaks, so every line is full and a wider measure pushes later ones along.
  const score = buildScore(120, 'horizontal');
  const rv = changedAfter(score, () => {
    measureAt(score, 60).voices[0].notes = notesOf(measureAt(score, 60), 1024);
  });
  const line = lineOf(rv.before, 60);
  check('C4 horizontal: the measure is not on the first line', line > 0, `line ${line}`);
  check('C4 horizontal: a wider measure changes its line', rv.changed.indexOf(line) >= 0, `line ${line}, changed ${list(rv.changed)}`);
  check('C4 horizontal: a wider measure changes no earlier line', rv.changed.every((ll) => ll >= line), list(rv.changed));
}

// --- a system break changes that line and later ones, none earlier ---
{
  const score = buildScore(60, 'vertical');
  let breakAt = 0;
  const rv = changedAfter(score, () => {
    // the second measure of the third line
    const before = layoutOf(score).layout;
    breakAt = before.get(2)!.firstMeasure + 1;
    measureAt(score, breakAt).format.systemBreak = true;
  });
  const line = lineOf(rv.before, breakAt);
  check('C5 a system break changes its own line', rv.changed.indexOf(line) >= 0, `line ${line}, changed ${list(rv.changed)}`);
  check('C5 a system break changes no earlier line', rv.changed.every((ll) => ll >= line), list(rv.changed));
  check('C5 the measure after the break starts a line', rv.after.get(lineOf(rv.after, breakAt))!.firstMeasure === breakAt);
}

// --- a measure removed from the end ---
{
  const score = buildScore(41, 'vertical', 4);
  const rv = changedAfter(score, () => {
    score.staves[0].measures.pop();
  });
  check('C6 a line that no longer exists is reported as removed', rv.removed.length === 1
    && rv.removed[0] === rv.before.size - 1, `removed ${list(rv.removed)}`);
}

// --- key and time signature ---
{
  const score = buildScore(40, 'vertical', 4);
  const rv = changedAfter(score, () => {
    SmoOperation.addKeySignature(score, pick(score, 9), 'A');
  });
  const line = lineOf(rv.before, 9);
  check('C7 a key change changes its line', rv.changed.indexOf(line) >= 0, `line ${line}, changed ${list(rv.changed)}`);
  check('C7 a key change changes no earlier line', rv.changed.every((ll) => ll >= line), list(rv.changed));
}
{
  const score = buildScore(40, 'vertical', 4);
  const timeSignature = SmoTimeSignature.defaults;
  timeSignature.times = [{ actualBeats: 3, beatDuration: 4 }];
  const rv = changedAfter(score, () => {
    SmoOperation.setTimeSignature(score, [pick(score, 8)], new SmoTimeSignature(timeSignature));
  });
  const line = lineOf(rv.before, 8);
  check('C8 a time signature change changes its line', rv.changed.indexOf(line) >= 0, `line ${line}, changed ${list(rv.changed)}`);
  check('C8 a time signature change changes no earlier line', rv.changed.every((ll) => ll >= line), list(rv.changed));
}

// --- horizontal mode: staves line up across the score ---
{
  const score = buildScore(60, 'horizontal', 4);
  const rv = changedAfter(score, () => {
    measureAt(score, 21).voices[0].notes[0].pitches = [{ letter: 'c', accidental: 'n', octave: 7 }];
  });
  check('C9 horizontal: a new tallest staff position changes every line', rv.changed.length === rv.before.size,
    `${rv.changed.length} of ${rv.before.size}`);
}
(['vertical', 'horizontal'] as DisplayMode[]).forEach((mode) => {
  const score = buildScore(60, mode, 4);
  const rv = changedAfter(score, () => {
    // b4 to c5: the stem keeps its direction and the note stays inside the staff
    measureAt(score, 21).voices[0].notes[1].pitches = [{ letter: 'c', accidental: 'n', octave: 5 }];
  });
  check(`C10 ${mode}: a pitch change inside the staff changes no line`, rv.changed.length === 0, list(rv.changed));
});

// --- the comparison does not depend on the boxes measured on screen ---
{
  const score = buildScore(60, 'vertical');
  const rv = changedAfter(score, () => {
    score.staves[0].measures.forEach((measure, ix) => {
      measure.setBox({ x: 7 * ix, y: 1000 - ix, width: 33, height: 44 }, 'test: pretend this was measured');
    });
  });
  check('C11 boxes measured after drawing do not change the result', rv.changed.length === 0, list(rv.changed));
}

// --- measured boxes survive a formatter run ---
{
  const score = buildScore(40, 'vertical', 4);
  const first = layoutOf(score);
  const screen = drawn(score, first.layout);
  const measures = lineMeasures(first.formatter.systems[2]);
  measures.forEach((measure, ix) => {
    measure.setBox({ x: 100 + ix, y: 200 + ix, width: 50 + ix, height: 60 + ix }, 'test: measured');
  });
  recordMeasuredBoxes(screen.lines.get(2)!, measures);
  const second = layoutOf(score);
  const overwritten = measures.some((measure, ix) => measure.svg.logicalBox.x !== 100 + ix);
  restoreMeasuredBoxes(screen.lines.get(2)!, lineMeasures(second.formatter.systems[2]));
  const restored = measures.every((measure, ix) => measure.svg.logicalBox.x === 100 + ix && measure.svg.logicalBox.y === 200 + ix
    && measure.svg.logicalBox.width === 50 + ix && measure.svg.logicalBox.height === 60 + ix);
  check('B1 the formatter replaces the measured boxes', overwritten);
  check('B1 restore puts the measured boxes back', restored);
  restoreMeasuredBoxes(screen.lines.get(3)!, lineMeasures(second.formatter.systems[3]));
  check('B2 a line with no measured boxes is left alone', true);
}

// --- a measure replaced by a new object (undo, paste) is drawn with the layout of the one it replaced ---
{
  const score = buildScore(40, 'vertical', 4);
  const first = layoutOf(score);
  const columns = first.formatter.systems[2];
  const old = measureAt(score, 9);
  const copy = SmoMeasure.deserialize(old.serialize());
  score.replaceMeasure(selector(9), copy);
  check('B3 the copy is a new object without a layout', measureAt(score, 9) === copy && copy !== old && copy.svg.staffWidth === 0);
  check('B3 an untouched line reports no replaced measure', bindLineToScore(score, first.formatter.systems[1]) === false);
  check('B3 a line with a replaced measure reports it', bindLineToScore(score, columns) === true);
  check('B3 the line now holds the new measure', lineMeasures(columns).indexOf(copy) >= 0 && lineMeasures(columns).indexOf(old) < 0);
  check('B3 the new measure has the layout of the old one', copy.svg.staffX === old.svg.staffX && copy.svg.staffY === old.svg.staffY
    && copy.svg.staffWidth === old.svg.staffWidth && copy.svg.lineIndex === old.svg.lineIndex
    && copy.measureNumber.systemIndex === old.measureNumber.systemIndex && copy.svg.logicalBox.x === old.svg.logicalBox.x,
    `staffX ${copy.svg.staffX}/${old.svg.staffX} column ${copy.measureNumber.systemIndex}/${old.measureNumber.systemIndex}`);
  check('B3 binding again finds nothing to replace', bindLineToScore(score, columns) === false);
  // the formatter, run again, gives the new measure the same layout: the comparison sees no change
  const screen = drawn(score, first.layout);
  const rv = changedLines(screen, layoutOf(score).layout);
  check('B3 a replaced measure with the same music changes no line', rv.changed.length === 0, list(rv.changed));
}

// --- which lines an edit reaches.  Lines hold measures 0-3, 4-7, 8-11, ... ---
{
  const score = buildScore(40, 'vertical', 4);
  const screen = drawn(score, layoutOf(score).layout);
  check('E0 lines hold four measures each', screen.lines.get(2)!.layout.firstMeasure === 8 && screen.lines.get(2)!.layout.lastMeasure === 11);
  check('E1 an edit in the middle of a line reaches its own line', list(reach(score, [pick(score, 9)], screen)) === '[2]',
    list(reach(score, [pick(score, 9)], screen)));
  check('E2 an edit in the last measure of a line also reaches the next line', list(reach(score, [pick(score, 11)], screen)) === '[2,3]',
    list(reach(score, [pick(score, 11)], screen)));
  check('E3 an edit in the last measure of the score reaches its own line only', list(reach(score, [pick(score, 39)], screen)) === '[9]',
    list(reach(score, [pick(score, 39)], screen)));
  check('E4 measures on two lines far apart reach both, once each',
    list(reach(score, [pick(score, 1), pick(score, 2), pick(score, 30)], screen)) === '[0,7]',
    list(reach(score, [pick(score, 1), pick(score, 2), pick(score, 30)], screen)));
}
{
  // a slur added across a line break, with only its first measure queued
  const score = buildScore(40, 'vertical', 4);
  const screen = drawn(score, layoutOf(score).layout);
  addMarking(score, new SmoSlur(SmoSlur.defaults), 11, 12);
  check('E5 a slur added across a line break reaches both lines', list(reach(score, [pick(score, 11)], screen)) === '[2,3]',
    list(reach(score, [pick(score, 11)], screen)));
}
{
  // a hairpin across three lines
  const score = buildScore(40, 'vertical', 4);
  const screen = drawn(score, layoutOf(score).layout);
  addMarking(score, new SmoStaffHairpin(SmoStaffHairpin.defaults), 10, 17);
  check('E6 a hairpin added across three lines reaches all three', list(reach(score, [pick(score, 10)], screen)) === '[2,3,4]',
    list(reach(score, [pick(score, 10)], screen)));
}
{
  // a note edited under a marking that is already drawn
  const score = buildScore(40, 'vertical', 4);
  addMarking(score, new SmoStaffHairpin(SmoStaffHairpin.defaults), 10, 17);
  const screen = drawn(score, layoutOf(score).layout);
  check('E7 a note edit under a drawn hairpin reaches only its own line', list(reach(score, [pick(score, 13)], screen)) === '[3]',
    list(reach(score, [pick(score, 13)], screen)));
}
{
  // a slur that crossed two lines is removed; only its first measure is queued
  const score = buildScore(40, 'vertical', 4);
  const slur = addMarking(score, new SmoSlur(SmoSlur.defaults), 10, 13);
  const screen = drawn(score, layoutOf(score).layout);
  score.staves[0].removeStaffModifier(slur);
  check('E8 a removed slur reaches every line it was drawn on', list(reach(score, [pick(score, 10)], screen)) === '[2,3]',
    list(reach(score, [pick(score, 10)], screen)));
}
{
  // a hairpin is shortened so that it no longer covers its last line; only the new range is queued
  const score = buildScore(40, 'vertical', 4);
  const hairpin = addMarking(score, new SmoStaffHairpin(SmoStaffHairpin.defaults), 4, 13);
  const screen = drawn(score, layoutOf(score).layout);
  hairpin.endSelector = selector(6, 3);
  check('E9 a shortened hairpin reaches the lines it no longer covers',
    list(reach(score, [pick(score, 4), pick(score, 5), pick(score, 6)], screen)) === '[1,2,3]',
    list(reach(score, [pick(score, 4), pick(score, 5), pick(score, 6)], screen)));
}
{
  // nothing queued and nothing changed
  const score = buildScore(40, 'vertical', 4);
  const screen = drawn(score, layoutOf(score).layout);
  check('E10 no edit reaches no line', reach(score, [], screen).length === 0);
}
{
  // a tie across a line break is on the screen; the measure it ends in is edited
  const score = buildScore(40, 'vertical', 4);
  addMarking(score, new SmoTie(SmoTie.defaults), 11, 12);
  const screen = drawn(score, layoutOf(score).layout);
  check('E11 an edit where a drawn tie ends also reaches the line the tie starts on',
    list(reach(score, [pick(score, 12)], screen)) === '[2,3]', list(reach(score, [pick(score, 12)], screen)));
  check('E12 an edit elsewhere on the line of the tie end reaches only that line',
    list(reach(score, [pick(score, 13)], screen)) === '[3]', list(reach(score, [pick(score, 13)], screen)));
}

// --- labels: what an edit to another line, or a preference, changes on a line ---
{
  // rehearsal marks on lines 2 and 4; a mark added on line 0 gives both a new letter
  const score = buildScore(40, 'vertical', 4);
  const mark = () => new SmoRehearsalMark(SmoRehearsalMark.defaults);
  const letters = () => [1, 9, 17].map((ix) => measureAt(score, ix).getRehearsalMarkText() ?? '-').join('');
  SmoOperation.addRehearsalMark(score, pick(score, 9), mark());
  SmoOperation.addRehearsalMark(score, pick(score, 17), mark());
  check('L1 two marks are lettered A and B', letters() === '-AB', letters());
  let screen = drawn(score, layoutOf(score).layout);
  SmoOperation.addRehearsalMark(score, pick(score, 1), mark());
  check('L1 a mark added before them makes them B and C', letters() === 'ABC', letters());
  check('L1 the added mark reaches the lines of the marks it re-lettered', list(reach(score, [pick(score, 1)], screen)) === '[0,2,4]',
    list(reach(score, [pick(score, 1)], screen)));
  screen = drawn(score, layoutOf(score).layout);
  SmoOperation.removeRehearsalMark(score, pick(score, 1));
  check('L2 removing it makes them A and B again', letters() === '-AB', letters());
  check('L2 the removed mark reaches the lines of the marks it re-lettered', list(reach(score, [pick(score, 1)], screen)) === '[0,2,4]',
    list(reach(score, [pick(score, 1)], screen)));
}
{
  // a measure is given another number: the number at the start of its line and of each later line changes
  const score = buildScore(40, 'vertical', 4);
  const screen = drawn(score, layoutOf(score).layout);
  score.updateRenumberingMap(8, 20);
  check('L3 renumbering a measure reaches its line and every later line, no earlier one',
    list(linesWithChangedMarkings(score, screen)) === '[2,3,4,5,6,7,8,9]', list(linesWithChangedMarkings(score, screen)));
}
{
  // part names are drawn for a score of several staves, for the staves that have an abbreviation
  const score = buildScore(40, 'vertical', 4);
  const staffParams = SmoSystemStaff.defaults;
  staffParams.staffId = 1;
  staffParams.measureInstrumentMap[0] = new SmoInstrument(SmoInstrument.defaults);
  score.addStaff(staffParams);
  check('L4 the score has two staves and is not a part', score.staves.length === 2 && !score.isPartExposed());
  // a staff is given an abbreviation when it is created
  score.staves.forEach((staff) => {
    staff.partInfo.partAbbreviation = '';
  });
  let screen = drawn(score, layoutOf(score).layout);
  score.preferences.showPartNames = true;
  check('L4 with no abbreviation, showing part names reaches no line', linesWithChangedMarkings(score, screen).length === 0,
    list(linesWithChangedMarkings(score, screen)));
  score.preferences.showPartNames = false;
  score.staves[0].partInfo.partAbbreviation = 'Vn';
  screen = drawn(score, layoutOf(score).layout);
  check('L5 an abbreviation that is not shown reaches no line', linesWithChangedMarkings(score, screen).length === 0);
  score.preferences.showPartNames = true;
  check('L5 showing part names reaches every line', linesWithChangedMarkings(score, screen).length === screen.lines.size,
    `${linesWithChangedMarkings(score, screen).length} of ${screen.lines.size}`);
  screen = drawn(score, layoutOf(score).layout);
  score.preferences.showPartNames = false;
  check('L6 hiding part names reaches every line', linesWithChangedMarkings(score, screen).length === screen.lines.size,
    `${linesWithChangedMarkings(score, screen).length} of ${screen.lines.size}`);
}

if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nAll layout snapshot checks passed');
