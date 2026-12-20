/**
 * Headless checks for what moves when a measure is added or deleted before it:
 * - the displayed score has its own copy of each slur, hairpin and so on, so that adding a measure to
 *   both scores moves each one once;
 * - an ending (volta) stays over the same measures;
 * - text brackets stay on their notes;
 * - a measure added inside a slur, hairpin and so on makes it longer;
 * - an instrument keeps its measures;
 * - a measure keeps its format;
 * - an ending is removed from every staff;
 * - changing the instrument of some measures leaves the others theirs;
 * - a renumbered measure keeps its number.
 *
 * Run with: npm run test:measure-add-delete
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoInstrument, SmoSlur, SmoTie, SmoStaffHairpin, SmoStaffTextBracket, SmoPedalMarking, StaffModifierBase,
  staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { SmoMeasureFormat, SmoVolta, measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { SmoSelection, SmoSelector } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';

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

const selector = (staff: number, measure: number, tick: number): SmoSelector => {
  const rv = SmoSelector.default;
  rv.staff = staff;
  rv.measure = measure;
  rv.tick = tick;
  return rv;
};
const buildScore = (staves: number, measures: number): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  for (let i = 1; i < staves; ++i) {
    const params = SmoSystemStaff.defaults;
    params.staffId = i;
    params.measureInstrumentMap[0] = new SmoInstrument(SmoInstrument.defaults);
    score.addStaff(params);
  }
  while (score.staves[0].measures.length < measures) {
    score.addMeasure(score.staves[0].measures.length);
  }
  return score;
};
/** The way the view makes the displayed score from the stored score */
const displayCopy = (score: SmoScore): SmoScore => SmoScore.deserialize(JSON.stringify(
  score.serialize({ skipStaves: false, useDictionary: false, preserveStaffIds: true })));

