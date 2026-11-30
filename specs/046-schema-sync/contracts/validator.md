# Contract: smoschema validator

Package `smoschema` (repository Smoosic/SmoSchema). CommonJS, no build step. Only runtime dependency: `ajv` (its draft 2020-12 build).

## Library

```js
const smoschema = require('smoschema');

smoschema.schema                              // the lenient schema object (smoosic-schema.json)
smoschema.strictSchema(s)                     // a copy of s (default: schema) that rejects undefined properties
smoschema.createValidator({ strict: false })  // → (score) => { valid: boolean, errors: object[] }
smoschema.validate(score, { strict: false })  // one-shot form of the above
smoschema.formatErrors(errors, max)           // → string[], one line per error: "<path>: <message>"
```

- `score` is the parsed score document (an object), not text.
- Errors are ajv error objects (`instancePath`, `keyword`, `message`, `params`). In strict mode an undefined property is reported with keyword `unevaluatedProperties`, and `params.unevaluatedProperty` names it.
- `createValidator` compiles once; reuse it for many scores.
- Lenient (the default) accepts any extra property. Strict accepts only properties the schema defines. Both modes check every defined property's type, enumeration and range.

## Command line

```
node tools/validate.js [--strict] <file> [<file> ...]
npx smoschema-validate [--strict] <file> [<file> ...]
```

- Prints `PASS <file>` or `FAIL <file>` with up to 20 error lines per file, then a summary: `N passed, M failed (lenient|strict)`.
- Exit code 0 when every file passes, 1 when any fails or can't be read, 2 for a usage error.
- `npm test` runs the command on every file in `samples/jsonScores`, in both modes.

## Schema document

- `$schema`: `https://json-schema.org/draft/2020-12/schema`
- `$id`: `https://smoosic.github.io/SmoSchema/smoosic-schema.json`
- Definitions are under `$defs`, named after the Smoosic classes. Each can be used on its own (for a measure or note snippet), for example `{"$ref": "https://smoosic.github.io/SmoSchema/smoosic-schema.json#/$defs/SmoMeasure"}`.
