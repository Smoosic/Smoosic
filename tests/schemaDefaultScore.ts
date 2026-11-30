/**
 * A new default score, saved the way the app saves it, matches the SMO schema in strict mode.
 * See specs/046-schema-sync.
 *
 * Run with: npm run test:schema-default
 */
import { SmoScore } from '../src/smo/data/score';
import { Checks, schemaSource, schemaId, saveDocument, validateLenient, validateStrict } from './schemaHelpers';

console.log(`schema: ${schemaId} from ${schemaSource}`);
const checks = new Checks();

const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
const doc = saveDocument(score);
checks.strict('default score validates in strict mode', doc);
checks.check('default score validates in lenient mode', validateLenient(doc).valid);

// The same score after a save and load round trip
const reloaded = saveDocument(SmoScore.deserialize(JSON.stringify(doc)));
checks.strict('default score validates in strict mode after a save and load', reloaded);

// Strict mode is what catches a property the schema doesn't know
const extra = JSON.parse(JSON.stringify(doc));
extra.staves[0].measures[0].voices[0].notes[0].notInTheSchema = 1;
checks.check('lenient mode accepts a property the schema does not define', validateLenient(extra).valid);
const strictExtra = validateStrict(extra);
checks.check('strict mode rejects a property the schema does not define', !strictExtra.valid &&
  strictExtra.errors.some((err) => err.params?.unevaluatedProperty === 'notInTheSchema'));

checks.finish();