// ---- slurs and so on in the displayed score ----
const makers: Record<string, (start: SmoSelector, end: SmoSelector) => StaffModifierBase> = {
  SmoSlur: (startSelector, endSelector) => new SmoSlur({ ...SmoSlur.defaults, startSelector, endSelector }),
  SmoTie: (startSelector, endSelector) => new SmoTie({ ...SmoTie.defaults, startSelector, endSelector }),
  SmoStaffHairpin: (startSelector, endSelector) => new SmoStaffHairpin({ ...SmoStaffHairpin.defaults, startSelector, endSelector }),
  SmoStaffTextBracket: (startSelector, endSelector) => new SmoStaffTextBracket({ ...SmoStaffTextBracket.defaults, startSelector, endSelector })
};
Object.keys(makers).forEach((ctor) => {
  const store = buildScore(2, 8);
  const stored = makers[ctor](selector(1, 4, 0), selector(1, 4, 2));
  store.staves[1].addStaffModifier(stored);
  const shown = displayCopy(store);
  const staff = shown.staves[1];
  staff.renderableModifiers[0].logicalBox = { x: 1, y: 2, width: 3, height: 4 };
  for (let i = 0; i < 4; ++i) {
    staff.syncStaffModifiers(4, store.staves[1]);
  }
  const mods = staff.renderableModifiers;
  check(`M1 ${ctor}: syncing again and again does not add another one`, mods.length === 1, `${mods.length}`);
  check(`M2 ${ctor}: the displayed one is a copy, and shares nothing with the stored one`,
    mods.every((mod) => mod !== stored && mod.attrs !== stored.attrs && mod.startSelector !== stored.startSelector &&
      mod.endSelector !== stored.endSelector));
  check(`M3 ${ctor}: the copy has the id of the stored one, and its staff`,
    mods[0].attrs.id === stored.attrs.id && mods[0].associatedStaff === 1, `${mods[0].attrs.id} ${mods[0].associatedStaff}`);
  check(`M4 ${ctor}: the copy keeps where it is drawn`, mods[0].logicalBox?.width === 3);
  check(`M5 ${ctor}: the stored one is not changed`, store.staves[1].renderableModifiers.length === 1 &&
    store.staves[1].renderableModifiers[0] === stored && stored.startSelector.measure === 4 && stored.startSelector.staff === 1);
});
{
  const store = buildScore(1, 8);
  store.staves[0].addStaffModifier(makers.SmoSlur(selector(0, 4, 0), selector(0, 5, 2)));
  const shown = displayCopy(store);
  for (let i = 0; i < 4; ++i) {
    shown.staves[0].syncStaffModifiers(4, store.staves[0]);
  }
  const ends = (score: SmoScore) => score.staves[0].modifiers.map((mod) => `${mod.startSelector.measure}-${mod.endSelector.measure}`).join();
  [shown, store].forEach((score) => score.addMeasure(0));
  check('M6 a slur moves one measure when a measure is added before it', ends(store) === '5-6' && ends(shown) === '5-6', `${ends(store)} ${ends(shown)}`);
  [shown, store].forEach((score) => score.deleteMeasure(2));
  check('M7 and back when one is deleted', ends(store) === '4-5' && ends(shown) === '4-5', `${ends(store)} ${ends(shown)}`);
}
{
  // a part on display: its staff is 0, and the same staff in the stored score is 2
  const store = buildScore(3, 6);
  const slur = makers.SmoSlur(selector(2, 3, 0), selector(2, 3, 2));
  store.staves[2].addStaffModifier(slur);
  const part = buildScore(1, 6);
  part.staves[0].syncStaffModifiers(3, store.staves[2]);
  const mod = part.staves[0].modifiers[0];
  check('M8 in a part, the copy is on the staff of the part', mod?.startSelector.staff === 0 && mod?.endSelector.staff === 0 && mod?.associatedStaff === 0,
    JSON.stringify([mod?.startSelector, mod?.associatedStaff]));
  check('M8 and the stored slur is still on its own staff', slur.startSelector.staff === 2 && slur.associatedStaff === 2);
}
{
  const store = buildScore(1, 8);
  const keep = makers.SmoSlur(selector(0, 1, 0), selector(0, 1, 2));
  const gone = makers.SmoSlur(selector(0, 4, 0), selector(0, 4, 2));
  store.staves[0].addStaffModifier(keep);
  store.staves[0].addStaffModifier(gone);
  const shown = displayCopy(store);
  store.staves[0].removeStaffModifier(gone);
  const added = makers.SmoTie(selector(0, 4, 3), selector(0, 5, 0));
  store.staves[0].addStaffModifier(added);
  const untouched = shown.staves[0].modifiers[0];
  shown.staves[0].syncStaffModifiers(4, store.staves[0]);
  const ids = shown.staves[0].modifiers.map((mod) => mod.attrs.id);
  check('M9 one that was removed goes, and a new one comes', ids.length === 2 && ids.indexOf(gone.attrs.id) < 0 && ids.indexOf(added.attrs.id) >= 0, ids.join());
  check('M9 one that starts in another measure is left alone', shown.staves[0].modifiers[0] === untouched);
}

