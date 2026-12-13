/**
 * A score built in code that uses every saveable feature is saved the way the app saves it, and
 * the result matches the SMO schema in strict mode.  It also loads again to the same document, keeps
 * every feature, saves enumerations as names and coordinates as whole numbers, and leaves out display
 * state.  See specs/046-schema-sync.
 *
 * Run with: npm run test:schema-features
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoPedalMarking, SmoTabTie, SmoVibrato } from '../src/smo/data/staffModifiers';
import { SmoFingering } from '../src/smo/data/noteModifiers';
import { Checks, schemaSource, schemaId, saveDocument, walkDocument, canonicalIds } from './schemaHelpers';
import { buildFeatureScore } from './featureScore';

console.log(`schema: ${schemaId} from ${schemaSource}`);
const checks = new Checks();
const score = buildFeatureScore();

// ---------------------------------------------------------------- checks
const doc = saveDocument(score);
checks.strict('the every-feature score validates in strict mode', doc);

// every feature is in the saved document
const ctors = new Set<string>();
walkDocument(doc, (_path, key, value) => {
  if (key === 'ctor' && typeof (value) === 'string') {
    ctors.add(value);
  }
});
['SmoTupletTree', 'SmoTuplet', 'SmoGraceNote', 'SmoMicrotone', 'SmoArpeggio', 'SmoArticulation', 'SmoOrnament',
  'SmoClefChange', 'SmoLyric', 'SmoDynamicText', 'SmoBeamPreferences', 'SmoSlur', 'SmoTie', 'SmoStaffHairpin',
  'SmoStaffTextBracket', 'SmoPedalMarking', 'SmoTabStave', 'SmoTabNote', 'SmoTabTie', 'SmoBarline',
  'SmoRepeatSymbol', 'SmoVolta', 'SmoMeasureText', 'SmoRehearsalMark', 'SmoTempo', 'SmoTimeSignature',
  'SmoInstrument', 'SmoMeasureFormat', 'SmoPageLayout', 'SmoLayoutManager', 'SmoSystemGroup', 'SmoTextGroup',
  'SmoScoreText', 'SmoPartInfo', 'SmoAudioPlayerSettings', 'SmoFretText', 'SmoBend', 'SmoVibrato', 'SmoFingering'].forEach((ctor) => {
  checks.check(`saved document has ${ctor}`, ctors.has(ctor));
});
const tupletTree = doc.staves[0].measures[0].tupletTrees[0];
checks.check('a tuplet inside a tuplet is saved', tupletTree?.tuplet?.childrenTuplets?.length === 1);
const lyrics: any[] = doc.staves[0].measures[3].voices[0].notes[0].textModifiers;
// 'lyric' is the default parser, so a lyric doesn't save it
checks.check('two verses of lyrics are saved',
  lyrics.filter((ll) => ll.ctor === 'SmoLyric' && (ll.parser ?? 'lyric') === 'lyric').length === 2);
checks.check('part page layouts and measure formats are saved',
  doc.staves[1].partInfo.layoutManager.pageLayouts.length === 2 && !!doc.staves[1].partInfo.measureFormatting['2']);
checks.check('the score has two page layouts', doc.layoutManager.pageLayouts.length === 2);
checks.check('a two-staff part is saved', doc.staves[1].partInfo.stavesAfter === 1 && doc.staves[2].partInfo.stavesBefore === 1);
checks.check('measure numbers are saved', doc.staves[0].measures.every((mm: any, ix: number) => mm.measureNumber.measureIndex === ix));
checks.check('renumbered measures are saved', doc.columnAttributeMap.renumberingMap['5'] === 10);
checks.check("an instrument's enharmonic key choice is saved",
  Object.values(doc.staves[0].measureInstrumentMap).some((inst: any) => inst.enharmonicKey === true));

// enumerations are names, coordinates whole numbers, display state left out
const enumKeys = ['flagState', 'beamState', 'parser', 'verticalJustify', 'barline', 'repeatBracket', 'symbol',
  'justification', 'hairpinType', 'orientation', 'position_end', 'hammerType', 'slideType', 'leftConnector',
  'rightConnector', 'mapType', 'relativePosition', 'pagination', 'purpose', 'noteHead', 'fingerPosition', 'stringPosition'];
const integerKeys = ['translateX', 'translateY', 'xOffset', 'yOffset', 'yOffsetLine', 'yOffsetPixels', 'x', 'y',
  'musicXOffset', 'musicYOffset', 'adjustX', 'adjustY', 'xOffsetStart', 'xOffsetEnd', 'xOffsetLeft', 'xOffsetRight',
  'cp1x', 'cp1y', 'cp2x', 'cp2y', 'cp1', 'cp2', 'first_x_shift', 'last_x_shift', 'y_shift', 'customStretch', 'padLeft'];
const numericEnums: string[] = [];
const fractions: string[] = [];
const displayState: string[] = [];
walkDocument(doc, (path, key, value) => {
  // 'position' is an enumeration everywhere except in a tab note's 'positions' list
  if ((enumKeys.includes(key) || key === 'position') && typeof (value) === 'number') {
    numericEnums.push(`${path}=${value}`);
  }
  if (integerKeys.includes(key) && typeof (value) === 'number' && !Number.isInteger(value)) {
    fractions.push(`${path}=${value}`);
  }
  if (['fillStyle', 'activeVoice', 'logicalBox'].includes(key) || (key === 'enharmonicKey' && /measures/.test(path))) {
    displayState.push(path);
  }
});
checks.check('enumerations are saved as names', numericEnums.length === 0, numericEnums.slice(0, 5));
checks.check('coordinates and offsets are saved as whole numbers', fractions.length === 0, fractions.slice(0, 5));
checks.check('display state is not saved', displayState.length === 0, displayState.slice(0, 5));
checks.check('font sizes keep their fractions', doc.textGroups[0].textBlocks[0].text.fontInfo.size === 20.5
  && doc.metadata.fonts[3].size === 12.5);

// load it again: the same document, still valid
const reloaded = SmoScore.deserialize(JSON.stringify(doc));
const docAgain = saveDocument(reloaded);
checks.strict('the reloaded score validates in strict mode', docAgain);
// The first load settles a few values that the score built in code left open (an instrument's open end
// becomes the last measure, display numbers follow the renumbering, the score version).  From then on a
// save and load gives the same document.
const docThird = saveDocument(SmoScore.deserialize(JSON.stringify(docAgain)));
const secondText = canonicalIds(JSON.stringify(docAgain, null, 1));
const thirdText = canonicalIds(JSON.stringify(docThird, null, 1));
checks.check('saving and loading again gives the same document', secondText === thirdText);
checks.check('the reloaded hidden note is drawn faded in the editor', reloaded.staves[0].measures[2].voices[0].notes[3].fillStyle === SmoNote.hiddenFillStyle);
checks.check('the reloaded part keeps its measure format', reloaded.staves[1].partInfo.measureFormatting[2]?.pageBreak === true);
checks.check('the reloaded pedal marking keeps its release mark setting',
  (reloaded.staves[2].modifiers.find((mm) => mm.ctor === 'SmoPedalMarking') as SmoPedalMarking)?.releaseMark === false);
checks.check('the reloaded measure format keeps autoJustify false',
  reloaded.formattingManager!.measureFormats[4]?.autoJustify === false);
// the guitar tab features (specs/047-guitar-tab)
const tabTieKinds = (reloaded.staves[0].modifiers.filter((mm) => mm.ctor === 'SmoTabTie') as SmoTabTie[])
  .map((tie) => tie.kind).sort().join(',');
checks.check('the reloaded score keeps every kind of tab tie', tabTieKinds === 'hammerOn,pullOff,slideDown,slideUp,tap', tabTieKinds);
checks.check('the reloaded tab stave keeps the music stave hidden', reloaded.staves[0].tabStaves[0].hideMusicStave === true);
checks.check('the reloaded note keeps its fret text', reloaded.staves[0].measures[3].voices[0].notes[1].fretText?.textFor(1) === 'x');
checks.check('the reloaded note keeps its bend', reloaded.staves[0].measures[3].voices[0].notes[2].bend?.phrase.length === 2);
checks.check('the reloaded harsh vibrato is harsh',
  (reloaded.staves[0].modifiers.find((mm) => mm.ctor === 'SmoVibrato') as SmoVibrato)?.harsh === true);
// ornament accidentals and fingering (specs/049-ornaments-fingering)
const turn = reloaded.staves[0].measures[1].voices[0].notes[3].ornaments.find((oo) => oo.ornament === 'turn');
checks.check('the reloaded turn keeps its accidentals', turn?.accidentalAbove === 'b' && turn?.accidentalBelow === '##');
checks.check('the reloaded delayed trill is still delayed',
  reloaded.staves[0].measures[1].voices[0].notes[2].ornaments[0]?.offset === 'after');
const fingering = reloaded.staves[0].measures[3].voices[0].notes[1].fingering;
checks.check('the reloaded chord keeps its finger and string numbers', fingering?.entries.length === 2
  && fingering.entries[0].finger === '1' && fingering.entries[0].stringNumber === 5
  && fingering.entries[0].stringPosition === SmoFingering.positions.below
  && fingering.entries[1].finger === 'T' && fingering.entries[1].fingerPosition === SmoFingering.positions.left);
// editable grace notes (specs/048-grace-note-editing)
const savedGrace: any[] = doc.staves[0].measures[1].voices[0].notes[2].graceNotes;
checks.check('grace note beam states are saved by name',
  savedGrace[0].beamState === 'secondary' && savedGrace[1].beamState === 'end' && !('beamState' in savedGrace[2]), savedGrace);
checks.check('grace notes no longer save endBeam', !JSON.stringify(doc).includes('endBeam'));
const reloadedGrace = reloaded.staves[0].measures[1].voices[0].notes[2].graceNotes;
checks.check('the reloaded grace notes keep the chord, the dots and the beam break',
  reloadedGrace[0].pitches.length === 2 && reloadedGrace[1].dots === 1 && reloadedGrace[3].tickCount() === 3072 &&
  reloadedGrace[1].beamState === 2);
const graceSlurs = reloaded.staves[0].modifiers.filter((mm) => mm.ctor === 'SmoSlur' &&
  (mm.startSelector.pitches.length === 1 || mm.endSelector.pitches.length === 1))
  .map((mm) => `${mm.startSelector.tick}[${mm.startSelector.pitches.join()}]-${mm.endSelector.tick}[${mm.endSelector.pitches.join()}]`)
  .sort().join(' ');
checks.check('the reloaded slurs start and end on the same grace notes', graceSlurs === '1[]-2[0] 2[0]-2[3] 2[2]-2[]', graceSlurs);

checks.finish();
