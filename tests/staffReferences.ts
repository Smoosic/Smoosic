/**
 * Headless checks for what refers to a staff by its number when staves are moved or removed: slurs,
 * vibratos, pedal markings with their releases, text brackets, tab staves, instruments and system groups
 * have the number of the staff they are on, also after the score is saved and loaded.
 *
 * Run with: npm run test:staff-references
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoPedalMarking, SmoSlur, SmoTabStave, StaffModifierBase,
  staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { SmoSystemGroup, scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { SmoSelection, SmoSelector } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';
import { buildFeatureScore } from './featureScore';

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

const move = (score: SmoScore, staff: number, direction: number) => {
  SmoOperation.moveStaffUpDown(score, SmoSelection.measureSelection(score, staff, 0)!, direction);
};
// saving prints the dictionary of a score
const quietly = <T>(what: () => T): T => {
  const log = console.log;
  console.log = () => {};
  try {
    return what();
  } finally {
    console.log = log;
  }
};
const saveAndLoad = (score: SmoScore): SmoScore => quietly(() => SmoScore.deserialize(JSON.stringify(score.serialize())));
const instruments = (staff: SmoSystemStaff) => Object.keys(staff.measureInstrumentMap).map((key) => staff.measureInstrumentMap[parseInt(key, 10)]);
const releases = (mod: StaffModifierBase) => mod.ctor === 'SmoPedalMarking' ? (mod as SmoPedalMarking).releases : [];
/** Everything on a staff that has the number of another staff */
const wrong = (score: SmoScore): string => score.staves.map((staff, ix) => {
  const mods = staff.renderableModifiers;
  const places = [...mods, ...staff.tabStaves, ...instruments(staff)].filter((mod) =>
    [mod.startSelector, mod.endSelector, ...releases(mod)].some((selector) => selector.staff !== ix));
  return [...places, ...mods.filter((mod) => mod.associatedStaff !== ix)].map((mod) => `staff ${ix} ${mod.ctor}`);
}).flat().join();
const names = (score: SmoScore) => score.staves.map((staff) => staff.partInfo.partName).join();
const kinds = (score: SmoScore) => score.staves.map((staff) =>
  [...staff.renderableModifiers, ...staff.tabStaves].map((mod) => mod.ctor).sort().join()).sort().join(' | ');
const right = (name: string, score: SmoScore) => {
  check(`${name}: everything has the number of its staff`, wrong(score) === '', wrong(score));
  const loaded = saveAndLoad(score);
  check(`${name}: also when the score is loaded`, wrong(loaded) === '' && kinds(loaded) === kinds(score), wrong(loaded));
};

// a single staff with every kind of modifier, then a piano part: a vibrato on its first staff, a pedal on its second
const start = quietly(buildFeatureScore);
right('R1 before', start);
const has = (ctor: string) => start.staves.some((staff) => [...staff.renderableModifiers, ...staff.tabStaves].some((mod) => mod.ctor === ctor));
['SmoSlur', 'SmoVibrato', 'SmoPedalMarking', 'SmoStaffTextBracket', 'SmoTabStave', 'SmoTabTie'].forEach((ctor) => {
  check(`R1 the score has a ${ctor}`, has(ctor));
});

([['R2 the piano up', 1, -1], ['R3 the piano down, to the top', 1, 1], ['R4 the first staff down', 0, 1],
  ['R5 the first staff up, to the bottom', 0, -1]] as [string, number, number][]).forEach(([name, staff, direction]) => {
  const score = quietly(buildFeatureScore);
  move(score, staff, direction);
  check(`${name}: the staves have changed places`, names(score) === 'Piano,Piano,Staff 1', names(score));
  right(name, score);
  check(`${name}: the tab stave is still shown`, score.staves[2].getTabStaveForMeasure(SmoSelector.measureSelector(2, 3)) !== undefined);
  move(score, 2, -1);
  check(`${name}, and back: as before`, names(score) === names(start) && kinds(score) === kinds(start), names(score));
  right(`${name}, and back`, score);
});
[0, 1, 2].forEach((removed) => {
  const score = quietly(buildFeatureScore);
  SmoOperation.removeStaff(score, removed);
  right(`R6 staff ${removed} removed`, score);
});
{
  const score = quietly(buildFeatureScore);
  const slur = new SmoSlur({ ...SmoSlur.defaults, startSelector: SmoSelector.measureSelector(2, 1), endSelector: SmoSelector.measureSelector(2, 1) });
  slur.endSelector = slur.startSelector;
  score.staves[2].addStaffModifier(slur);
  SmoOperation.removeStaff(score, 0);
  check('R7 a slur with one selector for both ends moves once', slur.startSelector.staff === 1 && slur.endSelector.staff === 1,
    `${slur.startSelector.staff} ${slur.endSelector.staff}`);
}

