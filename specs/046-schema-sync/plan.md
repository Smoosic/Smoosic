# Implementation Plan: SMO schema sync and library update

**Branch**: `schema-sync` (SmoSchema, Smoosic, SmoScores, Demos) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/046-schema-sync/spec.md` (issues #59, #60, #61, #62)

## Summary

Make the SMO schema describe exactly what Smoosic saves, make Smoosic save only that, and bring the score library up to date. The schema in SmoSchema is rewritten from the current code (flat `$defs` per class, string enumerations, integer coordinates), gains a strict mode derived at load time, and gets an ajv 2020-12 validator usable as a library and a command. Smoosic converts enumerations to names at the save/load boundary, so objects in memory are unchanged and old files keep loading; it rounds coordinates, stops writing display state, corrects wrongly typed values in constructors, and gets strict schema suites plus a converter. The library is re-saved as `.smz` with the converter, old files move to `legacy/`, link files are fixed and extended, and Demos uses the new files.

## Technical Context

**Language/Version**: TypeScript 5.9 (Smoosic, Demos); JavaScript, CommonJS on Node 18+ (SmoSchema)

**Primary Dependencies**: ajv 8 (`ajv/dist/2020`) in SmoSchema; Smoosic adds `smoschema` (`github:Smoosic/SmoSchema`) as a dev dependency; JSZip, already vendored in Smoosic, for `.smz`

**Storage**: Score files: `.smz` (zip with `score.json`) and plain `.json`; browser localStorage and autosave hold the same documents

**Testing**: ts-node unit suites in `Smoosic/tests` (one npm script each); SmoSchema `npm test` (CLI on the sample, both modes); Demos Playwright checks (pages, logic, dialogs, visual)

**Target Platform**: Browser app and library (Smoosic); Node for tests and tools

**Project Type**: Four related repositories: a schema package, a library/application, a data repository, a demo/check project

**Performance Goals**: The library suite validates ~60 scores; target under 2 minutes. Serialization changes add only constant work per object.

**Constraints**: Old scores (numeric enumerations, wrong types) must load. Demos pictures must not change. The renderer, MusicXML and MIDI code keep reading numbers. No change to how objects look in memory (API stability).

**Scale/Scope**: About 40 serialized classes, 30 enumerated properties, 57 library scores, 12 link files.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| #1 Serialization: scores, measures and notes serialize and deserialize, including legacy scores | Enumerations convert in constructors, so every load path reads both numbers and names; a migration suite loads old numeric files; library suite round-trips all 57 scores. Principle #1 gains the schema rule (FR-017). | Pass |
| #2 Editing and transformation logic is regression tested | Copy/paste, clone and undo keep display state (D5); existing suites (voice copy/paste, paste special, undo-based suites) must pass unchanged. | Pass |
| #3 Rendering performance | No renderer change. Serialization is not on the render path. | Pass |
| #4 Logical dependencies: smo classes free of UI | Enumeration and coercion helpers live in `src/common/serializationHelpers.js` and the smo classes; the converter and tests use only smo and fileio code, no UI. | Pass |
| Ecosystem: schema in SmoSchema, checks in Demos | Schema moves to SmoSchema only; visual checks stay in Demos. | Pass |

Post-design re-check: still passes. The design adds no new project inside Smoosic and no UI dependency in `src/smo`.

## Project Structure

### Documentation (this feature)

```text
specs/046-schema-sync/
├── spec.md
├── plan.md              # this file
├── research.md          # decisions D1–D14
├── data-model.md        # saved document, enumerations, integers, corrections
├── quickstart.md        # how to check each part
├── contracts/
│   ├── validator.md     # smoschema library and CLI
│   ├── converter.md     # convert:library
│   └── library-links.md # SmoScores link files
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code

```text
SmoSchema/
├── smoosic-schema.json          # rewritten: $defs per class, strings for enums, integers for coordinates
├── index.js                     # new: schema, strictSchema, createValidator, validate, formatErrors
├── tools/validate.js            # CLI on top of index.js (--strict); bin smoschema-validate
├── samples/jsonScores/invent.json   # re-saved by the new Smoosic
├── package.json                 # name smoschema, main index.js, deps: ajv only, test script
└── README.md

Smoosic/
├── src/common/serializationHelpers.js   # enum and type-coercion helpers
├── src/smo/data/*.ts                    # serializedEnums, rounding, constructors, fixes
├── src/smo/xform/undo.ts                # keep activeVoice in undo buffers
├── tools/convertLibrary.ts              # converter (new)
├── tools/smoosic-schema.json, tools/SMOSchema.md   # removed
├── tests/schemaHelpers.ts               # finds SmoSchema, validates, walks library links (new)
├── tests/schemaDefaultScore.ts          # new suites
├── tests/schemaFeatureScore.ts
├── tests/schemaLibrary.ts
├── tests/enumMigration.ts
├── .specify/memory/constitution.md      # Principle #1 schema rule
├── changes.md, README.md, package.json, types/
└── specs/046-schema-sync/

SmoScores/
├── <folders>/*.smz              # converted scores, beside where the .json was
├── legacy/<same paths>/*.json   # old scores, moved with git mv
└── links/*.json                 # fixed and extended; shows.json, lotr.json, peterpan.json new; samples.json removed

Demos/
├── scores/**                    # local copies replaced by the converted .smz files
├── scores/manifest.json, scores/library/smoLibrary.json
└── src/runner.ts
```

**Structure Decision**: Work stays in the four existing repositories; no new packages. Smoosic code changes are confined to `src/smo/data`, `src/common/serializationHelpers.js`, `src/smo/xform/undo.ts` and new files in `tools/` and `tests/`.

## Phases and commits

Order and commit boundaries (one commit per logical step, each naming its issue):

1. **SmoSchema (#60)**: package rename and validator (ajv 2020, library and CLI, strict); schema rewrite; README; sample score re-saved (after Smoosic step 2c can produce it).
2. **Smoosic (#61)**:
   a. dev dependency and test helpers; remove `tools/` schema copy; README points at SmoSchema
   b. enumeration helpers and per-class `serializedEnums`
   c. integers on save, font info and classes cleanup, display state removed (with copy/paste and undo fixes), wrong-type correction, small fixes (pedal `releaseMark`, measure format booleans, `EVEN`)
   d. strict schema suites and the migration suite
   e. converter
   f. constitution, `changes.md`, `types/`
3. **SmoScores and Demos (#62)**: convert; move old files to `legacy/`; link files; Demos copies, manifest, runner and library copy.

## Risks

- **Demos against the published package** (research D13): Smoosic 2.0.5 doesn't read string enumerations, so the reference scores won't draw correctly there until a release with #61 is published. `npm run test:demos` (this checkout) is the check that the pictures are unchanged; the published-package run is reported as it is.
- **Rounding moves text by under half a pixel**: lyric and text positions in converted scores become integers. If a picture comparison changes, the cause is found and reported; the baseline is not updated.
- **Schema completeness**: the strict library suite and the every-feature score are the guard; anything they miss shows up as an undefined property.

## Complexity Tracking

No constitution violations.
