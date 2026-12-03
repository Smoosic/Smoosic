---

description: "Tasks for finishing the guitar tab feature"
---

# Tasks: Finish the guitar tab feature

**Input**: Design documents from `specs/047-guitar-tab/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Requested (constitution Principles #1 and #2, and the #64 run): a new unit suite `tests/guitarTab.ts`, the strict schema feature score, and Demos checks.

**Organization**: One phase per user story / sub-issue: US1 = #66, US2 = #68, US3 = #67, US4 = #69, US5 = #70, US6 = #71.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Refresh the smoschema lock to the current SmoSchema in package-lock.json (done before Spec Kit, commit 15050eb)
- [X] T002 Add the `test:guitar-tab` script and an empty suite with the shared check helpers in package.json and tests/guitarTab.ts

## Phase 2: Foundational (blocks all stories)

- [X] T003 Add `SmoSelection.hasTabStave(selections)` in src/smo/xform/selections.ts
- [X] T004 Keep a note-id → tab note map in src/render/vex/vxMeasure.ts (`noteToTabMap`) and add `getVxTabNote(smoNote)` in src/render/vex/vxSystem.ts
- [X] T005 [P] Unit checks for `hasTabStave` with and without a tab stave, across staves and measure ranges, in tests/guitarTab.ts

**Checkpoint**: tab notes can be found by note id; menus can tell whether a selection has a tab stave.

## Phase 3: User Story 1 – Articulations and annotations on tab notes (P1, #66)

**Goal**: articulations and text annotations on a note also appear on its tab note. **Independent test**: render a measure with a tab stave and check the tab note's modifiers.

- [X] T006 [US1] Add articulations to the tab note in `VxNote.addArticulations` (explicit position kept, auto → above) in src/render/vex/vxNote.ts
- [X] T007 [US1] Add text annotations to the tab note in `VxNote.createLyric` in src/render/vex/vxNote.ts
- [X] T008 [US1] Unit check that a saved score with articulations, annotations and a tab stave saves exactly as before (nothing new saved) in tests/guitarTab.ts

## Phase 4: User Story 2 – Tab ties (P1, #68)

**Goal**: hammer-on, pull-off, slide up/down and tap drawn and added from the Lines menu. **Independent test**: add each kind, save/load, undo.

- [X] T009 [US2] Add `SmoTabTie.kinds` / `getKind()` / `setKind()` mapping the five dialog kinds to the saved fields, in src/smo/data/staffModifiers.ts
- [X] T010 [US2] Add `SmoOperation.addTabTies(selections, kind)` (one tie per adjacent pair, replacing an existing tab tie on the pair) in src/smo/xform/operations.ts
- [X] T011 [US2] Draw `SmoTabTie` in `VxSystem.renderModifier` with TabTie/TabSlide and the tap "T" annotation, using tab notes, in src/render/vex/vxSystem.ts
- [X] T012 [US2] Add `addTabTies(kind)` view operation with undo in src/render/sui/scoreViewOperations.ts
- [X] T013 [US2] Tab tie dialog (kind, text, remove, cancel) in src/ui/dialogs/tabTieVue.ts and src/ui/components/dialogs/tabTie.vue; register `SmoTabTie` in src/ui/dialogs/factory.ts
- [X] T014 [US2] Lines menu "Tab tie" submenu, hidden without a tab stave, in src/ui/menus/staffModifier.ts
- [X] T015 [US2] Unit checks: each kind round-trips, pairs for 2 and 4 notes, replacing on the same pair, undo, copy and paste, in tests/guitarTab.ts

## Phase 5: User Story 3 – Fret text (P2, #67)

**Goal**: text in place of the fret number for a pitch. **Independent test**: set "x" on one pitch of a chord, save/load, transpose.

- [X] T016 [US3] Add `SmoFretText` (texts by pitch position) and register it, in src/smo/data/noteModifiers.ts
- [X] T017 [US3] Add `fretText` to `SmoNote` (params, serialize, deserialize, `setFretText`/`clearFretText`) in src/smo/data/note.ts
- [X] T018 [US3] Use fret text, and the saved `x` tab note head, in `VexTabNotePositions` in src/render/vex/smoAdapter.ts
- [X] T019 [US3] Add `SmoOperation.setFretText` and the `setFretText` view operation with undo in src/smo/xform/operations.ts and src/render/sui/scoreViewOperations.ts
- [X] T020 [US3] Fret text dialog in src/ui/dialogs/fretTextVue.ts and src/ui/components/dialogs/fretText.vue; Notes menu entry hidden without a tab stave in src/ui/menus/note.ts
- [X] T021 [US3] Unit checks: round trip, empty list removes, transposition keeps text by position, undo, copy and paste, clone, in tests/guitarTab.ts

## Phase 6: User Story 4 – Vibrato (P2, #69)

**Goal**: a vibrato line over a range of notes on any staff. **Independent test**: add over three notes, save/load, toggle harsh.

- [X] T022 [US4] Add `SmoVibrato` (start, end, harsh) and register it, in src/smo/data/staffModifiers.ts
- [X] T023 [US4] Draw `SmoVibrato` with VibratoBracket above the music stave and above the tab stave, in src/render/vex/vxSystem.ts
- [X] T024 [US4] Add `addVibrato()` view operation with undo in src/render/sui/scoreViewOperations.ts
- [X] T025 [US4] Vibrato dialog in src/ui/dialogs/vibratoVue.ts and src/ui/components/dialogs/vibrato.vue; register in src/ui/dialogs/factory.ts; Lines menu entry in src/ui/menus/staffModifier.ts
- [X] T026 [US4] Unit checks: round trip with and without harsh, undo, copy and paste, in tests/guitarTab.ts

## Phase 7: User Story 5 – Bends (P2, #70)

**Goal**: bends drawn on tab notes. **Independent test**: add Up "Full" then Down, save/load.

- [X] T027 [US5] Add `SmoBend` (phrase of steps, types saved by name) and register it, in src/smo/data/noteModifiers.ts
- [X] T028 [US5] Add `bend` to `SmoNote` (params, serialize, deserialize, `setBend`/`clearBend`) in src/smo/data/note.ts
- [X] T029 [US5] Draw the bend on the tab note in src/render/vex/vxNote.ts
- [X] T030 [US5] Add `SmoOperation.setBend` and the `setBend` view operation with undo in src/smo/xform/operations.ts and src/render/sui/scoreViewOperations.ts
- [X] T031 [US5] Bend dialog in src/ui/dialogs/bendVue.ts and src/ui/components/dialogs/bend.vue; Notes menu entry hidden without a tab stave in src/ui/menus/note.ts
- [X] T032 [US5] Unit checks: round trip, numeric and text step types load, empty phrase removes, undo, copy and paste, in tests/guitarTab.ts

## Phase 8: User Story 6 – Hide the music stave (P3, #71)

**Goal**: faint on screen, left out when printing. **Independent test**: set the flag, save/load, undo; print render leaves out the music stave.

- [X] T033 [US6] Add `hideMusicStave` to `SmoTabStave` (default false, saved when true) in src/smo/data/staffModifiers.ts
- [X] T034 [US6] Faint music stave and staff modifiers on screen; not drawn when printing, in src/render/vex/vxMeasure.ts, src/render/vex/vxSystem.ts and src/render/sui/scoreRender.ts
- [X] T035 [US6] Tab stave takes the music stave's place when printing, in src/render/sui/formatter.ts (printing passed from src/render/sui/scoreRender.ts)
- [X] T036 [US6] "Hide music stave" checkbox in src/ui/dialogs/tabStave.ts and src/ui/components/dialogs/guitarTab.vue
- [X] T037 [US6] Unit checks: round trip, default not saved, undo of `updateTabStave`, in tests/guitarTab.ts

## Phase 9: Polish and cross-cutting

- [X] T038 [P] SmoSchema: add SmoFretText, SmoBend, SmoVibrato, `fretText`/`bend` on SmoNote, `hideMusicStave`; version 2.1.0; README; `npm test` in SmoSchema/smoosic-schema.json, SmoSchema/package.json
- [X] T039 Extend tests/featureScore.ts with fret text, a bend, a vibrato, each tab tie kind and a hidden music stave; strict schema suites pass
- [X] T040 Update changes.md and regenerate types/ (`npm run types`, `npm run build`)
- [X] T041 [P] Demos: `guitarTabDemo` (src/guitarTabDemo.ts, src/runner.ts, test/guitarTabDemo.html), localOnly visual check and baseline, pages check
- [X] T042 [P] Demos: dialog checks for the four new dialogs and the Hide music stave checkbox, localOnly, in checks/dialogCatalog.ts
- [X] T043 Run all checks (Smoosic tsc, unit suites, types/build, test:demos; SmoSchema npm test; Demos build + check against the published package) and record results

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. US1–US6 depend only on Phase 2 and can be done in any order; this plan does them in sub-issue order of value: US1, US2, US3, US4, US5, US6.
- T038 (schema) is needed before T039 passes in strict mode.
- T041/T042 need the Smoosic build (T040).

## Parallel Opportunities

- T005 alongside T003/T004.
- Within each story, the SMO class task and its unit checks can be written together; dialog and menu tasks follow the view operation.
- T038, T041 and T042 are in other repositories.

## Implementation Strategy

MVP is US1 + US2 (drawing-only change plus tab ties from existing data). Each later story adds one saved object with its own tests and schema entry, committed as its own step naming its sub-issue.