// ---- one staff of the score on display, as a part ----
{
  const score = quietly(buildFeatureScore);
  move(score, 1, -1);
  [1, 2].forEach((ix) => {
    // the way the view makes the displayed staff from the stored one
    const ser = score.staves[ix].serialize({ skipMaps: false, preserveIds: true, transposeInstruments: true });
    ser.staffId = 0;
    const shown = SmoSystemStaff.deserialize(ser, true);
    shown.mapStaffFromTo(ix, 0);
    const places = [...shown.renderableModifiers, ...shown.tabStaves].map((mod) => [mod.startSelector, mod.endSelector, ...releases(mod)]).flat();
    check(`R8 staff ${ix} as a part: everything is on staff 0`, places.length > 1 && places.every((selector) => selector.staff === 0),
      places.map((selector) => selector.staff).join());
  });
}

// ---- system groups ----
const grouped = (staves: number, from: number, to: number, removed: number): string => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  for (let i = 1; i < staves; ++i) {
    const params = SmoSystemStaff.defaults;
    params.staffId = i;
    score.addStaff({ ...params, measureInstrumentMap: { 0: instruments(score.staves[0])[0] } });
  }
  const group = new SmoSystemGroup(SmoSystemGroup.defaults);
  group.startSelector.staff = from;
  group.endSelector.staff = to;
  score.systemGroups = [group];
  score.removeStaff(removed);
  return score.systemGroups.map((grp) => `${grp.startSelector.staff}-${grp.endSelector.staff}`).join();
};
check('R9 a group moves up when a staff above it is removed', grouped(4, 1, 2, 0) === '0-1', grouped(4, 1, 2, 0));
check('R9 and stays when a staff below it is removed', grouped(4, 1, 2, 3) === '1-2', grouped(4, 1, 2, 3));
check('R9 the first staff of a group removed', grouped(5, 1, 3, 1) === '1-2', grouped(5, 1, 3, 1));
check('R9 the middle staff of a group removed', grouped(5, 1, 3, 2) === '1-2', grouped(5, 1, 3, 2));
check('R9 the last staff of a group removed: it does not take in the next one', grouped(5, 1, 3, 3) === '1-2', grouped(5, 1, 3, 3));
check('R9 a group of two goes when one of them is removed', grouped(4, 1, 2, 2) === '' && grouped(4, 1, 2, 1) === '',
  `${grouped(4, 1, 2, 2)} ${grouped(4, 1, 2, 1)}`);

{
  const score = quietly(buildFeatureScore);
  const groups = () => score.systemGroups.map((grp) => `${grp.startSelector.staff}-${grp.endSelector.staff}`).join();
  check('R10 the piano has a group of its own', groups() === '1-2', groups());
  move(score, 1, -1);
  check('R10 the group goes up with the piano', groups() === '0-1', groups());
  move(score, 2, -1);
  check('R10 and down again when the first staff passes it', groups() === '1-2', groups());
  score.systemGroups[0].startSelector.staff = 0;
  move(score, 1, -1);
  check('R10 a group of both parts stays', groups() === '0-2', groups());
  score.systemGroups[0].startSelector.staff = 2;
  move(score, 2, -1);
  check('R10 a group of one staff stays with that staff', groups() === '0-0', groups());
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
