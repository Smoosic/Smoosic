# Tasks: Dialog Regression Tests in the Demos Application

**Input**: Design documents from `specs/045-dialog-regression-tests/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/commands.md, quickstart.md

**Tests**: This feature *is* tests. There are no separate test tasks; each story ends with running its checks.

**Paths**: `Demos/` means `d:\github\org\Demos`; anything else is relative to `d:\github\org\Smoosic`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Record the starting point. Run `npm run build` in Smoosic, then `npm run test:demos`, and write the counts (pages, logic, visual) and the run time into `specs/045-dialog-regression-tests/baseline.md`.
- [X] T002 Create `specs/045-dialog-regression-tests/issues.md` with the table header from data-model.md ("Known issue") and no entries yet.

## Phase 2: Foundational (blocks every story)

- [X] T003 Add the test hook to `Demos/src/demoStatus.ts`. In `runDemo`, after the entry returns, set `(window as any).smoApp = app` when `app` has a `view`. Comment it as a hook for the checks only (contracts/commands.md).
- [X] T004 Create `Demos/checks/dialogHelpers.ts`. Reuse `openPage`, `isSoundRequest` and `sampleLoadingBug` from `checks/helpers.ts`, and export these helpers:
  - **`openEditor(page)`**: add the `window.print` stub through `page.addInitScript`, which counts calls in `window.__printCalls`; open `/test/demo.html`; expect status `done`; close the "Welcome to Smoosic" help card; wait for drawing to finish.
  - **`waitForDraw(page)`**: evaluate `window.smoApp.view.renderer.updatePromise()`.
  - **`readScore(page, fn)`**: `page.evaluate(fn)`, followed by `waitForDraw` beforehand.
  - **`openMenu(page, menuId, label)`**: click `#controls-left-<menuId>-<menuId>`, then the `.mitem-label` entry whose text matches `label` exactly.
  - **`clickRibbon(page, id)`**: click `#controls-top-1-<id>-<id>`.
  - **`openMarking(page, title)`**: press Alt+ArrowRight, then Enter. If the dialog shown has a different `.dlg-title`, cancel it and repeat. Give up after 12 tries, listing the titles seen.
  - **`dialog(page, title)`**: a locator for the `.attributeModal` whose `.dlg-title` has exactly that text, with `ok()`, `cancel()`, `remove()` and `control(suffix)` (`[id$="-<suffix>"]` inside the dialog).
  - **`expectClosed(page, title)`**.
  - **`setControl(page, dialog, suffix, value)`**: fill a text or number field and press Tab, or choose an option of a `select.vue` (`-<suffix>-select-button`, then the `li.sel-opt` with the given label), or set a toggle.
  - **`collectErrors(page)`**: the page and console errors from `openPage`. In published mode, when `sampleLoadingBug()` is true, drop only the known sound-font "Failed to fetch" error (research R8).
- [X] T005 Create `Demos/checks/dialogCatalog.ts` with the `DialogCheck` type from data-model.md (`name`, `title`, `prepare`, `open`, `controls`, `current`, `edit`, `applies`, `remove`, `localOnly`, `knownIssue`). Add step types for `key`, `menu`, `ribbon` and `marking`. Export an empty `dialogChecks: DialogCheck[]`.
- [X] T006 Create `Demos/checks/dialogs.spec.ts`. It calls `announceSource()`, then creates one `test(check.name)` per catalog entry. Each test:
  - calls `test.skip` with the reason when `localOnly` is set and the source is published;
  - calls `test.fail(true, knownIssue)` when `knownIssue` is set.
  
  The test body runs data-model.md "Steps of one check" 1–9, each as a `test.step` named after the step. It asserts that there are no errors after each step, and that a Remove button is present exactly when `remove` is given.
- [X] T007 Add `"check:dialogs": "playwright test checks/dialogs.spec.ts"` to `Demos/package.json`.

**Checkpoint**: an empty catalog runs green. `npm run check:dialogs` reports no tests and no errors.

## Phase 3: User Story 1 – Every major dialog opens and closes cleanly (P1) 🎯 MVP

**Goal**: one catalog entry per coverage-list dialog with `prepare`, `open`, `title` and `controls`, and with `applies: 'none'` for now. Each check opens its dialog, finds its title, controls, OK and Cancel, cancels, and confirms it closed with no errors.

**Independent test**: `npm run build:local && npm run check:dialogs` in Demos; every entry passes or is a recorded known issue.

Read each dialog's `…Vue.ts` and `.vue` in `src/ui/dialogs` and `src/ui/components/dialogs` for its exact title and control id suffixes. Read its menu file in `src/ui/menus` for the entry label.

