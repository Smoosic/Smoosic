/**
 * Scores saved before this change still load: enumerations saved as numbers, numbers saved as text,
 * fractional offsets and display state.  They load to the same score as the current form, and save
 * again in the current form.  Display state that is no longer saved survives clone, paste and undo.
 * See specs/046-schema-sync.
 *
 * Run with: npm run test:enum-migration
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoBarline, SmoRepeatSymbol, SmoMeasureText, SmoRehearsalMark } from '../src/smo/data/measureModifiers';
import { SmoGraceNote, SmoLyric, SmoTabNote } from '../src/smo/data/noteModifiers';
import { SmoStaffHairpin, SmoStaffTextBracket, SmoSlur, SmoTabTie } from '../src/smo/data/staffModifiers';
import { SmoSystemGroup } from '../src/smo/data/scoreModifiers';
import { SmoTextGroup } from '../src/smo/data/scoreText';
import { UndoBuffer } from '../src/smo/xform/undo';
import { Checks, schemaSource, schemaId, saveDocument, walkDocument, canonicalIds, validateStrict, formatErrors } from './schemaHelpers';
import { buildFeatureScore } from './featureScore';

console.log(`schema: ${schemaId} from ${schemaSource}`);
const checks = new Checks();

/** The enumerations of each class, as the code defines them */
const enumsByCtor: Record<string, Record<string, Record<string, number>>> = {
  SmoNote: SmoNote.serializedEnums,
  SmoGraceNote: SmoGraceNote.serializedEnums,
  SmoLyric: SmoLyric.serializedEnums,
  SmoTabNote: SmoTabNote.serializedEnums,
  SmoBarline: SmoBarline.serializedEnums,
  SmoRepeatSymbol: SmoRepeatSymbol.serializedEnums,
  SmoMeasureText: SmoMeasureText.serializedEnums,
  SmoRehearsalMark: SmoRehearsalMark.serializedEnums,
  SmoStaffHairpin: SmoStaffHairpin.serializedEnums,
  SmoStaffTextBracket: SmoStaffTextBracket.serializedEnums,
  SmoSlur: SmoSlur.serializedEnums,
  SmoTabTie: SmoTabTie.serializedEnums,
  SmoSystemGroup: SmoSystemGroup.serializedEnums,
  SmoTextGroup: SmoTextGroup.serializedEnums
};
/** Turn every enumeration name in a saved document back into the number older versions saved */
const toNumbers = (doc: any): number => {
  let count = 0;
  const convert = (obj: any, enums: Record<string, Record<string, number>>) => {
    Object.keys(enums).forEach((attr) => {
      if (typeof (obj[attr]) === 'string' && typeof (enums[attr][obj[attr]]) === 'number') {
        obj[attr] = enums[attr][obj[attr]];
        count += 1;
      }
    });
  };
  const visit = (value: any) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value !== null && typeof (value) === 'object') {
      if (typeof (value.ctor) === 'string' && enumsByCtor[value.ctor]) {
        convert(value, enumsByCtor[value.ctor]);
      }
      if (value.ctor === 'SmoTextGroup' && Array.isArray(value.textBlocks)) {
        value.textBlocks.forEach((block: any) => convert(block, SmoTextGroup.blockSerializedEnums));
      }
      Object.keys(value).forEach((key) => visit(value[key]));
    }
  };
  visit(doc);
  doc.metadata.fonts.forEach((font: any) => convert(font, SmoScore.fontSerializedEnums));
  return count;
}
const withoutVersion = (doc: any): string => {
  const copy = JSON.parse(JSON.stringify(doc));
  delete copy.metadata.scoreInfo.version;
  return canonicalIds(JSON.stringify(copy, null, 1));
}
const load = (doc: any): SmoScore => SmoScore.deserialize(JSON.stringify(doc));

// The every-feature score, settled by one save and load, in the current form
const current = saveDocument(load(saveDocument(buildFeatureScore())));
const expected = withoutVersion(saveDocument(load(current)));

// --- old numeric enumerations
const numeric = JSON.parse(JSON.stringify(current));
const converted = toNumbers(numeric);
checks.check(`the old form has numeric enumerations (${converted} of them)`, converted > 30);
const fromNumeric = saveDocument(load(numeric));
checks.check('a score with numeric enumerations loads to the same score', withoutVersion(fromNumeric) === expected);
checks.strict('a score with numeric enumerations saves in the current form, valid in strict mode', fromNumeric);