// ---- endings ----
/** 'a-b' for the measures each ending says it is over, after checking that it agrees with where it is */
const endings = (score: SmoScore, staff: number = 0): string => {
  const rv: string[] = [];
  score.staves[staff].measures.forEach((measure, index) => {
    measure.getNthEndings().forEach((ending) => {
      const agrees = ending.startBar === index && ending.startSelector?.measure === ending.startBar && ending.endSelector?.measure === ending.endBar;
      rv.push(`${ending.startBar}-${ending.endBar}${agrees ? '' : ` (in ${index}, selectors ${ending.startSelector?.measure}-${ending.endSelector?.measure})`}`);
    });
  });
  return rv.join();
};
const withEndings = (): SmoScore => {
  const score = buildScore(2, 10);
  [[4, 5, 1], [6, 6, 2]].forEach(([startBar, endBar, number]) => {
    SmoOperation.addEnding(score, new SmoVolta({ ...SmoVolta.defaults, startBar, endBar, number }));
  });
  return score;
};
const expectEndings = (name: string, change: (score: SmoScore) => void, expected: string) => {
  const score = withEndings();
  change(score);
  const found = [endings(score, 0), endings(score, 1)];
  check(name, found.every((text) => text === expected), `${found.join(' and ')}, expected ${expected}`);
};
expectEndings('E1 the endings are where they were put', () => { }, '4-5,6-6');
expectEndings('E2 a measure added before them', (score) => score.addMeasure(1), '5-6,7-7');
expectEndings('E3 a measure added just before the first one is not in it', (score) => score.addMeasure(4), '5-6,7-7');
expectEndings('E4 a measure added inside an ending makes it longer', (score) => score.addMeasure(5), '4-6,7-7');
expectEndings('E5 a measure added between two endings', (score) => score.addMeasure(6), '4-5,7-7');
expectEndings('E6 a measure added after them', (score) => score.addMeasure(7), '4-5,6-6');
expectEndings('E7 a measure added at the end', (score) => score.addMeasure(10), '4-5,6-6');
expectEndings('E8 a measure deleted before them', (score) => score.deleteMeasure(0), '3-4,5-5');
expectEndings('E9 the last measure of an ending deleted makes it shorter', (score) => score.deleteMeasure(5), '4-4,5-5');
expectEndings('E10 an ending goes with the measure it starts in', (score) => score.deleteMeasure(4), '5-5');
expectEndings('E11 a measure deleted after them', (score) => score.deleteMeasure(8), '4-5,6-6');
expectEndings('E12 several changes', (score) => {
  score.addMeasure(0);
  score.addMeasure(0);
  score.deleteMeasure(1);
  score.addMeasure(6);
}, '5-7,8-8');
{
  const score = withEndings();
  score.addMeasure(2);
  const again = displayCopy(score);
  check('E13 they are the same after a save and load', endings(again) === '5-6,7-7', endings(again));
  SmoOperation.removeEnding(score, score.staves[0].measures[5].getNthEndings()[0]);
  check('E14 an ending that has moved can still be removed', endings(score) === '7-7', endings(score));
}
{
  // an ending from a file that has no selectors
  const score = buildScore(1, 6);
  score.staves[0].measures[3].addNthEnding(new SmoVolta({ ...SmoVolta.defaults, startBar: 3, endBar: 4 }));
  score.addMeasure(0);
  const ending = score.staves[0].measures[4].getNthEndings()[0];
  check('E15 an ending without selectors moves too', ending?.startBar === 4 && ending?.endBar === 5 && ending?.startSelector === null);
}

// ---- text brackets ----
/** 'a-b' for the measures each staff modifier starts and ends in */
const spans = (mods: StaffModifierBase[]): string => mods.map((mod) => `${mod.startSelector.measure}-${mod.endSelector.measure}`).join();
const expectSpan = (name: string, ctor: string, from: number, to: number, change: (score: SmoScore) => void, expected: string) => {
  const score = buildScore(1, 8);
  const mod = makers[ctor](selector(0, from, 0), selector(0, to, 1));
  score.staves[0].addStaffModifier(mod);
  change(score);
  const found = spans(score.staves[0].renderableModifiers);
  check(name, found === expected, `${found}, expected ${expected}`);
};
expectSpan('B1 a text bracket moves when a measure is added before it', 'SmoStaffTextBracket', 4, 5, (score) => score.addMeasure(1), '5-6');
expectSpan('B2 and when one is added just before it', 'SmoStaffTextBracket', 4, 5, (score) => score.addMeasure(4), '5-6');
expectSpan('B3 it stays when a measure is added after it', 'SmoStaffTextBracket', 4, 5, (score) => score.addMeasure(6), '4-5');
expectSpan('B4 it moves when a measure is deleted before it', 'SmoStaffTextBracket', 4, 5, (score) => score.deleteMeasure(0), '3-4');
expectSpan('B5 it goes when the measure it starts in is deleted', 'SmoStaffTextBracket', 4, 5, (score) => score.deleteMeasure(4), '');
expectSpan('B6 and when the measure it ends in is deleted', 'SmoStaffTextBracket', 4, 5, (score) => score.deleteMeasure(5), '');
expectSpan('B7 it stays when a measure is deleted after it', 'SmoStaffTextBracket', 4, 5, (score) => score.deleteMeasure(7), '4-5');
{
  // the view gives both scores copies of one bracket, and a copy has the selectors of the original
  const store = buildScore(1, 8);
  const shown = displayCopy(store);
  const bracket = makers.SmoStaffTextBracket(selector(0, 4, 0), selector(0, 4, 2)) as SmoStaffTextBracket;
  [shown, store].forEach((score) => score.staves[0].addTextBracket(bracket));
  [shown, store].forEach((score) => score.addMeasure(0));
  check('B8 a bracket that was added to both scores moves once in each', spans(store.staves[0].textBrackets) === '5-5' && spans(shown.staves[0].textBrackets) === '5-5',
    `${spans(store.staves[0].textBrackets)} ${spans(shown.staves[0].textBrackets)}`);
}

