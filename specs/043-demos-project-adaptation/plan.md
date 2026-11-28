# Implementation Plan: Adapt Smoosic and Demos for Regression Testing and Feature Demos

**Branch**: `043-demos-project-adaptation` (the work is on `main` in both repositories) | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/043-demos-project-adaptation/spec.md`

## Summary

Bring the Demos project (`../Demos`) back in step with Smoosic 2.0.5 and turn its demo pages into automated checks. The first fix is `setGlobalLayout(layout, previousLayout)` in the async demo. The pages are then made offline-capable: scores are copied from `../SmoScores`, and stylesheets and jQuery are served locally. Every page gets a "done" signal. Playwright with its bundled Chromium drives the pages in three ways:
- page checks: no errors and every page finishes;
- logical checks: QUnit pages that use only the packaged Smoosic interface;
- visual checks: one picture per score page, compared with approved baselines.

A build option switches the Demos to the local `../Smoosic` build and declarations, and one command runs everything, so signature drift is caught before release. Two feature demos (time signature with Preserve music, and beam groups) are added and checked. On the Smoosic side the changes are small: a `test:demos` script, an "API changes" list in `changes.md`, and any export or declaration gaps the Demos find. Decisions are in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node 22.19, ES2020 target in the browser

**Primary Dependencies**:
- Demos: `smoosic` 2.0.5 (npm), webpack 5 with ts-loader, express 5, QUnit 2.22 (all existing); new `@playwright/test` (development only) with its bundled Chromium.
- Smoosic: none added.

**Storage**: Files only. Reference scores in `Demos/scores/` with `manifest.json`; PNG baselines in `Demos/checks/visual.spec.ts-snapshots/`; `build/smoosic-source.json`. See [data-model.md](data-model.md).

**Testing**: Playwright test runner for page, logic and visual checks; QUnit inside the logic pages; `tsc --noEmit` for the type checks. Smoosic's own ts-node suites are unchanged and must still pass.

**Target Platform**: Chromium (Playwright-pinned) on the maintainer's Windows machine. Baselines are recorded for `win32`. The demo pages themselves keep working in any modern browser.

**Project Type**: Two sibling repositories. Smoosic is a library and application; Demos is a demo and test web project that consumes the packaged library.

**Performance Goals**: Logical checks under 5 minutes (SC-003). The full `check` under about 10 minutes for six or more reference scores. Each page reaches `done` within 60 seconds.

**Constraints**:
- Checks don't touch the network (SC-008).
- No false visual differences across 10 runs (SC-004).
- Uncommitted user changes in `../Demos` are kept (FR-004).
- Demos imports only from `smoosic`, never Smoosic source paths.
- Smoosic's public API changes are only additions (FR-005).

**Scale/Scope**: 7 existing pages plus 4 new pages (`reference`, `logic`, two feature demos); at least 6 reference scores; about 20 to 40 QUnit tests in the first set.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
|-----------|-------|--------|
| #1 Serialization | No serialized format changes. The logical checks add round-trip coverage (SMO JSON, MusicXML, MIDI) of the packaged library. | Pass |
| #2 Editing and transformation logic tested | Source-level transform tests stay in `Smoosic/tests` and are unchanged. The Demos logical checks add consumer-level checks of edits and undo. | Pass |
| #3 Rendering performance | No change to `scoreRender.ts`, `renderState.ts` or `render/vex`. The checks only wait for rendering to finish. | Pass |
| #4 Logical dependencies | Nothing added to `src/smo` or `src/render`. Playwright is a Demos development dependency only. Smoosic gains no dependency. | Pass |
| Ecosystem: UI and browser tests belong in Demos | Visual, page and browser-based logical checks are put in `../Demos`, as the constitution names it. | Pass |
| Lower priority of rendering regression | Visual checks are separate (`check:visual`), and a picture difference never blocks the logic or page checks from running. | Pass |

**Post-design re-check**: still passes. The design adds no Smoosic runtime code. The only possible Smoosic code changes are additive exports and declaration fixes (R9).

## Project Structure

### Documentation (this feature)

```text
specs/043-demos-project-adaptation/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── commands.md
│   └── page-contract.md
├── checklists/requirements.md
└── tasks.md            # created by /speckit-tasks
```

### Source Code

```text
../Demos/                          # sibling repository (most of the work)
├── package.json                   # + @playwright/test, scripts: build:local, typecheck(:local), check*, keeps the user's smoosic 2.0.5 bump
├── tsconfig-local.json            # new: paths smoosic -> ../Smoosic/types/src/application/exports.d.ts
├── playwright.config.ts           # new: Chromium, 1280x1600, dpr 1, workers 1, webServer server.js, tolerance
├── server.js                      # + /smoosic-styles (published or local), /vendor (jquery), /scores
├── build/build.js                 # + 'local' option (alias smoosic -> ../Smoosic, tsconfig-local), writes smoosic-source.json
├── index.ts                       # exports runner (unchanged shape)
├── src/
│   ├── runner.ts                  # + status wrapper (window.smoDemo), new entries
│   ├── asyncDemo.ts               # setGlobalLayout(layout, previous)
│   ├── fileConversionDemo.ts      # local scores, QUnit runEnd -> smoDemo
│   ├── referenceScore.ts          # new: loads scores/<file> by ?score=, zoomScale 1
│   ├── timeSignatureDemo.ts       # new feature demo
│   ├── beamGroupsDemo.ts          # new feature demo
│   └── checks/                    # new: QUnit modules (roundTrip, edits, featureDemos, manifest)
├── scores/                        # new: copies from ../SmoScores + manifest.json
├── test/                          # existing 7 pages (local styles/scripts) + reference.html, logic.html, timeSignatureDemo.html, beamGroupsDemo.html
├── checks/                        # new: pages.spec.ts, logic.spec.ts, visual.spec.ts, helpers.ts, baselines
└── README.md                      # Smoosic version, commands, demo list

