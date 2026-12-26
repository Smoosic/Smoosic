/**
 * Headless checks for how selected grace notes are shown (src/render/sui/graceSelection.ts).
 * One selected grace note has the note entry caret on it and no outline.  Several are outlined
 * together, so severalGraceBox gives the box that holds them all, and nothing for fewer than two.
 *
 * It also covers where the grace note dialog goes.  A dialog opens in the middle of the page; when
 * the grace notes it is for are there, topClearOf moves it under their bar, or above it.
 *
 * Run with: npm run test:grace-selection
 */
import { severalGraceBox, boxAround, topClearOf } from '../src/render/sui/graceSelection';
import { SvgBox } from '../src/smo/data/common';

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};
const box = (x: number, y: number, width: number, height: number): SvgBox => ({ x, y, width, height });
const show = (bb: SvgBox | null) => bb === null ? 'null' : `${bb.x},${bb.y} ${bb.width}x${bb.height}`;
const is = (bb: SvgBox | null, x: number, y: number, width: number, height: number) =>
  bb !== null && bb.x === x && bb.y === y && bb.width === width && bb.height === height;

// Two eighth grace notes as they are drawn: 8 wide, 26 tall, 12 apart
const first = box(148, 100, 8, 26);
const second = box(160, 100, 8, 26);

// --- fewer than two: the caret shows the selection, there is no box ---
check('no grace note selected: no box', severalGraceBox([]) === null);
check('one grace note selected: no box', severalGraceBox([first]) === null);
check('one with a box and one not drawn yet: no box', severalGraceBox([first, null]) === null);
check('none of them drawn yet: no box', severalGraceBox([null, undefined]) === null);

// --- two or more: one box around them ---
let rv = severalGraceBox([first, second]);
check('two side by side: from the left of the first to the right of the second', is(rv, 148, 100, 20, 26), show(rv));

rv = severalGraceBox([second, first]);
check('the order they were selected in does not matter', is(rv, 148, 100, 20, 26), show(rv));

// A grace chord in the middle reaches lower, and a higher grace note starts further up
rv = severalGraceBox([first, box(160, 90, 8, 46), box(172, 96, 8, 26)]);
check('three, the middle one taller: the box takes the highest top and the lowest bottom', is(rv, 148, 90, 32, 46), show(rv));

rv = severalGraceBox([first, undefined, second]);
check('one of three not drawn yet: the box of the other two', is(rv, 148, 100, 20, 26), show(rv));

rv = severalGraceBox([first, first]);
check('the same box twice: that box', is(rv, 148, 100, 8, 26), show(rv));

// --- the boxes passed in are not changed ---
severalGraceBox([first, second]);
check('the boxes passed in are left as they were', is(first, 148, 100, 8, 26) && is(second, 160, 100, 8, 26));

// --- boxAround: the same box, but one box is enough ---
check('boxAround: no box: null', boxAround([]) === null && boxAround([null, undefined]) === null);
rv = boxAround([first]);
check('boxAround: one box: that box', is(rv, 148, 100, 8, 26), show(rv));
rv = boxAround([box(176, 96, 12, 40), first, second]);
check('boxAround: a note and its two grace notes: from the first grace note to the right of the note', is(rv, 148, 96, 40, 40), show(rv));

// --- topClearOf: the dialog as it opens, 380 by 167 in the middle of a window 1400 by 780 ---
// The score area runs from 150 (under the ribbon) to 780.  A bar's height on the page: 300 to 380.
const TOP = 150, BOTTOM = 780, GAP = 12;
const dialog = box(427, 308, 380, 167);
const show2 = (top: number | null) => top === null ? 'null' : top.toString();
let top = topClearOf(dialog, box(600, 300, 40, 80), TOP, BOTTOM, GAP);
check('the note is under the dialog: the dialog goes under the bar, with the gap', top === 392, show2(top));

top = topClearOf(dialog, box(380, 300, 40, 80), TOP, BOTTOM, GAP);
check('the note is left of the dialog: it stays', top === null, show2(top));
top = topClearOf(dialog, box(807, 300, 40, 80), TOP, BOTTOM, GAP);
check('the note starts where the dialog ends: it stays', top === null, show2(top));
top = topClearOf(dialog, box(420, 300, 40, 80), TOP, BOTTOM, GAP);
check('the note reaches a little under the dialog\'s edge: the dialog moves', top === 392, show2(top));
top = topClearOf(dialog, box(600, 480, 40, 80), TOP, BOTTOM, GAP);
check('the bar is under the dialog on the page: it stays', top === null, show2(top));
top = topClearOf(dialog, box(600, 200, 40, 108), TOP, BOTTOM, GAP);
check('the bar ends where the dialog starts: it stays', top === null, show2(top));

// a bar low on the page: no room under it
top = topClearOf(box(427, 500, 380, 167), box(600, 560, 40, 80), TOP, BOTTOM, GAP);
check('no room under the bar: the dialog goes above it, with the gap', top === 560 - 12 - 167, show2(top));
// under it the dialog would end exactly at the bottom of the area
top = topClearOf(box(427, 500, 380, 167), box(600, 521, 40, 80), TOP, BOTTOM, GAP);
check('it just fits under the bar: under', top === 613 && 613 + 167 === BOTTOM, show2(top));
// a bar that fills most of a short area: neither under nor above
top = topClearOf(box(427, 200, 380, 167), box(600, 250, 40, 300), TOP, 600, GAP);
check('room neither under nor above: it stays where it is', top === null, show2(top));
// above would run over the top of the area
top = topClearOf(box(427, 250, 380, 167), box(600, 300, 40, 400), TOP, BOTTOM, GAP);
check('above would leave the area: it stays where it is', top === null, show2(top));

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