// ---- measures added inside a slur, hairpin... ----
['SmoSlur', 'SmoStaffHairpin', 'SmoTie', 'SmoStaffTextBracket'].forEach((ctor) => {
  expectSpan(`S1 ${ctor}: a measure added inside it makes it longer`, ctor, 2, 5, (score) => score.addMeasure(3), '2-6');
  expectSpan(`S2 ${ctor}: also one just before the measure it ends in`, ctor, 2, 5, (score) => score.addMeasure(5), '2-6');
  expectSpan(`S3 ${ctor}: one just before the measure it starts in moves it`, ctor, 2, 5, (score) => score.addMeasure(2), '3-6');
  expectSpan(`S4 ${ctor}: one after it changes nothing`, ctor, 2, 5, (score) => score.addMeasure(6), '2-5');
  expectSpan(`S5 ${ctor}: a measure deleted inside it makes it shorter`, ctor, 2, 5, (score) => score.deleteMeasure(4), '2-4');
  expectSpan(`S6 ${ctor}: adding a measure and deleting it again changes nothing`, ctor, 2, 3, (score) => {
    score.addMeasure(3);
    score.deleteMeasure(3);
  }, '2-3');
});
{
  const score = buildScore(1, 8);
  const same = selector(0, 4, 0);
  score.staves[0].addStaffModifier(makers.SmoStaffHairpin(same, same));
  score.addMeasure(0);
  check('S7 one that starts and ends with the same selector moves once', spans(score.staves[0].modifiers) === '5-5', spans(score.staves[0].modifiers));
  check('S7 and the selector it was made with is left alone', same.measure === 4, `${same.measure}`);
}

// ---- the places in a pedal marking where the pedal is released and pressed again ----
{
  const releases = (score: SmoScore): string => (score.staves[0].modifiers[0] as SmoPedalMarking).releases.map((rr) => rr.measure).join();
  const withPedal = (): SmoScore => {
    const score = buildScore(1, 8);
    score.staves[0].addStaffModifier(new SmoPedalMarking({ ...SmoPedalMarking.defaults,
      startSelector: selector(0, 1, 0), endSelector: selector(0, 6, 1), releases: [selector(0, 2, 2), selector(0, 4, 0)] }));
    return score;
  };
  const expectReleases = (name: string, change: (score: SmoScore) => void, expected: string) => {
    const score = withPedal();
    change(score);
    check(name, releases(score) === expected, `${releases(score)}, expected ${expected}`);
  };
  expectReleases('P1 they move when a measure is added before the marking', (score) => score.addMeasure(0), '3,5');
  expectReleases('P2 the ones after a measure that is added inside it move', (score) => score.addMeasure(3), '2,5');
  expectReleases('P3 they move when a measure is deleted before the marking', (score) => score.deleteMeasure(0), '1,3');
  expectReleases('P4 one goes with its measure', (score) => score.deleteMeasure(4), '2');
  expectReleases('P5 they stay when a measure is added after the marking', (score) => score.addMeasure(7), '2,4');
  const store = withPedal();
  const part = buildScore(1, 8);
  store.staves[0].modifiers[0].startSelector.staff = 2;
  part.staves[0].syncStaffModifiers(1, store.staves[0]);
  const shown = part.staves[0].modifiers[0] as SmoPedalMarking;
  check('P6 the displayed score has them on its own staff, and its own copies', releases(part) === '2,4' && shown.releases.every((rr) => rr.staff === 0) &&
    shown.releases !== (store.staves[0].modifiers[0] as SmoPedalMarking).releases);
}

