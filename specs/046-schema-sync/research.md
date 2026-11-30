# Research: SMO schema sync and library update

The settled decisions are on issue #59 and recorded in the spec's Clarifications. This file records how they are carried out, and the choices #59 left open.

## Method

An inventory script loaded the default score and all 57 library scores (50 `.json`, 7 `.smz`), saved each one the way the app saves (`serialize` with `useDictionary: false`), and recorded every object's properties with the JSON types and sample values seen. Every `serialize`/constructor pair in `src/smo/data` was read alongside it. Findings that drive the design:

- Numeric enumerations are written by 15 classes (barlines, repeat symbols, measure text, rehearsal mark position, hairpins, text brackets, slurs, tab notes, tab ties, system groups, text groups and their blocks, notes, grace notes, lyrics, score fonts).
- Numbers stored as strings survive a save: note `ticks.numerator` ("2048") and slur `position`/`position_end` ("1").
- Fractional offsets are saved: lyric `translateX/Y` (e.g. -57.919999…), score text `x/y`, page margins and sizes.
- `SmoPartInfo.serialize` writes the live `SmoMeasureFormat` objects, so `attrs` and `logicalBox` leak into files; `fillStyle` and `activeVoice` are written by notes and measures.
- Lyric and text `fontInfo` sometimes carries `name`, `purpose`, `custom` and `pointSize`, copied from a score font (`FontPurpose`); the renderer uses only `family`, `size`, `weight` and `style`.
- `SmoScoreText.classes` collects a new generated id on every load (`"score-text auto305024 auto305026 auto61"`), so it grows with every save.
- `SmoPedalMarking.parameterArray` names `endMark`, but the field is `releaseMark`, so a pedal's release mark is never saved.
- `SmoMeasureFormat`'s constructor uses `value ? value : default`, so `false` for a setting whose default is `true` (`autoJustify`, `padAllInSystem`) can't be loaded. The library only contains `true` for these, so fixing it changes no existing score.
- `SmoTextGroup.paginations` spells EVEN as `EVENT`.

## Decisions

### D1. Enumeration names are the keys of the code's own maps
- **Decision**: The saved string is the key of the static map the class already uses, verbatim (`SmoBarline.barlines` → `"endRepeat"`, `SmoStaffHairpin.types` → `"CRESCENDO"`, `SmoTabNote.flagStates` → `"Down"`). The one exception is `EVENT`, renamed to `EVEN` in the code because it is a typo; nothing ever saved the name.
- **Rationale**: "Use the current code names." There is one source for each name, and anyone reading the code can find it.
- **Alternatives**: A single naming style (camelCase everywhere) would need a second table per class and doesn't match the code.

### D2. Objects keep numbers in memory; conversion happens at the save/load boundary
- **Decision**: Each class with enumerations declares `static get serializedEnums()` (property → map). `serialize()` turns numbers into names. The constructor turns names, and numeric strings, back into numbers before merging parameters. A value that isn't a known name or number is dropped, so the default applies.
- **Rationale**: Every path that loads (file, library, browser storage, autosave, undo, copy/paste, clone) goes through a constructor, so old numeric files keep loading and nothing in the renderer, MusicXML or MIDI code changes. API stays the same.
- **Alternatives**: Storing strings in memory would touch hundreds of comparisons in the renderer and UI. A one-time JSON transform in `SmoScore.deserialize` would miss undo, paste and partial deserialization.

### D3. Wrongly typed values are corrected in constructors
- **Decision**: A helper `smoSerialize.coerceTypes(params, defaults)` converts strings to numbers or booleans where the class default is a number or boolean, and drops values that can't be converted. Nested structures that have no defaults (`ticks`, selectors) get explicit calls. The strict library test finds anything missed.
- **Alternatives**: A global walk keyed on property names would misfire on properties that really are strings in other objects.

