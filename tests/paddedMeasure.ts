/**
 * Headless checks for a measure with left padding: making its stave draws nothing.  The measure's group
 * is not open yet then, so nothing would take the drawing off the page again.
 *
 * Run with: npm run test:padded-measure
 */
import { createStave, SmoVexStaveParams } from '../src/common/vex';

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

const drawn: string[] = [];
// Remembers every method that is called, whatever it is
const context = new Proxy({}, { get: (_, method) => () => { drawn.push(String(method)); } });
const padLeft = 20;
const params = {
  x: 10 + padLeft, y: 40, padLeft, id: 'mm', staffX: 10, staffY: 40, staffWidth: 200, forceClef: true, clef: 'treble',
  forceKey: false, key: 'C', canceledKey: null, startX: 0, adjX: 0, lines: 5, context
};
const stave = createStave(params as SmoVexStaveParams);
check('P1 making the stave of a padded measure draws nothing', drawn.length === 0, drawn.join());
check('P2 the stave starts after the padding', stave.getX() === 30, `${stave.getX()}`);
check('P2 and is as much narrower', stave.getWidth() === 180, `${stave.getWidth()}`);

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