// ---- instrument changes ----
/** 8 measures: an instrument in C, and from the measures given a clarinet in Bb */
const withClarinet = (from: number, to: number): SmoScore => {
  const score = buildScore(1, 8);
  changeTo(score, from, to, clarinet());
  return score;
};
const clarinet = (): SmoInstrument => new SmoInstrument({ ...SmoInstrument.defaults, instrumentName: 'Clarinet', instrument: 'clarinet', keyOffset: 2 });
const changeTo = (score: SmoScore, from: number, to: number, instrument: SmoInstrument) => {
  const selections: SmoSelection[] = [];
  for (let i = from; i <= to; ++i) {
    selections.push(SmoSelection.measureSelection(score, 0, i)!);
  }
  SmoOperation.changeInstrument(instrument, score, selections);
};
/** 'C0-3 B4-7' for the instruments of the staff, after checking that each measure is transposed like its instrument */
const instruments = (score: SmoScore): string => {
  const staff = score.staves[0];
  const rv = SmoSystemStaff.getStaffInstrumentArray(staff.measureInstrumentMap).map((entry) => {
    const start = entry.instrument.startSelector.measure;
    return `${entry.instrument.keyOffset === 2 ? 'B' : 'C'}${start}-${entry.instrument.endSelector.measure}${start === entry.measureIndex ? '' : ` (kept at ${entry.measureIndex})`}`;
  }).join(' ');
  const wrong = staff.measures.map((measure, index) => index).filter((index) =>
    staff.measures[index].transposeIndex !== staff.getStaffInstrument(index)?.keyOffset);
  return rv + (wrong.length ? ` (measures ${wrong.join()} are transposed for another instrument)` : '');
};
const expectInstruments = (name: string, from: number, to: number, change: (score: SmoScore) => void, expected: string) => {
  const score = withClarinet(from, to);
  change(score);
  const found = instruments(score);
  const again = instruments(displayCopy(score));
  check(name, found === expected && again === expected, `${found}, after a save and load ${again}, expected ${expected}`);
};
expectInstruments('I1 the instruments are where they were put', 4, 7, () => { }, 'C0-3 B4-7');
expectInstruments('I2 a measure added before the change', 4, 7, (score) => score.addMeasure(1), 'C0-4 B5-8');
expectInstruments('I3 a measure added at the start has the first instrument', 4, 7, (score) => score.addMeasure(0), 'C0-4 B5-8');
expectInstruments('I4 a measure added at the change copies the measure after it, so it has that instrument', 4, 7, (score) => score.addMeasure(4), 'C0-3 B4-8');
expectInstruments('I5 unless it is made to copy the measure before it', 4, 7, (score) => score.addMeasure(4, 3), 'C0-4 B5-8');
expectInstruments('I6 a measure added after the change', 4, 7, (score) => score.addMeasure(6), 'C0-3 B4-8');
expectInstruments('I7 a measure added at the end', 4, 7, (score) => score.addMeasure(8), 'C0-3 B4-8');
expectInstruments('I8 a measure deleted before the change', 4, 7, (score) => score.deleteMeasure(0), 'C0-2 B3-6');
expectInstruments('I9 the measure before the change deleted', 4, 7, (score) => score.deleteMeasure(3), 'C0-2 B3-6');
expectInstruments('I10 the measure of the change deleted: the next one starts the instrument', 4, 7, (score) => score.deleteMeasure(4), 'C0-3 B4-6');
expectInstruments('I11 an instrument goes with its only measure', 7, 7, (score) => score.deleteMeasure(7), 'C0-6');
expectInstruments('I12 also at the start of the score', 1, 7, (score) => score.deleteMeasure(0), 'B0-6');
expectInstruments('I13 a second change moves too', 2, 7, (score) => {
  changeTo(score, 5, 7, new SmoInstrument(SmoInstrument.defaults));
  score.addMeasure(0);
}, 'C0-2 B3-5 C6-8');
expectInstruments('I13 an instrument goes with its only measure, between two others', 3, 7, (score) => {
  changeTo(score, 4, 7, new SmoInstrument({ ...SmoInstrument.defaults, instrumentName: 'Organ', instrument: 'organ' }));
  score.deleteMeasure(3);
}, 'C0-2 C3-6');
expectInstruments('I14 several changes', 4, 7, (score) => {
  score.addMeasure(0);
  score.addMeasure(2);
  score.deleteMeasure(1);
}, 'C0-4 B5-8');
{
  // the view gives both scores the same instrument
  const store = buildScore(1, 8);
  const shown = displayCopy(store);
  const instrument = clarinet();
  [shown, store].forEach((score) => changeTo(score, 4, 7, instrument));
  [shown, store].forEach((score) => score.addMeasure(0));
  check('I15 an instrument that is in both scores moves once', instruments(store) === 'C0-4 B5-8' && instruments(shown) === 'C0-4 B5-8', `${instruments(store)}, ${instruments(shown)}`);
}