- [X] T008 [US1] Entry `Lines: slur` in `Demos/checks/dialogCatalog.ts`, written end to end first to prove the helpers. Prepare: on the first note, press `c`, ArrowRight, `c`, ArrowLeft, Shift+ArrowRight. Then open menu `staffModifierMenu` › `Slur`, and open the marking dialog titled `Slur Properties`. Run `npm run check:dialogs -- --grep "Lines: slur"` and fix the helpers until it passes.
- [X] T009 [US1] Entries for the rest of the Lines group, all prepared the same way as the slur:
  - `Lines: tie` (`Tie`, `Tie Properties`, with `localOnly`: rewritten after 2.0.5);
  - `Lines: hairpin` (`Cresc. Hairpin`);
  - `Lines: pedal marking`;
  - `Lines: volta` (`nth ending`);
  - `Lines: text bracket` (`Cresc. Bracket`).
- [X] T010 [US1] Entries for the Text group. Each adds its item from menu `textMenu` and then opens it (the menu opens the dialog itself where it does):
  - `Text: text block` (`Score Text`);
  - `Text: lyrics` (`Lyrics`);
  - `Text: chords` (`Chord Changes`);
  - `Text: annotations` (`Annotation`);
  - `Text: dynamics` (`Dynamics`);
  - `Text: rehearsal mark` (`Rehearsal Letter`, then the marking dialog `Rehearsal Mark Properties`).
- [X] T011 [US1] Entries for the Measure group:
  - `Measure: add measures` (`measureModal` › `Add Measures`);
  - `Measure: time signature` (ribbon `ribbonTime`);
  - `Measure: key signature` (ribbon `keySignature`);
  - `Measure: tempo` (ribbon `ribbonTempo`);
  - `Measure: measure format` (`measureModal` › `Format Measure`);
  - `Measure: endings` (`measureModal` › `Endings`);
  - `Measure: paste special` (prepare: copy a note; `editMenu` › `Paste Special...`);
  - `Measure: delete special` (`editMenu` › `Delete Special...`).
- [X] T012 [US1] Entries for the Notes group:
  - from menu `noteMenu`: `Notes: durations`, `Notes: pitch` (`Pitches`), `Notes: articulations`, `Notes: ornaments`, `Notes: microtones`, `Notes: note head` (`Head and Stem`), `Notes: grace notes`;
  - `Notes: custom tuplet` (prepare: press `a`; `tupletMenu` › `Custom Tuplet`);
  - `Notes: beam groups` (`beamMenu` › `Beam Groups`).
- [X] T013 [US1] Entries for the Score group:
  - from menu `scoreMenu`: `Score: preferences` (`Smoosic Preferences`), `Score: identification` (`Score Info`), `Score: fonts` (`Score Fonts`), `Score: page layout` (`Page Margins`), `Score: global layout` (`Score Layout`), `Score: transpose` (`Transpose Score`);
  - `Score: view` (`partMenu` › `Show/Hide Staves`).
- [X] T014 [US1] Entries for the Parts group:
  - `Parts: part info` (`partMenu` › `Part Properties`);
  - `Parts: instrument` (`Instrument Properties`);
  - `Parts: staff groups` (`scoreMenu` › `System Groups`);
  - `Parts: tab stave` (`partMenu` › `Guitar Tablature`);
  - `Parts: new part` (`partMenu` › `Create New Part/Stave`).
- [X] T015 [US1] Entries for the File group and the library:
  - `File: save` (`fileMenu` › `Save`);
  - `File: print` (`fileMenu` › `Print`): expect `window.__printCalls` to be 1 and the "Print complete!" message, then close it;
  - `Library` (left button `libraryMenu`).
- [X] T016 [US1] Run `npm run build:local` then `npm run check:dialogs` in Demos.
  - Fix catalog and helper mistakes.
  - For each real dialog problem: add a `DLG-nnn` entry to `specs/045-dialog-regression-tests/issues.md`, and either fix it (trivial only, recorded as fixed) or set `knownIssue` on the entry.
  - Confirm there are 44 entries, one per coverage-list dialog.

**Checkpoint**: US1 is complete. Every dialog is opened and closed by a check.

## Phase 4: User Story 2 – Changes reach the score; OK, Cancel and Remove behave (P2)

**Goal**: every dialog that edits the score has `applies`, `edit` and (for existing markings) `current`. Every dialog with a Remove button has `remove`.

**Independent test**: `npm run check:dialogs` passes. Each such check's report shows the change, Cancel and OK steps, plus Remove where offered.

