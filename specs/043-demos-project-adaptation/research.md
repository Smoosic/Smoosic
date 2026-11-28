# Research: Adapt Smoosic and Demos for Regression Testing and Feature Demos

What the Demos project has today (looked at 2026-11-28):

- `test/` has seven pages, one per demo: `demo.html` (the full editor), `syncDemo.html`, `asyncDemo.html`, `demoMenuDialog.html`, `fileConversionDemo.html`, `loadFileDemo.html` and `loadXml.html`. These are the visual test pages: each one is opened in a browser and looked at. `fileConversionDemo.html` is also a logical test page: it runs QUnit modules (load, convert to MusicXML and back, MIDI ties, MIDI key signature, MIDI tuplet) against the running view.
- `build/build.js` bundles `index.ts` and `src/*.ts` with webpack and ts-loader into `build/demo.js`, a UMD library named `demo`. `build/qunit.js` and `build/qunit.css` are checked in. `server.js` serves the folder on port 3001.
- `package.json` asks for `smoosic` 2.0.5 from npm, an uncommitted change from 1.0.44. Other uncommitted changes are a rebuilt `build/demo.js`, `package-lock.json`, and a whitespace-only change in `src/asyncDemo.ts`.
- `npx tsc --noEmit -p .` gives one error against 2.0.5: `src/asyncDemo.ts(182,16): TS2554: Expected 2 arguments, but got 1`. `SuiScoreViewOperations.setGlobalLayout(layout, previousLayout)` now needs the previous layout too.
- Every page loads stylesheets from `smoosic.github.io`, jQuery from `code.jquery.com`, and sound samples from `smoosic.github.io/SmoSounds`. Four demos load scores or MIDI files from `smoosic.github.io/SmoScores`. Nothing works offline.
- The installed `node_modules/smoosic` package includes `src/styles` (stylesheets, fonts, font metrics) and `build/smoosic.js`. Its `build/smoosic.js` is byte-identical to this repository's current build.
- A local checkout of SmoScores is at `../SmoScores`. It holds the scores and MIDI files that the demos fetch (for example `hymns/Precious Lord.json`, `Beethoven_AnDieFerneGeliebte.xml`, `miditest/ties.mid`, `triplet.mid`, `keytime.mid`, `piano/BachInvention.json`, `piano/Joplin-Entertainer.json`).
- No browser automation is installed in either repository. Microsoft Edge is installed on the maintainer's machine. Node is v22.19.

## R1. Where the checks run, and how the existing pages are used

**Decision**: Keep the seven pages as the human-viewable demos and make them the base of the automated checks. A browser runner (R2) opens the pages. It waits for a "done" signal that the demo sets (R5), records uncaught errors, and then:
- for the scripted demos, takes pictures of the finished score;
- for QUnit pages (the existing `fileConversionDemo.html` and a new `test/logic.html`), reads the QUnit results.

New pages are added beside them in `test/`: a reference-score page and the feature demo pages.

**Rationale**: The user pointed to `../Demos/test` as the visual tests, and the file conversion page already shows the QUnit pattern for logical checks. Driving these same pages means that what a person sees and what the checks test can't drift apart. The Smoosic bundle needs a DOM, a window and fonts, so checks of the packaged library have to run in a browser. Smoosic's own Node tests run the TypeScript source, not the bundle.

**Alternatives considered**: Running the logical checks in Node with jsdom. The bundle's rendering, fonts and Vue parts would not behave as in a browser, and it would duplicate what `Smoosic/tests` already does. Writing new test-only pages and leaving the demos alone. That repeats the setup code, and the demos would rot again unnoticed.

## R2. Browser automation and picture comparison

**Decision**: Add `@playwright/test` to the Demos project as a development dependency, using Playwright's bundled Chromium (installed with `npx playwright install chromium`). Use its built-in `expect(locator).toHaveScreenshot()` for the visual checks:
- It stores baselines next to the spec and compares pixels with a threshold.
- On failure it writes the expected, actual and diff images into the HTML report.
- `--update-snapshots` is the explicit approval step. Combined with `--grep <score>`, it replaces only the chosen scores.

The configuration fixes:
- viewport 1280×1600 and `deviceScaleFactor: 1`;
- `animations: 'disabled'` and caret hidden;
- per-picture tolerance `threshold: 0.2`, `maxDiffPixelRatio: 0.001`;
- `workers: 1`, so rendering timing is not affected by parallel pages;
- `webServer` starts `server.js` on port 3001.

