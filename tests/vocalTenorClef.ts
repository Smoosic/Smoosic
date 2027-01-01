/**
 * Headless checks for the vocal tenor clef (a treble clef with an 8 below), which most choral scores
 * use for the tenors, and for the part names in a MusicXML export.
 *
 * Run with: npm run test:vocal-tenor
 */
import { DOMParser } from '@xmldom/xmldom';
import { VexFlow, createClefNote, createStave, getVexClef, getVexNoteParameters } from '../src/common/vex';
import { Clefs, IsClef, Pitch } from '../src/smo/data/common';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoMusic } from '../src/smo/data/music';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoToXml } from '../src/smo/mxml/smoToXml';
import { XmlToSmo } from '../src/smo/mxml/xmlToSmo';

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
const clefElement = (inner: string) =>
  new DOMParser().parseFromString(`<clef>${inner}</clef>`, 'text/xml').documentElement as unknown as Element;

// Every clef the import can return has what the rest of Smoosic looks up for a clef
Object.keys(SmoMusic.clefSigns).forEach((clef) => {
  check(`C1 ${clef} is a clef`, IsClef(clef));
  check(`C1 ${clef} has a default pitch`, typeof ((SmoMeasure.defaultPitchForClef as any)[clef]) !== 'undefined');
  check(`C1 ${clef} has a ledger shift`, typeof (SmoMusic.clefLedgerShift[clef]) === 'number');
});
check('C1 and every clef can be exported', Clefs.every((clef) => typeof (SmoMusic.clefSigns[clef]) !== 'undefined'));

const imported = XmlToSmo.clefFromXml(clefElement('<sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change>'));
check('C2 a G clef an octave down is imported as the vocal tenor clef', imported === 'vocal-tenor', imported);
const treble = XmlToSmo.clefFromXml(clefElement('<sign>G</sign><line>2</line>'));
check('C2 and a plain G clef is still treble', treble === 'treble', treble);

// Middle C is on the third space of the vocal tenor clef, where C5 is in treble
const c4: Pitch = { letter: 'c', accidental: 'n', octave: 4 };
const c5: Pitch = { letter: 'c', accidental: 'n', octave: 5 };
check('C3 a note is an octave higher on the staff than in treble',
  SmoMusic.pitchToStaffLine('vocal-tenor', c4) === SmoMusic.pitchToStaffLine('treble', c5));
const back = SmoMusic.staffLineToPitch('vocal-tenor', SmoMusic.pitchToStaffLine('vocal-tenor', c4));
check('C3 and the staff line gives the pitch back', back.letter === 'c' && back.octave === 4, `${back.letter}${back.octave}`);

// VexFlow draws it as a treble clef with an 8 below
const vexLine = (clef: string, key: string) => {
  const { noteParams } = getVexNoteParameters({ isTuplet: false, measureIndex: 0, clef, stemTicks: '4', keys: [key], noteType: 'n' } as any);
  return new VF.StaveNote(noteParams).getKeyProps()[0].line;
};
check('C4 VexFlow puts the note on the same line', vexLine('vocal-tenor', 'c/4') === vexLine('treble', 'c/5'),
  `${vexLine('vocal-tenor', 'c/4')} ${vexLine('treble', 'c/5')}`);
check('C4 and leaves the other clefs alone', vexLine('bass', 'c/4') === new VF.StaveNote({ clef: 'bass', keys: ['c/4'], duration: '4' }).getKeyProps()[0].line);
check('C4 other clefs keep their name', getVexClef('alto').clef === 'alto' && getVexClef('alto').octaveShift === 0);
const drawn = (name: string, draw: () => unknown) => {
  try {
    draw();
    check(name, true);
  } catch (exc) {
    check(name, false, String(exc));
  }
};
drawn('C5 a stave can have the clef', () => createStave({
  x: 0, y: 0, staffWidth: 300, padLeft: 0, id: 's', lines: 5, forceClef: true, clef: 'vocal-tenor'
} as any));
drawn('C5 and so can a clef change', () => createClefNote('vocal-tenor'));

// The export names a part as its part info does, unless the part was never named
const staff = new SmoSystemStaff(SmoSystemStaff.defaults);
staff.measureInstrumentMap[0].instrumentName = 'piano';
[['Alto', 'Alto'], ['Staff 1', 'piano'], ['', 'piano'], ['Staff 2 Solo', 'Staff 2 Solo']].forEach(([partName, expected]) => {
  staff.partInfo.partName = partName;
  check(`P1 the part name '${partName}' is exported as '${expected}'`, SmoToXml.partName(staff) === expected, SmoToXml.partName(staff));
});

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