### D4. Integers for coordinates and offsets, rounded on save
- **Decision**: `serialize()` rounds XY coordinates and offsets: lyric `translateX/Y`, dynamic offsets, score text `x/y`, text group `musicXOffset/musicYOffset`, measure text `adjustX/Y`, repeat symbol, volta, tempo and hairpin offsets, slur offsets and control points, tie shifts and control points, measure format `customStretch/padLeft`. Values in memory are not rounded.
- **Effect on the Demos pictures** (found while running the checks): the view copies a score by serializing it, so the rounding applies as soon as a score is opened. In 7 of the 8 reference scores the title or composer text had fractional positions and moves by under half a pixel, changing 65–407 pixels per page. Smoosic `main`, and this branch with only score text rounding turned off, match all the old baselines, so this is the only change. The maintainer approved new baselines for those 7 scores.
- **Not integers** (a decision #59 did not cover): page width and height, margins and gaps, and other lengths and scales stay decimals. They are sizes, not positions, and A4 and millimeter margins are not whole pixels.

### D5. Display state is not saved; copy, paste and undo restore it separately
- `fillStyle`: the only producer is `makeHidden`, so the note constructor derives it from `hidden`. Clone and paste keep it with no other change.
- `activeVoice`: `UndoBuffer` adds it to its own measure buffers, and puts it back on staff and score buffers; `SmoMeasure.clone` and `cloneForPasteOrUndo` copy it. The undo buffer is not a file, so this doesn't touch the format.
- `logicalBox` (and `attrs`) in part measure formats: `SmoPartInfo.serialize` now calls `SmoMeasureFormat.serialize()` and leaves out formats that are all defaults. A missing entry already means "default" when the part is shown.

### D6. Font information is normalized on save
- **Decision**: Lyric, score text and measure text `fontInfo` save only `family`, `size` (decimal), `weight` and `style`; a legacy `pointSize` fills `size` when `size` is missing. Score fonts (`metadata.fonts`) are `FontPurpose` objects and keep `name`, `purpose` (a string), `family`, `size` and `custom`.

### D7. Classes that save every value today keep doing so
- **Decision**: Preferences, the global layout, score fonts and score info are written in full today. "Defaults are not saved" is applied as: the schema documents each default and requires nothing that has one, and classes that already leave defaults out keep doing so. Rewriting the full-object writers is out of scope, because their constructors read some fields without fallbacks.

### D8. Schema layout
- **Decision**: One file, `smoosic-schema.json`, draft 2020-12, with flat `$defs` named after the classes (`SmoNote`, `SmoBarline`, …) instead of the old nested `definitions/<group>/<name>` pointers. Polymorphic arrays (note text modifiers, measure modifiers, staff modifiers) dispatch on `ctor` with `if`/`then`, so an error names the right class. Duplicate JSON keys (several `description` keys in one object) and the misspelled `$rer`, `$required` and `additionaProperties` are fixed.
- **Rationale**: draft 2020-12 uses `$defs`. ajv resolves flat names reliably and reports clear paths. Flat names match the code's class names.

### D9. Strict mode is derived from the lenient schema
- **Decision**: The library makes the strict schema at load time: a copy where each object schema with `properties` and no `additionalProperties` gets `unevaluatedProperties: false`. Maps (`measureInstrumentMap`, `columnAttributeMap.*`, `renumberingMap`, part `measureFormatting`) declare `additionalProperties` and keep it. `unevaluatedProperties` (not `additionalProperties`) is used so properties accepted through `if`/`then` and `$ref` count as defined.
- **Alternatives**: A second hand-written strict file would drift from the lenient one.

### D10. Validator is a small CommonJS package with no build step
- **Decision**: `index.js` exports `schema`, `strictSchema(schema)`, `createValidator({ strict })` and `validate(score, { strict })` → `{ valid, errors }`, using `ajv/dist/2020` with `allErrors`. `tools/validate.js` (also the `smoschema-validate` bin) takes `--strict` and one or more files. Package name `smoschema`; dependencies are only `ajv`. The unused `jsonschema` and `typescript` dependencies are removed.
- **Rationale**: Smoosic's tests can `require` it from `../SmoSchema` or `node_modules/smoschema` with no compile step.

### D11. Schema location in Smoosic tests
- **Decision**: `tests/schemaHelpers.ts` resolves `../SmoSchema` (beside the Smoosic checkout) when its `package.json` names `smoschema`, else `require.resolve('smoschema')`. Each suite prints which copy it used.

### D12. Converter
- **Decision**: `tools/convertLibrary.ts`, run as `npm run convert:library -- <files or folders>`. For each `.json` or `.smz` score it calls `SmoScoreArchive.load` and `SmoScoreArchive.pack`, the same calls the app's open and save use, and writes `<name>.smz` beside the source. It skips `links/`, `legacy/` and `node_modules/`, and reports every file it converted or couldn't read. Moving the old files to `legacy/` is done with `git mv` in SmoScores so history follows them.

### D13. Demos and the published package
- **Constraint found**: Demos' `npm run check` builds against the published Smoosic (2.0.5 installed). That version reads enumerations as numbers only. New library files with string enumerations will draw correctly there only once a Smoosic release with #61 is published. `npm run test:demos` in Smoosic (`check:local`) runs the same checks against this checkout and must pass with unchanged pictures. Both are run, and the results are reported as they are.

### D14. Library link files
- **Decision**: `links/shows.json` links two section files, `links/lotr.json` and `links/peterpan.json`, because the library dialog expands a folder by its URL and can't open an inline section. Names and composers come from each `.smz` score's `scoreInfo` (title, composer). Scores added to existing lists take their names from their score info too. Each folder's scores go in that folder's list (`hymns/` → `hymns.json`, and so on). MusicXML files at the root, in `xml/` and in `cp/` go in `musicxml.json` (the `cp/` files stay in their own Charlie Parker list, which is already reachable). `samples.json` is deleted.