**Rationale**: One tool covers driving the pages, waiting, collecting console errors, comparing pictures, reporting differences with three images, and approving baselines. That covers FR-012 to FR-016 without writing a comparer. The bundled Chromium is pinned by the Playwright version, so every machine that uses the same lock file draws with the same engine (FR-016).

**Alternatives considered**:
- Puppeteer with pixelmatch and pngjs. It needs a hand-written comparer, report and approval flow.
- The installed Edge through `channel: 'msedge'`. It saves a download, but Edge updates itself, so baselines would break on browser updates.
- Comparing SVG text instead of pictures. That is fragile with IDs, floating point and attribute order, and it misses font problems.

**Note**: Playwright names baselines per platform (`-win32`). This feature records Windows baselines. A Linux CI machine would add its own baselines later. The spec puts cross-browser and CI out of scope.

## R3. Working offline and staying the same from run to run

**Decision**:
- Copy the scores and MIDI files the demos and checks need from `../SmoScores` into `Demos/scores/`, and change the demos to load them by relative URL.
- Change the pages to load the Smoosic stylesheets from the installed package (`server.js` serves `node_modules/smoosic/src/styles` at `/smoosic-styles/`) and jQuery from `node_modules/jquery/dist` (served at `/vendor/`).
- During checks, the runner aborts every request that does not go to `localhost:3001`. It lists the aborted URLs in the report, and a list that is not empty fails the logical checks.
- Sound samples (the `<audio>` tags) keep their remote URLs for people using the demos. In checks they are aborted, which Smoosic already handles by falling back.

**Rationale**: This meets FR-010 and SC-008, the remote-file edge case, and FR-016 (fonts from the network are the most likely cause of picture noise). Copying from the local SmoScores checkout needs no network at implementation time.

**Alternatives considered**: Keeping remote URLs and caching them with Playwright's HAR replay. That is harder to understand and still breaks for a person opening the page offline. Copying the styles into the Demos repository. They would go stale; serving them from the installed package keeps them matched to the Smoosic version.

## R4. Testing against the local, unreleased Smoosic

**Decision**: The Demos build takes an option: `node ./build/build.js local`, also used by `npm run build:local`.
- With it, webpack aliases `smoosic` to `../Smoosic` (its `package.json` `main` is `build/smoosic.js`), and ts-loader uses a new `tsconfig-local.json`. That file extends `tsconfig.json` with `paths: { "smoosic": ["../Smoosic/types/src/application/exports.d.ts"] }`, so the types come from the local declarations too.
- `server.js` serves `/smoosic-styles/` from the same source: `SMOOSIC_SOURCE=local` switches it to `../Smoosic/src/styles`.
- The build writes `build/smoosic-source.json` with `{ source, version, path, builtAt }`. The check runner prints it at the start of the report and attaches it, so every run states which Smoosic it used (FR-018). Pages show it in the browser console.
- `npm run check:local` runs the local build, the local type check, and both kinds of check. `npm run check` does the same with the published package (FR-019).
- In Smoosic, a `test:demos` script runs `npm --prefix ../Demos run check:local` after `npm run build` (User Story 4).

**Rationale**: An alias needs no `npm link`. It doesn't touch `node_modules` or the `package.json` version, so nothing changes the user's committed dependency, and switching back is just the other command. Using the local declarations is what makes a changed signature fail the build (SC-007).

**Alternatives considered**: `npm link` or `npm install ../Smoosic`. These change `package.json`, `package-lock.json` and `node_modules`, so they're easy to commit by mistake and slow to switch back. Packing a tarball. That's slower and adds a step to every check.

**Risk**: Smoosic's declarations in `types/` are hand-edited. If one lags behind the source, the local type check reports a false failure or misses a real one. The plan treats a failure there as a Smoosic declaration bug to fix, which is useful in its own right.

## R5. Knowing when a page is finished

**Decision**: `runner.ts` wraps every demo entry point in one helper:
- It sets `window.smoDemo = { status: 'running' }`.
- When the demo's promise ends, it awaits `view.renderPromise()` when a view exists, then `document.fonts.ready`, then sets `status: 'done'`.
- If anything throws, it sets `status: 'error'` with the message. Unhandled rejections are recorded too.
- The application-mode demo sets `done` once `configure` resolves and the first render promise resolves.
- QUnit pages set `done` from `QUnit.on('runEnd')`, with `window.smoDemo.qunit` holding the counts and each failed test's module, name, message, expected and actual.