- [X] T017 [US2] Lines group in `Demos/checks/dialogCatalog.ts`: set `applies: 'live'` on each entry, plus the fields below. For `remove`, read whether a modifier with that `ctor` is still on staff 0.

  | Entry | `current` | `edit` | Extra |
  |-------|-----------|--------|-------|
  | slur | `thickness-text` = `SmoSlur.thickness` | thickness +5 | |
  | tie | `cp1-text` = `SmoTie.cp1` | cp1 +5 | the line select `line-1-from` set to `No Line` empties `lines` |
  | hairpin | | `height-text` | |
  | pedal marking | | `depress-text` | |
  | volta | | `y-offset-text`, read from `measure.getNthEndings()` / the volta in `staves[0].measures[0]` | |
  | text bracket | | `superscript` | |
- [X] T018 [US2] Text group:
  - dynamics: `applies: 'live'`, `edit` on the text select or `font-size`;
  - rehearsal mark: `applies: 'live'`, `edit` on `symbol`;
  - text block, lyrics, chords, annotations: `applies` and `edit` on the text each one edits;
  - `remove` where the dialog shows Remove.
  
  Read values from the note's `getModifiers()` / `getLyrics()`, and from `score.textGroups`.
- [X] T019 [US2] Measure group:
  - `applies: 'ok'`: time signature (read `measure.timeSignature`), key signature (`measure.keySignature`), tempo (`measure.tempo.bpm`), add measures (the measure count), measure format (one format field);
  - endings, paste special and delete special: `applies` per their dialogs, with an `edit` whose effect can be read.
- [X] T020 [US2] Notes group: set `applies` and `edit` for each dialog, reading the selected note.
  - durations: `note.tickCount`;
  - pitch: `note.pitches[0]`;
  - articulations: the articulation list;
  - ornaments;
  - microtones;
  - note head: `noteHead`;
  - grace notes: the grace notes count;
  - custom tuplet: the tuplet count in the measure;
  - beam groups: `score.preferences` or the measure beam groups, as the dialog edits.
- [X] T021 [US2] Score and Parts groups: set `applies` and `edit` for each dialog.
  - preferences: one `score.preferences` field;
  - identification: `score.scoreInfo.title`;
  - fonts: the engraving font;
  - page layout: a margin from `score.layoutManager`;
  - global layout: zoom or the page size;
  - view: the staves shown;
  - transpose: the first pitch;
  - part info: `partName`;
  - instrument: `instrumentName`;
  - staff groups: the system groups count;
  - tab stave: tab staves on staff 0;
  - new part: the staff count.
  
  Leave `applies: 'none'` where a dialog cannot be changed safely, and give the reason in a comment.
- [X] T022 [US2] File and library: confirm `applies: 'none'`. For save, OK must start a download: check it with Playwright's `download` event, without keeping the file. Run `npm run check:dialogs`, and record new problems in `issues.md` as in T016.

**Checkpoint**: US2 is complete.

## Phase 5: User Story 3 – Smoosic and Demos checked together (P2)

**Goal**: the dialog checks run in `check`, `check:local` and Smoosic's `test:demos`; published mode skips with reasons.

**Independent test**: quickstart §1, §2 and §3.

- [X] T023 [US3] In `Demos/package.json`, insert `npm run check:dialogs` after `npm run check:logic` in both `check` and `check:local`.
- [X] T024 [US3] Run Smoosic `npm run test:demos` (quickstart §1). It should pass with the dialog checks included. Record the total time against SC-004, which allows under 10 minutes; if it is over, reduce the waits in `dialogHelpers.ts`.
- [X] T025 [US3] Run `npm run check` in Demos, in published mode (quickstart §3). For each dialog that differs in 2.0.5, add `localOnly` with the reason, or `knownIssue` when 2.0.5 has a real bug that is already fixed in source. Repeat until the run passes.
- [X] T026 [US3] Add a "Dialog checks" section to `Demos/README.md`. It covers:
  - what the checks do;
  - `check:dialogs`, with `--grep` for a single dialog;
  - that `check` and `check:local` include them;
  - how to add a dialog (one catalog entry, with the fields from data-model.md);
  - how to mark a known issue (`knownIssue` and `issues.md`) and a published-mode skip (`localOnly`);
  - the `window.smoApp` hook.

  Also add `check:dialogs` to the command table.

**Checkpoint**: US3 is complete.

## Phase 6: User Story 4 – Problems found are recorded (P3)

**Goal**: issues.md is complete and consistent with the catalog.

**Independent test**: quickstart §6.

