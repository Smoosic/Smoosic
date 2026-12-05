# Tasks: Ornament accidentals, delayed ornaments, and finger and string numbers

**Input**: Design documents from `specs/049-ornaments-fingering/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Requested by the spec and the constitution (unit suite for the new operations, strict schema on the feature score, Demos checks).

**Issues**: US1 and US2 = #79 (ornament accidentals, delayed ornaments), US3 and US4 = #15 (finger and string numbers). Commit messages name the issue.

## Phase 1: Setup

- [X] T001 Add the `test:ornaments-fingering` script and a suite skeleton with a check helper in tests/ornamentsFingering.ts and package.json

## Phase 2: Foundational (blocking)

- [X] T002 [P] SmoSchema: `accidentalAbove` / `accidentalBelow` on SmoOrnament, `$defs/FingeringPosition`, `$defs/SmoFingering`, `SmoNote.fingering`; version 2.3.0 in ../SmoSchema/smoosic-schema.json, ../SmoSchema/package.json, ../SmoSchema/package-lock.json; `npm test`

## Phase 3: User Story 1 – Accidentals on trills, mordents and turns (P1, #79)

**Goal**: an accidental above and below on trills, mordents and turns, drawn and saved, set from the Ornaments dialog.
**Independent test**: the options change only trills, mordents and turns, in score and store score; save, load and undo keep or restore them.

- [X] T003 [US1] Unit checks: accidentals saved only when set, bad values read as none, `hasOptions()`, `SmoOperation.setOrnamentOptions` changes only trills/mordents/turns, save and load, clone, in tests/ornamentsFingering.ts
- [X] T004 [US1] `accidentalAbove`, `accidentalBelow` in defaults and fields, value check on load, `hasOptions()` in src/smo/data/noteModifiers.ts
- [X] T005 [US1] `SmoOperation.setOrnamentOptions(selections, options)` in src/smo/xform/operations.ts and `setOrnamentOptions(options)` (score and store, one undo step) in src/render/sui/scoreViewOperations.ts
- [X] T006 [US1] Draw the accidentals with `setUpperAccidental` / `setLowerAccidental` in src/render/vex/vxNote.ts and in the exported code in src/render/vex/toVex.ts
- [X] T007 [US1] Ornaments dialog: accidental above and below selects, showing the first selected ornament with options, disabled with none, in src/ui/dialogs/ornament.ts and src/ui/components/dialogs/ornaments.vue

## Phase 4: User Story 2 – Delayed ornaments (P2, #79)

**Goal**: the Ornaments dialog's Delayed checkbox sets `offset`.
**Independent test**: ticking sets `offset: after` on trills/mordents/turns only; old delayed ornaments load and show ticked.

- [X] T008 [US2] Unit checks: `setOrnamentOptions({ offset })` on trills/mordents/turns only, a legacy `offset: after` loads unchanged, in tests/ornamentsFingering.ts
- [X] T009 [US2] Delayed checkbox in src/ui/dialogs/ornament.ts and src/ui/components/dialogs/ornaments.vue

## Phase 5: User Story 3 – Finger numbers (P1, #15)

**Goal**: per-pitch finger numbers, edited in a new Notes > Fingering dialog, stacked above or below, or left or right.
**Independent test**: entries by pitch position on several notes; pitches added or removed keep numbers on their pitch; save, load, clone, copy and undo.

- [X] T010 [US3] Unit checks: SmoFingering normalizing (sorted, one per pitch, empty entries dropped, bad values), positions saved by name, `auto`/empty not saved, `setFingering` by pitch position skipping missing pitches, remapping on add/toggle/remove pitch, clone, rebar continuation, save and load, in tests/ornamentsFingering.ts
- [X] T011 [US3] `SmoFingering` class and entry type with positions enumeration, normalize, serialize in src/smo/data/noteModifiers.ts
- [X] T012 [US3] `SmoNote.fingering`, load and save, `setFingering`, `remapFingering(before)`, `removePitchAt(index)`, remapping in `sortPitches` and `toggleAddPitch` in src/smo/data/note.ts
- [X] T013 [US3] Tied continuation drops fingering in src/smo/xform/rebar.ts; chord pitch delete uses `removePitchAt` in src/render/sui/scoreViewOperations.ts
- [X] T014 [US3] `SmoOperation.setFingering(selections, entries)` in src/smo/xform/operations.ts and `setFingering(entries)` (score and store, one undo step) in src/render/sui/scoreViewOperations.ts
- [X] T015 [US3] Draw finger numbers: annotations above or below (auto by voice), FretHandFinger left or right, in src/render/vex/vxNote.ts and src/render/vex/toVex.ts
- [X] T016 [US3] Fingering dialog and Notes menu entry in src/ui/dialogs/fingering.ts, src/ui/components/dialogs/fingering.vue, src/ui/menus/note.ts

## Phase 6: User Story 4 – String numbers (P2, #15)

**Goal**: circled string numbers on pitches, above by default.
**Independent test**: string numbers save, load and undo alongside finger numbers.

- [X] T017 [US4] Unit checks for string numbers and their positions in tests/ornamentsFingering.ts
- [X] T018 [US4] Draw string numbers with `StringNumber` in src/render/vex/vxNote.ts and src/render/vex/toVex.ts (the dialog columns come with T016)

## Phase 7: Polish & cross-cutting

- [X] T019 Extend tests/featureScore.ts and tests/schemaFeatureScore.ts with ornament accidentals, a delayed ornament, a fingered chord with string numbers; run the strict schema suites against the sibling SmoSchema
- [X] T020 Update changes.md and regenerate types/ (`npm run types`), then `npm run build`
- [X] T021 Run every unit suite in package.json and `npx tsc --noEmit`
- [ ] T022 Demos: scripted ornament and fingering demo, runner page, pages and visual checks (localOnly), baseline after looking at the picture, in ../Demos/src/ornamentFingeringDemo.ts, ../Demos/test/ornamentFingeringDemo.html, ../Demos/checks/*.ts
- [ ] T023 Demos: Fingering dialog check and Ornaments dialog options check (localOnly) in ../Demos/checks/dialogCatalog.ts
- [ ] T024 Run `npm run test:demos` from Smoosic; restore ../Demos/build; run Demos `npm run build`; SmoSchema `npm test`
- [X] T025 Record implementation decisions in research.md

## Dependencies

- T002 (schema) before T019.
- US1 before US2 (same dialog row and view operation).
- T011 and T012 before T013 to T016; US4 drawing (T018) after T015.
- Demos (T022 to T024) after the Smoosic build.

## Parallel opportunities

- T002 (SmoSchema) alongside any Smoosic work.
- US1/US2 (ornaments) and US3/US4 (fingering) touch different classes and dialogs; only vxNote.ts, toVex.ts, operations.ts and scoreViewOperations.ts are shared.

## Implementation strategy

MVP is US1 and US3 (the two P1 stories). Each phase ends with the unit suite passing and a commit naming its issue.