// ---- measure formats ----
/** the measures that have a format of their own: as they are, and as they are after a save and load */
const formats = (score: SmoScore): string => {
  const read = (from: SmoScore) => from.staves[0].measures.map((measure, index) => ({ index, format: measure.format }))
    .filter((mm) => !mm.format.isDefault).map((mm) => `${mm.index}:${mm.format.padLeft}`).join();
  const now = read(score);
  const again = read(displayCopy(score));
  return now === again ? now : `${now} but ${again} after a save and load`;
};
const partFormats = (score: SmoScore): string => {
  const read = (from: SmoScore) => Object.keys(from.staves[1].partInfo.measureFormatting)
    .map((key) => `${key}:${from.staves[1].partInfo.measureFormatting[parseInt(key, 10)].padLeft}`).join();
  const now = read(score);
  const again = read(displayCopy(score));
  return now === again ? now : `${now} but ${again} after a save and load`;
};
const padding = (padLeft: number): SmoMeasureFormat => new SmoMeasureFormat({ ...SmoMeasureFormat.defaults, padLeft });
/** measures 0, 4 and 5 have a format in the score, and in the part of the second staff */
const withFormats = (): SmoScore => {
  const score = buildScore(2, 8);
  [[0, 10], [4, 14], [5, 15]].forEach(([index, pad]) => {
    SmoOperation.setMeasureFormat(score, SmoSelection.measureSelection(score, 0, index)!, padding(pad));
    score.staves[1].partInfo.measureFormatting[index] = padding(pad);
  });
  return score;
};
const expectFormats = (name: string, change: (score: SmoScore) => void, expected: string) => {
  const score = withFormats();
  change(score);
  check(name, formats(score) === expected, `${formats(score)}, expected ${expected}`);
  check(`${name} (in a part)`, partFormats(score) === expected, `${partFormats(score)}, expected ${expected}`);
};
expectFormats('F1 the formats are where they were put', () => { }, '0:10,4:14,5:15');
expectFormats('F2 a measure added before them', (score) => score.addMeasure(0), '1:10,5:14,6:15');
expectFormats('F3 a measure added between them has no format of its own', (score) => score.addMeasure(5), '0:10,4:14,6:15');
expectFormats('F4 a measure added after them', (score) => score.addMeasure(8), '0:10,4:14,5:15');
expectFormats('F5 a measure deleted before them', (score) => score.deleteMeasure(2), '0:10,3:14,4:15');
expectFormats('F6 a format goes with its measure', (score) => score.deleteMeasure(4), '0:10,4:15');
expectFormats('F7 also the first one', (score) => score.deleteMeasure(0), '3:14,4:15');
{
  // the view gives both scores the same format
  const store = buildScore(1, 8);
  const shown = displayCopy(store);
  const format = padding(14);
  [shown, store].forEach((score) => SmoOperation.setMeasureFormat(score, SmoSelection.measureSelection(score, 0, 4)!, format));
  [shown, store].forEach((score) => score.addMeasure(0));
  check('F8 a format that is in both scores moves once', formats(store) === '5:14' && formats(shown) === '5:14', `${formats(store)}, ${formats(shown)}`);
}
{
  const score = buildScore(1, 1);
  SmoOperation.setMeasureFormat(score, SmoSelection.measureSelection(score, 0, 0)!, padding(10));
  score.deleteMeasure(0);
  check('F9 the only measure is not deleted, and keeps its format', score.staves[0].measures.length === 1 && formats(score) === '0:10', formats(score));
}