Smoosic/                           # this repository (small)
├── package.json                   # + "test:demos"
├── changes.md                     # new entry with an "API changes" list
└── src/application/exports.ts     # only if the Demos find a missing export (+ types/ declaration)
```

**Structure Decision**: The work is split by repository, following the constitution: everything that needs a browser or the packaged library goes in `../Demos`, and Smoosic changes only where a consumer needs it. Within Demos, the existing layout is kept: `src/` for page code, `test/` for pages. Two folders are added: `checks/` for automated runners and `scores/` for local data.

## Implementation notes

- **Order**:
  1. Make it build (US1 type fix).
  2. Status signal and local assets.
  3. Page checks.
  4. Logic checks.
  5. Visual checks and baselines.
  6. Local source and `test:demos`.
  7. Feature demos.
  8. Documentation.

  Baselines are recorded only once the pages are offline and deterministic.
- **Uncommitted Demos work**: edit `package.json` in place, which keeps `"smoosic": "2.0.5"`. `build/demo.js` is a tracked build output that the user already rebuilt; rebuilding it again is expected. Leave `package-lock.json` changes from `npm install` for the user to review. Nothing is committed in either repository unless asked.
- **Installing**: `npm install -D @playwright/test` and `npx playwright install chromium` download from the npm registry and Playwright's CDN. These are the only network steps, and they happen once.
- **Copying scores**: from `../SmoScores`, recording `source` in the manifest. No network is needed.

## Complexity Tracking

No constitution violations. One structural choice is worth recording:

| Choice | Why Needed | Simpler Alternative Rejected Because |
|--------|------------|-------------------------------------|
| Build-time alias to `../Smoosic` instead of `npm link` | Lets the same Demos test the unreleased Smoosic without changing `package.json`, the lock file or `node_modules` | `npm link` and `npm install ../Smoosic` change committed files and are easy to leave behind by mistake |
