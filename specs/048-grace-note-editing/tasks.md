# Tasks: Edit grace notes

**Input**: Design documents from `specs/048-grace-note-editing/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Requested by the spec and the run (unit suite for the grace note operations, strict schema on the feature score, Demos checks).

**Issues**: US1 = #74 (grace note mode and dialog), US2 = #75 (editing keys), US3 = #76 (beam breaks), US4 = #77 (slurs). Commit messages name the issue.

## Phase 1: Setup

- [X] T001 Refresh the SmoSchema lock with `npm install -D smoschema@github:Smoosic/SmoSchema` in package-lock.json (done before the spec, commit 9c2c088)
- [X] T002 Add the `test:grace-notes` script and an empty suite skeleton with a check helper in tests/graceNotes.ts and package.json

## Phase 2: Foundational (blocking)

- [X] T003 Add grace note helpers to the tracker: `selectGraceNotes(selector, indices)`, `getSelectedGraceIndices()`, fix `_growGraceNoteSelections` to grow from the real grace index, in src/render/sui/tracker.ts
- [X] T004 Add `SmoOperation.updateGraceSlurs(staff, selector, index, delta)` and call it from `addGraceNote`/`removeGraceNote` in src/smo/xform/operations.ts (needed by US1 and US4)

## Phase 3: User Story 1 – Grace note mode and the dialog (P1, #74)

**Goal**: Selecting a grace note opens a modeless dialog with arrows, +, x, Slur to note, Slash, Close.
**Independent test**: +/x add after / delete the selected grace notes in score and store score, undo restores; arrows stop at the ends.

- [X] T005 [US1] Unit checks for add-after-selected, delete-selected, index of the new grace note, store score equivalence and undo in tests/graceNotes.ts
- [X] T006 [US1] `addGraceNote` adds after the last selected grace note and selects it; `removeGraceNote` removes the selected grace notes and selects the one before (or the main note); slur undo grouped, in src/render/sui/scoreViewOperations.ts
- [X] T007 [US1] `moveGraceNoteSelection(offset)` in the view and grace branches in tracker `moveSelectionLeft/Right` and `growSelectionLeft/Right` that stop at the ends, in src/render/sui/scoreViewOperations.ts and src/render/sui/tracker.ts
- [X] T008 [US1] `modeless` option in `InstallDialog` (no input trap, keyboard and mouse stay with the score) in src/ui/dialogs/dialog.ts and a CSS rule letting clicks through in src/styles/dialogs.css
- [X] T009 [US1] Rewrite the dialog with arrows, +, x, Slur to note, Slash and Close, and the `SuiGraceNoteMode` controller (open, close, sync, refresh) in src/ui/components/dialogs/graceNotes.vue and src/ui/dialogs/gracenote.ts
- [X] T010 [US1] Event handler: await the key action, then `SuiGraceNoteMode.sync`; Escape ends the mode; clicks sync; factory and Notes menu open grace note mode, in src/application/eventHandler.ts, src/ui/dialogs/factory.ts, src/ui/menus/note.ts

## Phase 4: User Story 2 – Editing keys act on grace notes (P1, #75)

**Goal**: pitch letters, intervals, chord pitch selection, transpose, lengths and dots, delete act on the selected grace notes.
**Independent test**: each key changes only the grace note; the main note and the other notes are unchanged.

- [X] T011 [US2] Unit checks: setPitch, interval chord, dot/undot/double/halve change only that grace note, delete removes grace notes, a selected chord pitch transposes alone, in tests/graceNotes.ts
- [X] T012 [P] [US2] `SmoOperation.dotGraceNoteDuration`, `undotGraceNoteDuration`, `setGraceNotePitch`, `addGraceNoteInterval`, `removeGraceNotes`, and a pitch index option on `transposeGraceNotes` in src/smo/xform/operations.ts
- [X] T013 [US2] Grace branches in `setPitch`, `setInterval`, `batchDurationOperation` (dots), `deleteNote`, `transposeSelections` (pitch index) in src/render/sui/scoreViewOperations.ts
- [X] T014 [US2] Grace pitch index in tracker `moveSelectionPitchUp/Down` and `getGracePitchIndex()` in src/render/sui/tracker.ts

## Phase 5: User Story 3 – Beam breaks between grace notes (P2, #76)

**Goal**: `beamState` on grace notes, legacy `endBeam` read, beams drawn in runs.
**Independent test**: `end` saved by name and drawn as a break; legacy `endBeam: true` loads as `end`; default not saved.

- [X] T015 [US3] Unit checks for beamState save/load, legacy endBeam, default not saved, beam keys on grace notes, in tests/graceNotes.ts
- [X] T016 [US3] `SmoGraceNote.beamStates`, `beamState` field and enum, legacy `endBeam` in src/smo/data/noteModifiers.ts
- [X] T017 [US3] Beam runs, quarter-or-longer unbeamed, secondary breaks, in src/render/vex/vxNote.ts
- [X] T018 [US3] Grace branches in `unbeamSelections` and `beamSelections` with `SmoOperation.setGraceBeamState` in src/render/sui/scoreViewOperations.ts and src/smo/xform/operations.ts
- [X] T019 [US3] Schema: `beamState` and legacy `endBeam` on SmoGraceNote, version 2.2.0, in ../SmoSchema/smoosic-schema.json and ../SmoSchema/package.json

## Phase 6: User Story 4 – Slurs to and from grace notes (P2, #77)

**Goal**: a single `pitches` entry is a grace index; index updates; bad indices tolerated; stale entries cleared on load; new slurs save empty pitches; Lines > Slur and Slur to note in grace mode.
**Independent test**: slurs stay on the right grace note or main note through add, delete, undo, copy and paste.

- [X] T020 [US4] Unit checks: index updates on add/delete, deleted target moves to the main note, past-the-end index, load clears stale pitches, new slurs empty pitches, grace slur creation, undo, copy and paste, in tests/graceNotes.ts
- [X] T021 [P] [US4] `SmoSlur.graceIndex(selector, note)` in src/smo/data/staffModifiers.ts
- [X] T022 [US4] Clear stale slur pitches on load in src/smo/data/systemStaff.ts; empty pitches in `getDefaultSlurDirection` and `SmoOperation.createGraceSlur` in src/smo/xform/operations.ts
- [X] T023 [US4] Draw slur ends from grace notes in src/render/sui/scoreRender.ts
- [X] T024 [US4] `addSlur` grace branch and `slurGraceNoteToNote` in src/render/sui/scoreViewOperations.ts
- [X] T025 [US4] Keep slur pitches when pasting in src/smo/xform/copypaste.ts
- [X] T026 [US4] Schema: slur selector descriptions for grace indices in ../SmoSchema/smoosic-schema.json

## Phase 7: Polish & cross-cutting

- [X] T027 Extend tests/featureScore.ts with a grace chord, dotted grace notes, a beam break and grace slurs; run the strict schema suites against the sibling SmoSchema
- [X] T028 Update changes.md and regenerate types/ (`npm run types`), then `npm run build`
- [X] T029 Run every unit suite in package.json and `npx tsc --noEmit`
- [X] T030 Demos: scripted grace note demo (saved form), runner page, pages and visual checks (localOnly), baseline after looking at the picture, in ../Demos/src/graceNoteDemo.ts, ../Demos/test/graceNoteDemo.html, ../Demos/checks/*.ts
- [X] T031 Demos: grace note dialog check split, old publishedOnly and new localOnly, in ../Demos/checks/dialogCatalog.ts
- [X] T032 Run `npm run test:demos` from Smoosic; restore ../Demos/build; run Demos `npm run build` and `npm run check` against the published package; SmoSchema `npm test`
- [X] T033 Record implementation decisions in research.md

## Dependencies

- Phase 2 before all stories. US1 (T006, T009) before US4's Slur to note button (T024 wires into the dialog).
- US2 and US3 are independent of each other; both use the tracker helpers from T003.
- Schema tasks (T019, T026) before T027.
- Demos (T030–T032) after the Smoosic build.

## Parallel opportunities

- T012 and T021 touch different files from their stories' view work.
- T019/T026 (SmoSchema) can run alongside Smoosic work.

## Implementation strategy

MVP is US1 + US2 (the complaint in #73). US3 and US4 follow; each phase ends with the unit suite passing and a commit naming its issue.
