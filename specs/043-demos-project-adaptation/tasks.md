# Tasks: Adapt Smoosic and Demos for Regression Testing and Feature Demos

**Input**: Design documents from `/specs/043-demos-project-adaptation/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/commands.md](contracts/commands.md), [contracts/page-contract.md](contracts/page-contract.md), [quickstart.md](quickstart.md)

**Tests**: The checks are the product of this feature, so there are no separate test tasks. Each story ends by running its own check command.

**Paths**: `Demos/...` means the sibling repository `d:\github\org\Demos`. Other paths are in this repository. Keep the user's uncommitted Demos changes (`package.json` smoosic 2.0.5, rebuilt `build/demo.js`, `package-lock.json`, `src/asyncDemo.ts`). Commit nothing.

**Format**: `- [ ] [ID] [P?] [Story] Description with file path`

## Phase 1: Setup

- [X] T001 Add `@playwright/test` as a development dependency in `Demos/package.json` (`npm install -D @playwright/test` in `Demos`), then `npx playwright install chromium`. Check that `"smoosic": "2.0.5"` is still there afterwards.
- [X] T002 [P] Create `Demos/playwright.config.ts`:
  - `testDir: 'checks'`, Chromium project only, `workers: 1`;
  - viewport 1280×1600, `deviceScaleFactor: 1`;
  - `expect.toHaveScreenshot: { threshold: 0.2, maxDiffPixelRatio: 0.001, animations: 'disabled', caret: 'hide' }`;
  - HTML reporter to `checks/report` (open: never), plus the list reporter;
  - `webServer: { command: 'node server.js', port: 3001, reuseExistingServer: true }`, passing `SMOOSIC_SOURCE` through.

  Add `checks/report/` and `test-results/` to `Demos/.gitignore`.

## Phase 2: Foundational (blocks all stories)

- [X] T003 In `Demos/server.js`:
  - serve `/smoosic-styles/` from `node_modules/smoosic/src/styles`, or from `../Smoosic/src/styles` when `process.env.SMOOSIC_SOURCE === 'local'`;
  - serve `/vendor/` from `node_modules/jquery/dist`;
  - keep the static root;
  - log which styles folder is used.
- [X] T004 In `Demos/build/build.js`:
  - accept a `local` command. It sets `resolve.alias.smoosic = path.resolve(BASE_DIR, '../Smoosic')` and uses `tsconfig-local.json` for ts-loader.
  - after a successful build, write `build/smoosic-source.json` `{ source, version, path, builtAt }`, reading `version` from the chosen Smoosic `package.json`.
  - exit non-zero when `stats.hasErrors()`.

  Create `Demos/tsconfig-local.json`, extending `tsconfig.json` with `baseUrl: "."` and `paths: { "smoosic": ["../Smoosic/types/src/application/exports.d.ts"] }`.
- [X] T005 In `Demos/src/runner.ts`, add the status wrapper from [contracts/page-contract.md](contracts/page-contract.md):
  - set `window.smoDemo = { status: 'running', smoosic }`, with `smoosic` fetched from `../build/smoosic-source.json` and an empty object if that fails;
  - add `error` and `unhandledrejection` listeners that set `error`;
  - run the entry, then await `view.renderPromise()` when the entry returns an application or view, then `document.fonts.ready`;
  - set `done` and `pages` (the count of `[id^="smoosic-svg-div-"]`).

  Wrap every existing entry with it, and make entries return their `SuiApplication` where they have one (`mainApp.run`, `syncDemo.run`, `asyncDemo.run`, `customMenuApp.run`, and the `asyncLoad*` methods).
- [X] T006 [P] Create `Demos/checks/helpers.ts` with shared fixtures:
  - `openPage(page, path)` blocks every request whose host is not `localhost:3001`, collects them, collects `pageerror` and console `error` messages, navigates, and waits up to 60 s for `window.smoDemo.status !== 'running'`. It returns `{ status, error, pages, qunit, smoosic, blocked, errors }`.
  - a `test.beforeAll` that reads `build/smoosic-source.json` and prints the report header from [contracts/commands.md](contracts/commands.md) (`Smoosic source: ...`).

**Checkpoint**: `npm run build` still bundles; `window.smoDemo` reaches `done` on `syncDemo.html`.

## Phase 3: User Story 1 - Demos build and run against the current Smoosic (P1)

**Goal**: the build is clean, and all seven pages render offline with no errors (FR-001 to FR-006).

**Independent Test**: `npm run typecheck` and `npm run check:pages` pass; quickstart section 1.

- [X] T007 [US1] Fix `Demos/src/asyncDemo.ts:182`: pass the previous layout as the second argument of `view.setGlobalLayout`, using a copy of `view.score.layoutManager!.getGlobalLayout()` taken before the call. Keep the comment and the 60% scale.
- [X] T008 [US1] Run `npx tsc --noEmit -p .` in `Demos`. Fix every remaining error with the current Smoosic interface, keeping each demo's visible behavior. If a needed name is not exported by `smoosic`, note it for T031.
- [X] T009 [P] [US1] Copy the files the demos fetch from `../SmoScores` into `Demos/scores/`, keeping their sub-paths:
  - `hymns/Precious Lord.json`;
  - `Beethoven_AnDieFerneGeliebte.xml`;
  - `miditest/ties.mid`, `miditest/triplet.mid` and `miditest/keytime.mid` (from `SmoScores/miditest` or the root copies).
- [X] T010 [US1] Point the demos at the local copies:
  - `runner.asyncLoadFile` and `runner.asyncLoadXml` in `Demos/src/runner.ts`, and the paths in `Demos/src/fileConversionDemo.ts`, use relative URLs `../scores/...`.
  - `fileConversionDemo.ts`: keep the existing QUnit asserts, add `QUnit.on('runEnd', ...)` filling `window.smoDemo.qunit` and setting `done` (failures: module, name, message, expected, actual), and capture failures with `QUnit.log`.
- [X] T011 [US1] In all seven `Demos/test/*.html`:
  - load the Smoosic stylesheets from `/smoosic-styles/<file>.css` instead of `https://smoosic.github.io/Smoosic/src/styles/`;
  - load jQuery from `/vendor/jquery.slim.js` instead of `code.jquery.com`;
  - keep the local `../styles/*.css` and the `<audio>` tags.

  Point `Demos/styles/fonts.css` font URLs at `/smoosic-styles/fonts/...`.
- [X] T012 [US1] Add scripts to `Demos/package.json`: `typecheck` (`tsc --noEmit -p .`), `typecheck:local` (`tsc --noEmit -p tsconfig-local.json`), `build:local` (`node ./build/build.js local`), `check:pages` (`playwright test checks/pages.spec.ts`), `check:report` (`playwright show-report checks/report`).
- [X] T013 [US1] Create `Demos/checks/pages.spec.ts`: one test per page in the [page contract](contracts/page-contract.md) table checked by "pages". It uses `openPage` and asserts `status === 'done'`, no `errors` other than blocked audio samples, and `pages > 0` for score pages (for the QUnit page, `qunit.failed === 0`).
- [X] T014 [US1] Run `npm run typecheck`, `npm run build` and `npm run check:pages` in `Demos`, and fix until they pass. Confirm `git -C ../Demos diff package.json` still shows `2.0.5`.

**Checkpoint**: User Story 1 works on its own.

## Phase 4: User Story 2 - Logical regression checks (P2)

**Goal**: one command runs QUnit checks of the packaged interface, offline, reporting every failure (FR-007 to FR-011).

**Independent Test**: `npm run check:logic` passes; a broken expectation is named; quickstart section 2.

- [X] T015 [P] [US2] Choose and copy at least six reference scores from `../SmoScores` into `Demos/scores/` (candidates: `hymns/Precious Lord.json`, `piano/BachInvention.json`, `piano/Joplin-Entertainer.json`, `piano/Gnossienne3-3.json`, a `messiah/` movement, `piano/Bach WTC-3.json`). Write `Demos/scores/manifest.json` as in [data-model.md](data-model.md). Pick them so that the union of `covers` includes every FR-017 category: inspect each score's JSON for tuplets, lyrics, endings, clefs and so on, and record what it really has.
- [X] T016 [US2] Create `Demos/src/checks/common.ts`:
  - load the manifest and a score file with `fetch`;
  - `scoreShape(score)` returns staves → measures → per voice, per note `{ ticks, noteType, pitches }`, using only `smoosic` exports;
  - `startLibrary()` runs `SuiApplication.configure({ mode: 'library', domContainer })` on a hidden container and returns the view.
- [X] T017 [US2] Create `Demos/src/checks/roundTrip.ts`, with one QUnit module per manifest entry and format in `roundTrip`:
  - `smo`: `SmoScore.deserialize(JSON.stringify(score.serialize()))`;
  - `xml`: `XmlToSmo.convert(SmoToXml.convert(score))`;
  - `midi`: only if the library exports a SMO-to-MIDI writer; otherwise drop `midi` from the manifest and note why.

  Each compares `scoreShape` before and after: measure counts and note durations always; pitches for `smo`, and for `xml` where MusicXML keeps them.
- [X] T018 [US2] Create `Demos/src/checks/edits.ts`. With the library view on a default score, script edits through the view: `batchDurationOperation('halveDuration')`, `setPitchesPromise`, `transposeSelections(12)`, `addMeasure`. Assert the resulting shape, then `undo` each and assert the shape equals the original.
- [X] T019 [US2] Create `Demos/src/checks/manifest.ts`: QUnit test that every manifest `file` loads, that the union of `covers` includes every FR-017 value, and that at least six entries have `pages`.
- [X] T020 [US2] Add `runner.logicChecks()` to `Demos/src/runner.ts` (registers the modules from `src/checks/*`, `QUnit.on('runEnd')` → `window.smoDemo`, `QUnit.start()`), and create `Demos/test/logic.html` (QUnit css and js from `../build/`, `#qunit`, `#qunit-fixture`, hidden score container, local styles).
- [X] T021 [US2] Create `Demos/checks/logic.spec.ts`: for `logic.html` and `fileConversionDemo.html`, `openPage` and then assert `status === 'done'`, `blocked` contains no `/scores/` or `.json`/`.xml`/`.mid` request, and `qunit.failed === 0`. On failure, the assertion message lists every failure as `module › name: message (expected X, actual Y)`. Add `check:logic` to `Demos/package.json`.
- [X] T022 [US2] Rebuild and run `npm run check:logic` until it passes. Then temporarily break one expectation and confirm the report names it and the other tests ran, and restore it.

## Phase 5: User Story 3 - Visual regression checks (P2)

**Goal**: one picture per score page, compared with approved baselines (FR-012 to FR-017).

**Independent Test**: two runs with no change pass; a changed score is reported with three images; quickstart section 3.

- [X] T023 [US3] Create `Demos/src/referenceScore.ts` and `runner.referenceScore()`:
  - read `?score=<name>`, find it in the manifest, and load the file (`SmoScore.deserialize`, or `XmlToSmo` for `.xml`);
  - set `layoutManager.globalLayout.zoomScale = 1`;
  - `SuiApplication.configure({ mode: 'library', initialScore: score, domContainer })`;
  - return the application.

  Create `Demos/test/reference.html`, styled like `syncDemo.html` with local styles.
- [X] T024 [US3] Create `Demos/checks/visual.spec.ts`:
  - For each manifest entry with `pages`, add a test `<name>`. It opens `reference.html?score=<name>`, asserts `done`, and for each listed page `N` runs `expect(page.locator('#smoosic-svg-div-N')).toHaveScreenshot('<name>-p<N>.png')`.
  - Add the same for `syncDemo.html` and `asyncDemo.html`, covering all their pages.
  - Fail if a listed page doesn't exist.

  Add scripts `check:visual` (`playwright test checks/visual.spec.ts`) and `check:approve` (`playwright test checks/visual.spec.ts --update-snapshots`).
- [X] T025 [US3] Run `npm run check:approve` to create the baselines, and look at a few of the PNGs to confirm they show the whole page. Then run `npx playwright test checks/visual.spec.ts --repeat-each 10`. If any run differs, find the cause (fonts, timing, scroll) and fix it in `runner.ts`, `referenceScore.ts` or the config; only raise the tolerance as a last resort, noting the reason in `playwright.config.ts`.
- [X] T026 [US3] Confirm that a deliberate change is caught. Change one pitch in a copy of one reference score, run `check:visual`, check that the HTML report shows expected, actual and diff for that score and page, and restore the score. Confirm `npm run check:approve -- --grep <name>` touches only that score's baselines.

## Phase 6: User Story 4 - Catch drift against the local Smoosic (P2)

**Goal**: one command tests the Demos against the unreleased `../Smoosic`, and the report says which source was used (FR-018 to FR-020).

**Independent Test**: `npm run test:demos` in Smoosic passes with `Smoosic source: local`; a changed signature fails; quickstart section 4.

- [X] T027 [US4] Add scripts to `Demos/package.json`:
  - `check`: `npm run build && npm run typecheck && npm run check:pages && npm run check:logic && npm run check:visual`;
  - `check:local`: the same with `build:local` and `typecheck:local`, and `SMOOSIC_SOURCE=local` for the Playwright steps. Use `cross-env` only if needed; otherwise set it in `playwright.config.ts` from `build/smoosic-source.json`.
- [X] T028 [US4] Add `"test:demos": "npm --prefix ../Demos run check:local"` to `package.json` in Smoosic, after `test:paste-into-measure`.
- [X] T029 [US4] Run `npm run build` in Smoosic, then `npm run test:demos`. Fix until it passes, and check that the header says `local`. A failure in `typecheck:local` caused by a Smoosic declaration under `types/` that is out of date with the source goes to T031.
- [X] T030 [US4] Prove that drift is caught. Temporarily add a required parameter to a method that a demo calls in `types/src/render/sui/scoreViewOperations.d.ts`, run `npm --prefix ../Demos run typecheck:local`, confirm it fails naming the demo file and line, and restore the declaration.
- [X] T031 [US4] Fix every gap found in T008 and T029: missing exports go in `src/application/exports.ts`, `typedoc.ts`, `types/typedoc.d.ts` and `types/src/application/exports.d.ts`; out-of-date declarations go under `types/`. Changes must be additions only. Run `npx tsc --noEmit -p .` in Smoosic. Record "none" if nothing was needed.
- [X] T032 [US4] Add a new dated entry (`11-28-2026`) at the top of `changes.md` in Smoosic:
  - the Demos regression checks and `npm run test:demos`;
  - an **API changes** list, starting with `SuiScoreViewOperations.setGlobalLayout(layout, previousLayout)` (the previous layout is now required) and any addition from T031;
  - one sentence saying that later entries list public signature changes the same way.

## Phase 7: User Story 5 - Feature demos (P3)

**Goal**: two scripted demos of 2.0.5 features, checked logically and visually (FR-021, FR-022).

**Independent Test**: both pages run; they appear in `check:pages`, `check:visual` and `check:logic`; quickstart section 5.

- [X] T033 [P] [US5] Create `Demos/src/timeSignatureDemo.ts`, in the style of `asyncDemo.ts` with comments:
  - start library mode and use a default score with two 4/4 measures of eight quarter notes with pitches;
  - select both measures and call `view.setTimeSignature(new SmoTimeSignature({...3/4}), { applyTo: 'Selected', preserveMusic: true })`;
  - return the application.

  Add the `runner.timeSignatureDemo` entry and `Demos/test/timeSignatureDemo.html`. If `SmoTimeSignature` isn't exported from `smoosic`, record it for T031.
- [X] T034 [P] [US5] Create `Demos/src/beamGroupsDemo.ts`:
  - start library mode, use `view.fillMeasures(...)` to make eighth notes in two measures, set pitches;
  - `view.setBeamGroups([3, 3, 2], 'selections')` on the first measure;
  - leave the second with default beaming for contrast;
  - return the application.

  Add `runner.beamGroupsDemo` and `Demos/test/beamGroupsDemo.html`. Check the exact `MeasureFillType` and group units in `src/render/sui/scoreViewOperations.ts` (`fillMeasures`, `setBeamGroups`) before writing.
- [X] T035 [US5] Add both pages to `Demos/checks/pages.spec.ts` and `Demos/checks/visual.spec.ts`. Create `Demos/src/checks/featureDemos.ts`:
  - QUnit tests that run each demo's steps on a hidden library view;
  - time signature: three measures, every measure 3/4, the same pitch sequence;
  - beam groups: the first measure's beam groups as set.

  Register it in `runner.logicChecks`. Run `npm run check:approve -- --grep "timeSignatureDemo|beamGroupsDemo"`, then `npm run check`.

## Phase 8: Polish

- [X] T036 [P] Update `Demos/README.md`:
  - which Smoosic version it matches;
  - install steps including `npx playwright install chromium`;
  - the demo list with the two feature demos and `reference.html`/`logic.html`;
  - the commands table from [contracts/commands.md](contracts/commands.md);
  - how to approve baselines;
  - that checks block the network and audio is not checked.
- [X] T037 [P] Update the list of entry points in the `runner.ts` header comment, and regenerate Demos declarations with `npm run types` if `types/` is tracked for them (it is: `types/src/*.d.ts`).
- [X] T038 Run the whole set:
  - in Demos, `npm run check` and `npm run check:local`;
  - in Smoosic, `npx tsc --noEmit -p .` and the suites `test:rebar-measures`, `test:beam-groups`, `test:measure-fill`, `test:score-archive` (they must be unchanged).

  Record the timings against SC-001 (under 10 minutes) and SC-003 (logic under 5 minutes).
- [ ] T039 Walk through [quickstart.md](quickstart.md) sections 1 and 5 by eye in a normal browser (manual): each page looks right, and the feature demos show their feature. Record findings.

## Dependencies and order

- Phase 1 → Phase 2 → US1 (T007–T014). US1 is the MVP.
- US2 needs US1 (pages offline, status signal). T015 can start any time after T009.
- US3 needs T015 (manifest) and US1. Baselines (T025) only after the pages are offline (T011).
- US4 needs the check scripts from US1–US3 (T012, T021, T024).
- US5 needs US1 and the check specs (T013, T021, T024). T033 and T034 can be written in parallel.
- T031 collects gaps from T008, T029, T033 and T034, and runs after them.
- Polish runs last.

## Parallel opportunities

- T002 with T001's install; T006 with T003–T005.
- T009 and T015 (copying data) alongside code tasks.
- T033 and T034 (different files).
- T036 and T037.

## Implementation strategy

- **MVP**: Phases 1–3. The Demos build and every page runs offline with a status signal and a page check.
- Then logic checks (US2), visual checks (US3), the local drift check (US4) and feature demos (US5). After each phase, run its check command and `npm run check:pages`.

## Format check

All 39 tasks start with a checkbox and an ID. Story phases carry `[US1]`–`[US5]`; setup, foundational and polish tasks carry none. Every task names a file or folder.

## Implementation notes (2026-11-28)

- **Smoosic bugs found and fixed in the source**:
  - Saving MusicXML needed `XSLTProcessor`, which current Chromium (and so Chrome and Edge) no longer has. Fixed with a `smoSerialize.indentXml` fallback in `src/common/serializationHelpers.js`.
  - A sound font that cannot load gave an uncaught rejection in application mode. Fixed in `SuiSampleMedia.samplePromise`, `src/render/audio/samples.ts`.

  Against the published 2.0.5 the affected checks are marked expected-to-fail (`sampleLoadingBug` in `checks/helpers.ts`, `xsltBug` in `src/checks/logicChecks.ts`). They report once a release has the fixes.
- **Splash screen**: Smoosic shows one for a second at start, so the visual checks wait for `.modal.show` to close.
- **Tolerance**: `maxDiffPixels: 20` (with `threshold: 0.2`), not `maxDiffPixelRatio: 0.001`, which let a one-note change (78 pixels) through. 120 of 120 pictures matched over `--repeat-each 10`. The viewport is 1700×2200 so a whole page fits.
- **T034**: the beam groups demo builds its 7/8 measures in code instead of using `fillMeasures`, which fills with rests, and rests don't beam.
- **T017**: MIDI plays the repeats out, so the MIDI check only reads back what was written (staves and measures exist), on three scores.
- **T031**: no export was missing. One declaration was added: `smoSerialize.indentXml`.
- **Timings**: `npm run check` 59 s, `npm run test:demos` 62 s, logic checks 11 s.