The runner waits for `status !== 'running'` with a 60-second limit.

**Rationale**: Rendering, font loading and score loading are all asynchronous (edge case and FR-014). A signal the page sets itself is exact, where a fixed wait is too slow or too short. `renderPromise()` already exists on `SuiScoreView` and is used by the async demo.

**Alternatives considered**: Waiting for the network to go idle. That isn't enough, because Smoosic renders on a timer after loading. Polling for the SVG page divs. They appear before rendering is finished.

## R6. Pictures per page

**Decision**: Smoosic draws each page in its own `div#smoosic-svg-div-N` (see `SvgPageMap.addPage` in `src/render/sui/svgPageMap.ts`). The visual check takes one picture per such div, named `<score>-p<N>.png`, so a difference names the score and page (FR-013 and the several-pages scenario). The reference page sets the score's `zoomScale` to 1 before rendering, so the window size doesn't change the drawing.

**Alternatives considered**: One full-page picture per score. It's large, and a difference couldn't be pinned to a page.

## R7. Reference scores and feature demos

**Decision**:
- **Reference scores**: at least six scores copied from `../SmoScores` into `Demos/scores/`, listed in `scores/manifest.json` with the features each one covers and the pages to compare. Candidates are Precious Lord (hymn), BachInvention, Joplin-Entertainer, Gnossienne3-3, a Messiah movement and Bach WTC-3. The final choice is made while implementing, by checking each FR-017 category against the manifest. The two scripted demos (`syncDemo` and `asyncDemo`) are also compared as rendered.
- **Feature demos**: two new scripted demos of features in 2.0.5:
  - `timeSignatureDemo` uses `setTimeSignature(ts, { applyTo, preserveMusic: true })` to turn two 4/4 measures into three 3/4 measures.
  - `beamGroupsDemo` uses `setBeamGroups(groups, scope)`, plus `fillMeasures` to make the measures to beam.

  Each feature demo has its own page in `test/`, a link from the README demo list, a picture in the visual checks and a logical check of its result (FR-021, FR-022).

**Rationale**: The scores already in SmoScores are real music that covers the categories. The two features are the most recent and both have view methods in the published API (`SuiScoreViewOperations.setTimeSignature`, `setBeamGroups`, `fillMeasures`).

## R8. Logical checks

**Decision**: A new `test/logic.html` loads `build/demo.js` and QUnit and runs `demo.runner.logicChecks()`. Its modules live in `src/checks/*.ts`. They start Smoosic in library mode in a hidden container and use only names imported from `smoosic`. The first set:
- Round trip of each reference score through SMO JSON (`serialize` and `SmoScore.deserialize`), MusicXML (`SmoToXml` and `XmlToSmo`), and MIDI out and back where the library supports it. The comparison covers staff count, measure count, and per note: duration, pitches and rest or note.
- The existing file-conversion checks, moved to local files.
- Scripted edits through the view (change duration, set pitches, transpose, add a measure) with the result compared and then `undo` compared with the original.
- The result of each feature demo.

A Playwright spec (`checks/logic.spec.ts`) opens `logic.html` and `fileConversionDemo.html`, waits for `runEnd`, and fails with the list of failed tests. QUnit keeps running after a failure, which meets FR-011.

**Rationale**: QUnit is already a dependency, is checked in, and is used by a page. A person can open `logic.html` and see the results without Playwright.

## R9. Changes on the Smoosic side

**Decision**:
- Add a `test:demos` script to `package.json` (R4).
- Add an "API changes" list to the next `changes.md` entry, with `setGlobalLayout(layout, previousLayout)` as its first item. State in the entry that later entries list public signature changes this way (FR-020).
- Fix any export or declaration gap the Demos turn up, in `src/application/exports.ts` and its hand-edited declaration, without removing anything (FR-005). None is known today: all names the demos import resolve against 2.0.5.

No change to `src/smo` or `src/render`.

## Constitution notes

- **Principle 1 (serialization)**: the logical checks add round-trip coverage of the packaged library. No serialized format changes.
- **Principle 2 (logic tests)**: source-level tests stay in `Smoosic/tests`. The Demos checks are in addition to them, as the constitution's ecosystem section says ("visual regression tests, or anything else using the UI or headless browser, would be done here").
- **Principle 3 (render performance)**: no rendering code changes.
- **Principle 4 (dependencies)**: no new dependencies in Smoosic. Playwright is a development dependency of Demos only.