// ---- removing an ending ----
{
  const score = withEndings();
  const [first] = score.staves[0].measures[4].getNthEndings();
  SmoOperation.removeEnding(score, first);
  check('R1 an ending is removed from every staff, and the other ending stays', endings(score, 0) === '6-6' && endings(score, 1) === '6-6',
    `${endings(score, 0)} and ${endings(score, 1)}`);
}
{
  const score = withEndings();
  const [first] = score.staves[1].measures[4].getNthEndings();
  SmoOperation.removeEnding(score, first);
  check('R2 also when it is picked in another staff than the first', endings(score, 0) === '6-6' && endings(score, 1) === '6-6',
    `${endings(score, 0)} and ${endings(score, 1)}`);
}
{
  const score = withEndings();
  score.addMeasure(0);
  SmoOperation.removeEnding(score, score.staves[0].measures[7].getNthEndings()[0]);
  check('R3 and after it has moved', endings(score, 0) === '5-6' && endings(score, 1) === '5-6', `${endings(score, 0)} and ${endings(score, 1)}`);
}
{
  // an ending from a file that has no selectors
  const score = withEndings();
  score.staves.forEach((staff) => staff.measures[8].addNthEnding(new SmoVolta({ ...SmoVolta.defaults, startBar: 8, endBar: 9, number: 3 })));
  const count = () => score.staves.map((staff) => staff.measures[8].getNthEndings().length).join();
  SmoOperation.removeEnding(score, score.staves[0].measures[4].getNthEndings()[0]);
  check('R4 removing an ending leaves one without selectors alone', count() === '1,1', count());
  SmoOperation.removeEnding(score, score.staves[0].measures[8].getNthEndings()[0]);
  check('R5 which can be removed too', count() === '0,0', count());
}

// ---- changing the instrument of some measures ----
expectInstruments('C1 a change in the middle: the first instrument goes on after it', 2, 4, () => { }, 'C0-1 B2-4 C5-7');
expectInstruments('C2 a change at the start', 0, 2, () => { }, 'B0-2 C3-7');
expectInstruments('C3 a change of every measure', 0, 7, () => { }, 'B0-7');
expectInstruments('C4 a second change in the middle of the first', 2, 6, (score) => {
  changeTo(score, 3, 4, new SmoInstrument({ ...SmoInstrument.defaults, instrumentName: 'Organ', instrument: 'organ' }));
}, 'C0-1 B2-2 C3-4 B5-6 C7-7');
expectInstruments('C5 a measure added before a change in the middle', 2, 4, (score) => score.addMeasure(0), 'C0-2 B3-5 C6-8');
{
  const store = buildScore(1, 8);
  const shown = displayCopy(store);
  const instrument = clarinet();
  [shown, store].forEach((score) => changeTo(score, 2, 4, instrument));
  check('C6 the same in both scores', instruments(store) === 'C0-1 B2-4 C5-7' && instruments(shown) === 'C0-1 B2-4 C5-7', `${instruments(store)}, ${instruments(shown)}`);
  const copy = new SmoInstrument(instrument);
  copy.startSelector.measure = 6;
  copy.endSelector.measure = 6;
  check('C7 a copy of an instrument has selectors of its own', instrument.startSelector.measure === 2 && instrument.endSelector.measure === 4,
    `${instrument.startSelector.measure}-${instrument.endSelector.measure}`);
}

