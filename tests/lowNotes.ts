/**
 * Headless checks for notes in octave 0 and below: their octave is kept when they are converted for
 * VexFlow, so their stems and beams have a place on the page.
 *
 * Run with: npm run test:low-notes
 */
import { VexFlow } from '../src/common/vex';
import { Pitch, PitchLetter } from '../src/smo/data/common';
import { SmoMusic } from '../src/smo/data/music';

const VF = VexFlow;
let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};
const pitches = (letters: string, octave: number): Pitch[] =>
  letters.split('').map((letter) => ({ letter: letter as PitchLetter, accidental: 'n', octave }));

[-1, 0, 1, 4].forEach((octave) => {
  const keys = SmoMusic.smoPitchesToVexKeys(pitches('b', octave), 0, null);
  check(`L1 the octave ${octave} is in the key`, keys[0] === `bn/${octave}`, keys[0]);
  const withHead = SmoMusic.smoPitchesToVexKeys(pitches('b', octave), 0, 'X2');
  check(`L1 the octave ${octave} is in the key with a note head`, withHead[0] === `bn/${octave}/X2`, withHead[0]);
  const back = SmoMusic.vexToSmoPitch(keys[0]);
  check(`L2 and the same octave comes back`, back.octave === octave, `${back.octave}`);
});
{
  const key = SmoMusic.pitchToVexKey({ letter: 'f', accidental: '#' } as Pitch);
  check('L3 a pitch without an octave gives a key without one', key === 'f#', key);
}
// Transposing a key signature goes through the lowest octave, and has no octave in the end
check('L4 key signatures have no octave', SmoMusic.vexKeySigWithOffset('c', 2) === 'd' && SmoMusic.vexKeySigWithOffset('f', -2) === 'eb',
  `${SmoMusic.vexKeySigWithOffset('c', 2)} ${SmoMusic.vexKeySigWithOffset('f', -2)}`);

// as typed in the bass: each bar goes on down from the one before
[1, 0, -1].forEach((octave) => {
  const stave = new VF.Stave(0, 0, 500);
  const notes = SmoMusic.smoPitchesToVexKeys(pitches('bagf', octave), 0, 'n').map((key) =>
    new VF.StaveNote({ clef: 'bass', keys: [key], duration: '8', autoStem: true }));
  const beam = new VF.Beam(notes);
  const voice = new VF.Voice({ numBeats: 4, beatValue: 4 }).setStrict(false).addTickables(notes);
  new VF.Formatter().joinVoices([voice]).format([voice], 400);
  notes.forEach((note) => note.setStave(stave));
  beam.postFormat();
  const heights = notes.map((note) => note.getStem()!.getHeight());
  check(`L5 octave ${octave}: the stems of a beam have a length`, heights.every((height) => Number.isFinite(height) && height > 0), heights.join());
  const ys = notes.map((note) => note.getYs()[0]);
  check(`L5 octave ${octave}: and the notes go down`, ys.every((y, ix) => ix === 0 || y > ys[ix - 1]), ys.join());
});

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