- [X] T027 [US4] Review `specs/045-dialog-regression-tests/issues.md`. Every entry must have the dialog, what happens, what should happen, how to reproduce and the status. Every `knownIssue` in `Demos/checks/dialogCatalog.ts` must match an open entry, and every fixed entry must name the file changed. Add a check to `Demos/checks/dialogs.spec.ts` that every `knownIssue` starts with `DLG-` followed by three digits.

## Phase 7: Polish and cross-cutting

- [X] T028 Breakage trials (quickstart §4, SC-003): make the three temporary breakages one at a time, rebuild, and run `check:dialogs`. Confirm only the targeted check fails, at the expected step. Undo each one, and record the results in `baseline.md`.
- [X] T029 Steady runs (quickstart §5, SC-005): run `npm run check:dialogs` five times in a row with no changes. Fix any flaky waits, and record the results in `baseline.md`.
- [X] T030 Run Smoosic's checks: `npx tsc --noEmit -p .` and all 27 unit suites. These matter when a trivial fix touched Smoosic source. If one did, also run `npm run types` and then `npm run build`.
- [X] T031 Add a `changes.md` entry dated 2026-11-29 for the dialog checks in Demos, run by `npm run test:demos`, plus any fixes from issues.md. List API changes if there are any.
- [X] T032 Final state: rebuild Demos against the published package (`npm run build` in Demos), so the tracked `build/demo.js` matches the published Smoosic as in 043 and 044. Mark all tasks done, and add implementation notes at the end of this file.

## Dependencies

- Setup (T001–T002), then Foundational (T003–T007), then US1 (T008 first, then T009–T015, then T016).
- US2 (T017–T022) needs the US1 entries.
- US3 (T023–T026) needs the US1 catalog. It can start after T016, but T024 and T025 should run after US2 so the timing and the published-mode differences are final.
- US4 (T027) is last among the stories.
- Polish (T028–T032) comes after everything else.

## Parallel opportunities

- The US1 group entries T009–T015 touch only `dialogCatalog.ts`, so they are written one after another, but each group can be checked on its own with `--grep "<Group>:"`.
- T026 (README) can be written in parallel with T024 and T025.
- T030 (Smoosic checks) can run in parallel with the Demos runs.

## Implementation strategy

- **MVP**: Phase 1, Phase 2 and US1. All 44 dialogs open and close under test, which already catches most breakages.
- Then US2 for behaviour, US3 to wire the checks into the commands, and US4 to tidy up the issues list.

## Implementation notes (2026-11-29)

- **Waiting for drawing**: `updatePromise()` only waits for the quick redraw of changed measures. Markings get their place on the page, which selecting them with Alt+Right needs, only in the full redraw (`renderPromise()`). So `openMarking` waits for the full redraw first; everything else uses the quick one.
- **Starting score**: a measure of rests. Entering a pitch moves the selection to the next note, so "two notes" is `c c ← ← Shift+→`.
- **Finding controls**:
  - Controls are matched by exact name inside the dialog id (`smoo-vue-modal-container-<n>-<name>`; the font picker adds `fontpick-` in front; a few ids are bare).
  - `text=` finds a control by its text, `css=` by a selector, and `button=` finds the button beside a label (for buttons without ids, DLG-011).
  - Toggles keep their state in the `is-on` class of the switch around the checkbox, not in `checked`.
  - Message boxes title themselves with `.dialog-label`, not `.dlg-title`.
- **Apply modes**: most dialogs apply changes as they are made (`live`). Only some apply on OK:
  - add measures, time signature, key signature, paste special, delete special, custom tuplet, beam groups;
  - show/hide staves, instrument, tab stave, new part.
  
  The text editors put text in the score when editing ends.
- **Test-only additions in Demos**:
  - the `window.smoApp` hook;
  - `localCopies` in `openPage`, which answers the library index request with `scores/library/smoLibrary.json`;
  - a `window.print` stub;
  - a 15-second action timeout for the dialog checks.
- **Demos page fix**: the application-mode pages now load `jszip.js` like the Smoosic application page (DLG-002).
- **Smoosic fixes (trivial)**: DLG-001 (`ornaments.vue`), DLG-009 (`noteHead.ts`) and DLG-010 (`scoreId.ts`). Against the published 2.0.5 they are marked `fixedInSource`.
- **Open problems**, for a later feature, are in `issues.md`: DLG-003 to DLG-008, DLG-011 and DLG-012. DLG-006, DLG-007 and DLG-008 are marked `knownIssue` on their checks.
- **Shell**: the Bash tool's wrapper broke on commands containing non-ASCII characters (`›`) or `$0`, so log summaries were done with a script file.