// --- numbers stored as text, fractional offsets and display state, as some older scores have
const messy = JSON.parse(JSON.stringify(numeric));
const firstNote = messy.staves[0].measures[0].voices[0].notes[0];  // a tuplet note, which saves its ticks
firstNote.ticks.numerator = String(firstNote.ticks.numerator);
firstNote.fillStyle = '#aaaaaa7f';
const slurJson = messy.staves[0].modifiers.find((mm: any) => mm.ctor === 'SmoSlur' && mm.startSelector.measure === 4);
// the same position, as text, the way some older scores have it (AUTO is the default, so it may not be there)
const slurPosition = typeof (slurJson.position) === 'number' ? slurJson.position : SmoSlur.positions.AUTO;
slurJson.position = String(slurPosition);
slurJson.cp1y = slurJson.cp1y + 0.3;
messy.staves[0].measures[2].activeVoice = 0;
messy.staves[1].partInfo.measureFormatting['2'].logicalBox = null;
messy.staves[1].partInfo.measureFormatting['2'].attrs = { id: 'smo1', type: 'SmoMeasureFormat' };
const lyricJson = messy.staves[0].measures[3].voices[0].notes[0].textModifiers[0];
lyricJson.translateX = lyricJson.translateX + 0.25;
// an old lyric font, copied from the score's font list, with pointSize instead of size
lyricJson.fontInfo = { family: 'times', pointSize: 12, purpose: 4, name: 'lyrics', custom: false, style: 'normal', weight: 'normal' };
const fromMessy = saveDocument(load(messy));
const slurOut = fromMessy.staves[0].modifiers.find((mm: any) => mm.ctor === 'SmoSlur' && mm.startSelector.measure === 4);
checks.check('a number saved as text loads as a number', fromMessy.staves[0].measures[0].voices[0].notes[0].ticks.numerator === Number(firstNote.ticks.numerator));
const slurCurrent = current.staves[0].modifiers.find((mm: any) => mm.ctor === 'SmoSlur' && mm.startSelector.measure === 4);
checks.check('an enumeration saved as text loads by its number', slurOut.position === slurCurrent.position
  && (load(messy).staves[0].modifiers.find((mm) => mm.ctor === 'SmoSlur' && mm.startSelector.measure === 4) as SmoSlur).position === slurPosition);
checks.check('fractional offsets are saved as whole numbers', slurOut.cp1y === Math.round(slurJson.cp1y));
checks.check('the old display state and extra font properties are not saved again', withoutVersion(fromMessy) === expected);
checks.strict('a messy older score saves valid in strict mode', fromMessy);

// --- names and numbers that don't mean anything fall back to the defaults
const unknown = JSON.parse(JSON.stringify(current));
const unknownSlur = unknown.staves[0].modifiers.find((mm: any) => mm.ctor === 'SmoSlur' && mm.startSelector.measure === 4);
unknownSlur.orientation = 'sideways';
const unknownBarline = unknown.staves[0].measures[3].modifiers.find((mm: any) => mm.ctor === 'SmoBarline');
unknownBarline.barline = 'fancyBar';
let loadedUnknown: SmoScore | null = null;
try {
  loadedUnknown = load(unknown);
} catch (e) {
  loadedUnknown = null;
}
checks.check('a score with an unknown enumeration name loads', loadedUnknown !== null);
if (loadedUnknown) {
  const slur = loadedUnknown.staves[0].modifiers.find((mm) => mm.ctor === 'SmoSlur' && mm.startSelector.measure === 4) as SmoSlur;
  checks.check('an unknown name falls back to the default', slur.orientation === SmoSlur.defaults.orientation);
  const result = validateStrict(saveDocument(loadedUnknown));
  checks.check('and the score saves valid in strict mode', result.valid, formatErrors(result.errors));
}

// --- every enumeration in the current form is a name, everywhere
const numbers: string[] = [];
walkDocument(current, (path, key, value) => {
  const enumKeys = ['flagState', 'beamState', 'parser', 'verticalJustify', 'barline', 'repeatBracket', 'symbol',
    'justification', 'hairpinType', 'orientation', 'position', 'position_end', 'hammerType', 'slideType',
    'leftConnector', 'rightConnector', 'mapType', 'relativePosition', 'pagination', 'purpose'];
  if (enumKeys.includes(key) && typeof (value) === 'number') {
    numbers.push(`${path}=${value}`);
  }
});
checks.check('no enumeration is saved as a number', numbers.length === 0, numbers.slice(0, 5));

// --- display state survives clone, paste and undo even though files don't keep it
{
  const score = load(current);
  const note = score.staves[0].measures[0].voices[0].notes[1];
  note.fillStyle = '#ff000080';
  checks.check('clone keeps a note\'s fill', SmoNote.clone(note).fillStyle === '#ff000080');
  const measure = score.staves[1].measures[4];
  measure.activeVoice = 1;
  checks.check('clone keeps a measure\'s active voice', SmoMeasure.clone(measure).activeVoice === 1);
  checks.check('paste keeps a measure\'s active voice', SmoMeasure.cloneForPasteOrUndo(measure).activeVoice === 1);
  checks.check('a measure undo buffer keeps the active voice',
    SmoMeasure.deserialize(UndoBuffer.serializeMeasure(measure)).activeVoice === 1);
  const staffJson: any = score.staves[1].serialize({ skipMaps: false, preserveIds: true, transposeInstruments: false });
  UndoBuffer.addDisplayState(score.staves[1], staffJson);
  checks.check('a staff undo buffer keeps the active voice',
    SmoSystemStaff.deserialize(staffJson, true).measures[4].activeVoice === 1);
  const scoreJson: any = score.serialize();
  UndoBuffer.addDisplayState(score, scoreJson);
  checks.check('a score undo buffer keeps the active voice',
    SmoScore.deserialize(JSON.stringify(scoreJson)).staves[1].measures[4].activeVoice === 1);
  checks.check('but a saved score does not', !JSON.stringify(saveDocument(score)).includes('activeVoice'));
}

checks.finish();
