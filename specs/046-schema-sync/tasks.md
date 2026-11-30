# Tasks: SMO schema sync and library update

**Input**: Design documents from `specs/046-schema-sync/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Required by the spec (FR-015): strict schema suites and an enumeration migration suite.

**Organization**: By user story. Paths are relative to `d:\github\org\` (the four repositories side by side). Every commit names its issue: SmoSchema work is (#60), Smoosic work (#61), SmoScores and Demos work (#62).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 schema, US2 Smoosic saves, US3 library, US4 Demos, US5 constitution

---

## Phase 1: Setup

- [X] T001 Confirm SmoSchema, Smoosic, SmoScores and Demos are clean and on branch `schema-sync` from an up-to-date `main`
- [X] T002 Rename the package to `smoschema` in SmoSchema/package.json: `main: index.js`, `bin: { smoschema-validate: tools/validate.js }`, `files`, `scripts.test`, dependencies `ajv` only (drop `jsonschema`, `typescript`); run `npm install` to refresh SmoSchema/package-lock.json

---

## Phase 2: Foundational (blocks the user stories)

- [X] T003 Write the validator library in SmoSchema/index.js per contracts/validator.md: `schema`, `strictSchema` (adds `unevaluatedProperties: false` to every object schema with `properties` and no `additionalProperties`/`unevaluatedProperties`), `createValidator({strict})` with `ajv/dist/2020` and `allErrors`, `validate`, `formatErrors`
- [X] T004 Rewrite SmoSchema/tools/validate.js as the CLI on top of index.js: `--strict`, several files, PASS/FAIL lines, summary, exit codes 0/1/2
- [X] T005 Add enumeration and type helpers to Smoosic/src/common/serializationHelpers.js: `serializeEnums(params, enums)`, `deserializeEnums(params, enums)`, `coerceTypes(params, defaults)`, `roundAttributes(params, names)`, `serializeFontInfo(fontInfo)`

**Checkpoint**: The validator runs; Smoosic has the helpers the class changes use.

---

## Phase 3: User Story 1 - The schema describes a saved score (P1)

**Goal**: The schema names every object and property Smoosic writes, with the types it writes, and strict mode rejects anything else.

**Independent Test**: `npm test` in SmoSchema passes the sample in both modes; a copy with an extra property passes lenient and fails strict naming the property.

- [X] T006 [US1] Rewrite SmoSchema/smoosic-schema.json from the code per data-model.md: draft 2020-12, `$id` `https://smoosic.github.io/SmoSchema/smoosic-schema.json`, flat `$defs` per class (score, metadata, fonts, preferences incl. autosave, score info, audio, layout manager/global/page layouts, measure formats, column attribute map, system groups, text groups/blocks/score text, staff, part info, instruments, all staff modifiers incl. tab staves, tab ties, pedal markings, measure, measure number, tuplet trees and recursive tuplets, all measure modifiers incl. beam preferences and rehearsal marks with `measureNumber`, note, pitch, ticks, all note modifiers incl. arpeggio, clef change, tab note, microtone, lyric with named parsers and `verticalJustify`), string enumerations, integer coordinates, `ctor` dispatch with `if`/`then` for polymorphic arrays; fix the misspelled and misplaced keywords and duplicate keys
- [X] T007 [US1] Update SmoSchema/README.md: package name, install as a dev dependency, library and CLI usage, strict mode, `$id`, file list
- [X] T008 [US1] Commit SmoSchema: validator and package (#60), schema rewrite (#60), README (#60)

**Checkpoint**: The schema is complete enough for Smoosic's suites; the sample is regenerated in T031.

---

## Phase 4: User Story 2 - Smoosic saves scores that match the schema (P1)

**Goal**: Saved files use names for enumerations, integers for coordinates, no display state; old files load and are corrected.

**Independent Test**: The default-score, every-feature and migration suites pass in strict mode.

### Dependency and helpers

- [X] T009 [US2] Add `"smoschema": "github:Smoosic/SmoSchema"` to devDependencies in Smoosic/package.json, `npm install`, and add npm scripts `test:schema-default`, `test:schema-features`, `test:schema-library`, `test:enum-migration`, `convert:library`
- [X] T010 [US2] Create Smoosic/tests/schemaHelpers.ts: find `../SmoSchema` (package name `smoschema`) or `node_modules/smoschema`, print which, register Smoosic's deserialization factories and JSZip, `validateStrict(doc)` with readable errors, `saveDocument(score)` (the archive's full-save options)
- [X] T011 [US2] Remove Smoosic/tools/smoosic-schema.json and Smoosic/tools/SMOSchema.md; point Smoosic/README.md at SmoSchema; commit (#61)

### Tests first

- [X] T012 [P] [US2] Create Smoosic/tests/schemaDefaultScore.ts: default score saved and validated strictly
- [X] T013 [P] [US2] Create Smoosic/tests/schemaFeatureScore.ts: a score built in code with every saveable feature (nested tuplet trees, tab stave/notes/ties, pedal markings, arpeggio, annotations, chords, lyrics, clef change, microtones, grace notes, beam groups, voltas, rehearsal marks incl. measure number, text brackets, hairpins, slurs, ties, part layouts and measure formats, system groups, several page layouts, plus dynamics, articulations, ornaments, barlines, repeat symbols, measure text, tempo, time and key changes, instrument change, score text, renumbering); strict validation; save/load round trip gives the same document; enumerations are strings and coordinates integers
- [X] T014 [P] [US2] Create Smoosic/tests/enumMigration.ts: a document with numeric enumerations, numeric strings and fractional offsets loads to the same objects as the named form and saves with names and integers; unknown names fall back to defaults; `fillStyle`, `activeVoice`, `logicalBox` are not saved but survive clone, paste and undo

### Implementation

- [X] T015 [P] [US2] Note modifiers in Smoosic/src/smo/data/noteModifiers.ts: `serializedEnums` and constructor conversion for SmoGraceNote, SmoLyric, SmoTabNote; round lyric and dynamic offsets; normalize lyric font info
- [X] T016 [P] [US2] Notes in Smoosic/src/smo/data/note.ts: `flagState`/`beamState` names; correct `ticks` and `stemTicks` types; stop saving `fillStyle`, derive it from `hidden`
- [X] T017 [P] [US2] Measure modifiers in Smoosic/src/smo/data/measureModifiers.ts: SmoBarline, SmoRepeatSymbol, SmoMeasureText, SmoRehearsalMark enumerations; rounding (repeat symbol, volta, measure text, tempo, measure format); fix the boolean loading in SmoMeasureFormat's constructor
- [X] T018 [P] [US2] Measures in Smoosic/src/smo/data/measure.ts: stop saving `activeVoice`; `clone`/`cloneForPasteOrUndo` keep it
- [X] T019 [P] [US2] Staff modifiers in Smoosic/src/smo/data/staffModifiers.ts: SmoStaffHairpin, SmoStaffTextBracket, SmoSlur, SmoTabTie enumerations; rounding (hairpin, slur, tie); pedal `releaseMark` saved and loaded
- [X] T020 [P] [US2] Part info in Smoosic/src/smo/data/partInfo.ts: serialize measure formats with `serialize()` and leave out default ones
- [X] T021 [P] [US2] Score modifiers and text in Smoosic/src/smo/data/scoreModifiers.ts and scoreText.ts: SmoSystemGroup and SmoTextGroup (incl. block positions) enumerations; rename `EVENT` to `EVEN`; round score text and text group offsets; normalize score text font info; leave generated ids out of `classes`
- [X] T022 [US2] Score in Smoosic/src/smo/data/score.ts: font `purpose` names in metadata, both directions
- [X] T023 [US2] Undo in Smoosic/src/smo/xform/undo.ts: keep `activeVoice` in measure, staff and score buffers
- [X] T024 [US2] Run T012–T014 and every existing suite; fix the schema (T006) or code until strict validation passes; commit enumerations (#61), integers and display state (#61), type corrections and small fixes (#61), suites (#61)

**Checkpoint**: New saves match the schema; old files load.

---

## Phase 5: User Story 3 - The library is current, complete and valid (P2)

**Goal**: Every library score is `.smz` from the current Smoosic, all linked, all links work, all validate strictly.

**Independent Test**: `npm run test:schema-library` in Smoosic passes.

- [X] T025 [US3] Create Smoosic/tools/convertLibrary.ts per contracts/converter.md; commit (#61)
- [X] T026 [US3] Create Smoosic/tests/schemaLibrary.ts: skip when ../SmoScores is missing; walk links from links/smoLibrary.json; every URL resolves to a file; every linked `.smz` validates strictly; every linked score loads
- [X] T027 [US3] Run the converter on SmoScores (every `.json` and `.smz` score); commit the new `.smz` files (#62)
- [X] T028 [US3] `git mv` every old `.json` score to SmoScores/legacy/ at its original path; commit (#62)
- [X] T029 [US3] Fix and extend SmoScores/links/*.json per contracts/library-links.md: point at `.smz`; fix the dead Bach WTC link, the tag outside its metadata and the doubled quote; add unlinked scores and MusicXML samples (incl. xml/ and MozartTrio.xml); add shows.json, lotr.json, peterpan.json with names and composers from score info; remove samples.json; commit (#62)
- [X] T030 [US3] Run T026 until it passes

---

## Phase 6: User Story 4 - Demos and checks use the new library files (P2)

**Goal**: Demos reads the converted files; pictures are unchanged.

**Independent Test**: `npm run test:demos` in Smoosic passes with existing baselines; `npm run build && npm run check` in Demos is run against the published package.

- [X] T031 [US1] Re-save SmoSchema/samples/jsonScores/invent.json with the new Smoosic; validate in both modes; commit (#60)
- [X] T032 [US4] Replace the local copies in Demos/scores/ with the converted `.smz` files; update Demos/scores/manifest.json (`file`, `source`), Demos/src/runner.ts, and Demos/scores/library/smoLibrary.json; commit (#62)
- [X] T033 [US4] Run `npm run test:demos` from Smoosic and `npm run build && npm run check` in Demos; investigate any picture change instead of updating baselines

---

## Phase 7: User Story 5 - Future features keep the schema current (P3)

- [X] T034 [US5] Add the schema rule to Principle #1 in Smoosic/.specify/memory/constitution.md; commit (#61)

---

## Phase 8: Polish and cross-cutting

- [X] T035 Update Smoosic/changes.md with the format and API changes
- [X] T036 Run `npx tsc --noEmit`, every unit suite in package.json, `npm run types`, `npm run build` in Smoosic; commit types/ and changes.md (#61)
- [X] T037 Run the SmoSchema validator on its sample in lenient and strict mode
- [X] T038 Push the four branches and open four PRs with dependencies, merge order, `Fixes` lines, small fixes found, and the lock-file note in the Smoosic PR

---

## Dependencies & Execution Order

- Setup (T001–T002) → Foundational (T003–T005) → US1 schema (T006–T008) and US2 helpers/tests (T009–T014) can overlap.
- US2 implementation (T015–T023) needs T005; T024 needs T006 and T015–T023.
- US3 needs US2 done (the converter writes with the new save code); T029 needs T027–T028.
- T031 needs US2 (sample re-saved by the new code). US4 needs US3.
- US5 is independent. Polish comes last; T038 needs every check.

## Parallel Opportunities

- T012, T013, T014 (three new suites, separate files).
- T015–T021 (one data file each).
- T003 and T005 (different repositories).

## Implementation Strategy

1. MVP is US1 plus US2: a schema and a Smoosic that saves valid files and still loads old ones.
2. Then US3 (library) using the converter, then US4 (Demos), then the constitution and polish.
3. Commit after each logical step, naming the issue.