// ---- renumbered measures ----
/** the numbers shown over the measures: in each staff, and after a save and load */
const numbers = (score: SmoScore): string => {
  const read = (from: SmoScore, staff: number) => from.staves[staff].measures.map((measure) => measure.measureNumber.displayMeasure + 1).join(' ');
  const now = read(score, 0);
  const others = [read(score, 1), read(displayCopy(score), 0), read(displayCopy(score), 1)];
  return others.every((text) => text === now) ? now : `${now} but ${others.join(' and ')} in the second staff, and after a save and load`;
};
/** 7 measures with the numbers given to some of them, loaded from a saved score or not */
const expectNumbers = (name: string, renumber: [number, number][], change: (score: SmoScore) => void, expected: string) => {
  [false, true].forEach((loaded) => {
    let score = buildScore(2, 7);
    renumber.forEach(([index, value]) => score.updateRenumberingMap(index, value - 1));
    if (loaded) {
      score = displayCopy(score);
    }
    change(score);
    check(`${name}${loaded ? ' (in a score that was loaded)' : ''}`, numbers(score) === expected, `${numbers(score)}, expected ${expected}`);
  });
};
const second: [number, number][] = [[4, 1]];
expectNumbers('N1 the numbers start again at the fifth measure', second, () => { }, '1 2 3 4 1 2 3');
expectNumbers('N2 a measure added before it', second, (score) => score.addMeasure(0), '1 2 3 4 5 1 2 3');
expectNumbers('N3 a measure added just before it goes on from the ones before', second, (score) => score.addMeasure(4), '1 2 3 4 5 1 2 3');
expectNumbers('N4 a measure added after it', second, (score) => score.addMeasure(5), '1 2 3 4 1 2 3 4');
expectNumbers('N5 a measure added at the end', second, (score) => score.addMeasure(7), '1 2 3 4 1 2 3 4');
expectNumbers('N6 the first measure deleted', second, (score) => score.deleteMeasure(0), '1 2 3 1 2 3');
expectNumbers('N7 a measure deleted before it', second, (score) => score.deleteMeasure(2), '1 2 3 1 2 3');
expectNumbers('N8 the renumbered measure deleted: the next one has its number', second, (score) => score.deleteMeasure(4), '1 2 3 4 1 2');
expectNumbers('N9 unless that has a number of its own', [[4, 1], [5, 20]], (score) => score.deleteMeasure(4), '1 2 3 4 20 21');
expectNumbers('N10 a number goes with the last measure', [[6, 50]], (score) => score.deleteMeasure(6), '1 2 3 4 5 6');
expectNumbers('N11 and does not come back', [[6, 50]], (score) => {
  score.deleteMeasure(6);
  score.addMeasure(6);
}, '1 2 3 4 5 6 7');
expectNumbers('N12 the score still starts with its number when a measure is added at the start', [[0, 0], [4, 1]], (score) => score.addMeasure(0), '0 1 2 3 4 1 2 3');
expectNumbers('N13 and when the first one is deleted', [[0, 100]], (score) => score.deleteMeasure(0), '100 101 102 103 104 105');
expectNumbers('N14 a score without renumbered measures', [], (score) => {
  score.addMeasure(0);
  score.addMeasure(3);
  score.deleteMeasure(1);
}, '1 2 3 4 5 6 7 8');

console.log(failures === 0 ? 'All checks passed' : `${failures} checks failed`);
process.exit(failures === 0 ? 0 : 1);
