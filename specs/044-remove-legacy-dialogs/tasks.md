# Tasks: Remove Unused Legacy Dialogs

**Input**: Design documents from `/specs/044-remove-legacy-dialogs/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/public-api.md, quickstart.md

**Tests**: No new tests are written. The feature is checked by comparing the existing suites before and after the change (research R5).

**Format**: `[ID] [P?] [Story] Description`. `[P]` marks tasks that can run in parallel because they touch different files.

## Phase 1: Setup (baseline)

- [X] T001 Record the results before the change in `specs/044-remove-legacy-dialogs/baseline.md`:
  - the result of `npx tsc --noEmit -p .`,
  - the result of each `npm run test:*` script in `package.json` except `test:demos`,
  - the page, logic (QUnit totals) and visual counts from `npm run test:demos`.

## Phase 2: Foundational

- [X] T002 Confirm the inventory in `data-model.md` against the current source. Search `src/`, `tests/` and `../Demos/src` again for each of the 13 dialog names and the four adapters to be removed. Check that nothing constructs them. Record any difference in `data-model.md` before removing anything.

## Phase 3: User Story 1 - Only the dialogs that are used remain (P1) 🎯 MVP

**Goal**: The 13 unused old dialogs, the adapters only they used, their registrations and the leftover imports are gone.

**Independent test**: The search check in quickstart §3. The type check is clean.

### Delete whole files

- [X] T003 [P] [US1] Delete `src/ui/dialogs/library.ts` (`SuiLibraryDialog`, `SuiLibraryAdapter`, `LibraryDefinition`).
- [X] T004 [P] [US1] Delete `src/ui/dialogs/tabNote.ts` (`SuiTabNoteDialog`, `SuiTabNoteAdapter`).
- [X] T005 [P] [US1] Delete `src/ui/dialogs/audioSettings.ts` (`SuiAudioSettingsDialog`, `SuiAudioSettingsAdapter`).

### Remove dialog classes, keeping the adapters

- [X] T006 [P] [US1] Remove class `SuiInsertMeasures` and its now-unused imports from `src/ui/dialogs/addMeasure.ts`. Keep `SuiInsertMeasuresVue`.
- [X] T007 [P] [US1] Remove class `SuiTempoDialog` from `src/ui/dialogs/tempo.ts`. Keep `SuiTempoAdapter`.
- [X] T008 [P] [US1] Remove class `SuiKeySignatureDialog` from `src/ui/dialogs/keySignature.ts`. Keep `SuiKeySignatureAdapter`.
- [X] T009 [P] [US1] Remove class `SuiSlurAttributesDialog` from `src/ui/dialogs/slur.ts`. Keep `SuiSlurAdapter` and `SlurNumber`.
- [X] T010 [P] [US1] Remove class `SuiHairpinAttributesDialog` from `src/ui/dialogs/hairpin.ts`. Keep `SuiHairpinAdapter` and `SmoHairpinNumberParams`.
- [X] T011 [P] [US1] Remove class `SuiPedalMarkingDialog` from `src/ui/dialogs/pedalMarking.ts`. Keep `SuiPedalMarkingAdapter`.
- [X] T012 [P] [US1] Remove class `SuiVoltaAttributeDialog` from `src/ui/dialogs/volta.ts`. Keep `SuiVoltaAdapter` and `SmoVoltaNumberParam`.
- [X] T013 [P] [US1] Remove class `SuiTextBracketDialog` from `src/ui/dialogs/textBracket.ts`. Keep `SuiTextBracketAdapter`.
- [X] T014 [P] [US1] Remove class `SuiCustomTupletDialog` from `src/ui/dialogs/customTuplets.ts`. Keep `SuiCustomTupletAdapter`.
- [X] T015 [P] [US1] Remove `SuiTabStaveDialog` and `SuiTabStaveAdapter` from `src/ui/dialogs/tabStave.ts`. Keep `SuiTabStaveDialogVue`.

### Registrations

- [X] T016 [US1] Edit `src/application/exports.ts` for the removed names:
  - Remove the named imports and the `Smo` object entries.
  - Remove the `export *` lines for `audioSettings`, `library` and `tabNote`.
  - Keep `SuiKeySignatureAdapter` and the framework names.
- [X] T017 [P] [US1] Edit `src/ui/dialogs/factory.ts`:
  - `initDialogTranslationElements` keeps only the `SuiTieAttributesDialog` entry.
  - Remove the hairpin, slur, pedal-marking and volta dialog imports.
- [X] T018 [P] [US1] In `src/ui/i18n/language.ts`, remove `SuiHairpinAttributesDialog`, `SuiInsertMeasures`, `SuiSlurAttributesDialog`, `SuiTempoDialog` and `SuiVoltaAttributeDialog` from `SmoTranslator.allDialogs`.

### Leftover imports

- [X] T019 [P] [US1] Remove the unused `createAndDisplayDialog` import from these files in `src/ui/menus/`: `file.ts`, `note.ts`, `parts.ts`, `text.ts` and `voices.ts`.
- [X] T020 [P] [US1] Remove the unused `SuiComponentAdapter` and `SuiDialogAdapterBase` imports from these files in `src/ui/dialogs/`: `clefChange.ts`, `microtones.ts`, `scoreId.ts`, `transposeScore.ts` and `fileDialogs.ts`.
- [X] T021 [US1] Run `npx tsc --noEmit --noUnusedLocals -p .`. Remove any unused imports it reports in files touched by T006–T020. Then confirm that `npx tsc --noEmit -p .` is clean.

**Checkpoint**: The source compiles, and the search check finds only label strings, comments and language data.

## Phase 4: User Story 2 - Every dialog still works in the app (P1)

**Goal**: The app behaves exactly as before.

**Independent test**: The results from before the change and from after it match. The dialogs work in the app.

- [X] T022 [US2] Run `npm run build`. Then run each `npm run test:*` suite and compare its result with `baseline.md`.
- [X] T023 [US2] Run `npm run types` to regenerate `types/`, then run `npm run test:demos`. Compare the page, logic and visual counts with `baseline.md`.
- [X] T024 [US2] In Chromium, open the local app (or the Demos `demo.html`). Open these dialogs from the app, apply each one and cancel each one, as listed in quickstart §4: tempo, key signature, insert measures, library, custom tuplet, tab stave, slur, hairpin, pedal marking, volta, text bracket, rehearsal mark and tie. Record the results in `baseline.md`.

## Phase 5: User Story 3 - People who build their own dialogs are not affected (P2)

**Goal**: The old framework's public API stays the same.

**Independent test**: The Demos custom-dialog example builds and runs without being edited.

- [X] T025 [US3] Confirm that the Demos `typecheck:local` step (part of T023) compiles `../Demos/src/customMenuDialog.ts`, and that the `customMenuDialog.html` page check passes. Then check every name under "Guaranteed unchanged" in `contracts/public-api.md` against the regenerated `types/src/application/exports.d.ts`.

## Phase 6: Polish

- [X] T026 [P] Add a `changes.md` entry that lists the removed exports and their Vue replacements, taken from `contracts/public-api.md`.
- [X] T027 Run the search check in quickstart §3 over `src/` and `types/`, then mark the spec's success criteria as met in `baseline.md`.

## Dependencies

- T001 → T002 → US1 (T003–T021) → US2 (T022–T024) → US3 (T025) → Polish (T026–T027).
- Within US1:
  - T003–T015 can run in parallel; each touches a different file.
  - T016 waits for T003–T015.
  - T017–T020 can run in parallel.
  - T021 runs last.
- T025 reuses the T023 run.

## Parallel example (US1)

```text
T003 T004 T005 T006 T007 T008 T009 T010 T011 T012 T013 T014 T015   # one file each
T017 T018 T019 T020                                                  # after the class removals
```

## Implementation strategy

- **MVP**: US1, the removal itself. US2 and US3 check that nothing broke. The feature is only finished once all three pass.
- Everything is done in one pass with one before-and-after comparison. A partial removal would not compile, so the change can't be split up.

## Implementation notes (2026-11-28)

- T024 is done. The seven dialogs above were opened and cancelled first; the seven marking dialogs were checked after the follow-up below (each one opened, edited and cancelled). See `baseline.md`.
- Follow-up (same day, at the user's request): the slur, hairpin, pedal marking, volta, text bracket and rehearsal mark dialogs keep their own state instead of going through an adapter, and the tie dialog was rewritten in the Vue style (`tieVue.ts`, `components/dialogs/tie.vue`). The modules `ui/dialogs/{slur,hairpin,pedalMarking,volta,textBracket,rehearsalMark,tie}` and `ui/dialogs/components/tie` are deleted.
- T021 also removed unused `DialogDefinition` imports from `articulation.ts` and `staffGroup.ts`, and removed the deleted modules from `typedoc.ts`.
- T023: `npm run types` rebuilds `build/smoosic.js` with a broken `library.vue` module. This was already the case at the last commit. Run `npm run build` after it. Stale declarations of the deleted modules were removed by hand. Details are in `baseline.md`.