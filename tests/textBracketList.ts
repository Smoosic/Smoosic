/**
 * Headless checks that text brackets (crescendo, ritard, 8va... brackets) are kept in a staff's
 * `textBrackets` list, and nowhere else: when they are added (as the Lines menu does), replaced,
 * removed, saved and loaded -- including scores saved with brackets among the other modifiers.
 * See GitHub issue #50 and specs/045-dialog-regression-tests/issues.md (DLG-005).
 *
 * Run with: npm run test:text-bracket-list
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoSlur, SmoStaffTextBracket, staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';
import { SmoSelection } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';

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

const bracketsIn = (list: { ctor: string }[]) => list.filter((mm) => mm.ctor === 'SmoStaffTextBracket').length;
const describe = (staff: SmoSystemStaff) =>
  `modifiers: ${staff.modifiers.map((mm) => mm.ctor).join(',') || '-'}; textBrackets: ${staff.textBrackets.length}`;

/** a default score, with a crescendo bracket and a slur over its first two notes, added as the Lines menu does */
const scoreWithBracket = () => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  const from = SmoSelection.noteSelection(score, 0, 0, 0, 0)!;
  const to = SmoSelection.noteSelection(score, 0, 0, 0, 1)!;
  const bracket = SmoOperation.createCrescendoBracket(from, to);
  from.staff.addStaffModifier(bracket);
  const slur = new SmoSlur(SmoSlur.defaults);
  slur.startSelector = JSON.parse(JSON.stringify(from.selector));
  slur.endSelector = JSON.parse(JSON.stringify(to.selector));
  from.staff.addStaffModifier(slur);
  return { score, staff: from.staff, bracket, slur };
};

// 1. Adding a text bracket (as the Lines menu does) puts it in textBrackets only
{
  const { staff } = scoreWithBracket();
  check('added bracket is in textBrackets', staff.textBrackets.length === 1, describe(staff));
  check('added bracket is not in modifiers', bracketsIn(staff.modifiers) === 0, describe(staff));
  check('the slur stays in modifiers', staff.modifiers.length === 1 && staff.modifiers[0].ctor === 'SmoSlur', describe(staff));
  check('renderableModifiers has both', staff.renderableModifiers.length === 2, describe(staff));
}

// 2. Adding a bracket with the same endpoints replaces it, keeping the new one's id, in textBrackets
{
  const { staff, bracket } = scoreWithBracket();
  const changed = new SmoStaffTextBracket(bracket);
  changed.attrs.id = bracket.attrs.id;
  changed.superscript = 'poco';
  staff.addTextBracket(changed);
  check('replaced bracket: still one', staff.textBrackets.length === 1, describe(staff));
  check('replaced bracket: has the change', staff.textBrackets[0].superscript === 'poco');
  check('replaced bracket: keeps its id', staff.textBrackets[0].attrs.id === bracket.attrs.id);
  check('replaced bracket: not in modifiers', bracketsIn(staff.modifiers) === 0, describe(staff));
}

// 3. Removing a text bracket removes it, and leaves the other modifiers
{
  const { staff, bracket } = scoreWithBracket();
  staff.removeTextBracket(bracket);
  check('removeTextBracket removes it', staff.textBrackets.length === 0, describe(staff));
  check('removeTextBracket leaves the slur', staff.modifiers.length === 1, describe(staff));
  const again = scoreWithBracket();
  again.staff.removeStaffModifier(again.bracket);
  check('removeStaffModifier removes a bracket', again.staff.textBrackets.length === 0, describe(again.staff));
}

// 4. A staff given brackets among its other modifiers (as older code and scores did) keeps them in textBrackets
{
  const { staff } = scoreWithBracket();
  const params = SmoSystemStaff.defaults;
  params.staffId = 0;
  params.measures = staff.measures;
  params.modifiers = [...staff.renderableModifiers];
  params.textBrackets = [];
  const built = new SmoSystemStaff(params);
  check('constructor moves brackets to textBrackets', built.textBrackets.length === 1 && bracketsIn(built.modifiers) === 0, describe(built));
}

// 5. Save and load: brackets saved among the modifiers load into textBrackets, with their settings
{
  const { score, bracket } = scoreWithBracket();
  score.staves[0].textBrackets[0].superscript = 'poco';
  const saved = score.serialize({ skipStaves: false, useDictionary: false, preserveStaffIds: false });
  const savedStaff = (saved as any).staves[0];
  check('saved: brackets are written with the other modifiers', bracketsIn(savedStaff.modifiers) === 1);
  const reloaded = SmoScore.deserialize(JSON.stringify(saved));
  const staff = reloaded.staves[0];
  check('loaded: bracket in textBrackets', staff.textBrackets.length === 1, describe(staff));
  check('loaded: bracket not in modifiers', bracketsIn(staff.modifiers) === 0, describe(staff));
  check('loaded: bracket keeps its text and settings',
    staff.textBrackets[0]?.text === bracket.text && staff.textBrackets[0]?.superscript === 'poco');
  check('loaded: the slur is in modifiers', staff.modifiers.length === 1 && staff.modifiers[0].ctor === 'SmoSlur', describe(staff));
}

// 6. Copying notes copies the bracket that starts on them (getModifiersAt sees textBrackets)
{
  const { staff, bracket } = scoreWithBracket();
  const atStart = staff.getModifiersAt(bracket.startSelector);
  check('getModifiersAt finds the bracket and the slur', bracketsIn(atStart) === 1 && atStart.length === 2,
    atStart.map((mm) => mm.ctor).join(','));
}

console.log(failures === 0 ? 'All text bracket list checks passed' : `${failures} text bracket list check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
