# Implementation Plan: Dialog Regression Tests in the Demos Application

**Branch**: `045-dialog-regression-tests` (the work is on `main` in both repositories) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/045-dialog-regression-tests/spec.md`

## Summary

Add a Playwright spec to the Demos project that checks every major Smoosic dialog in the full editor page (`demo.html`). A catalog lists each of the 44 dialogs: how to prepare the score, how to open the dialog (menu, ribbon, key, or selecting the marking with Alt+Right and Enter), which controls it must show, one setting to change, and whether it applies live, on OK, or not at all. One test per dialog runs named steps: open, current value, change, Cancel restores, OK keeps, Remove removes, with no page or console errors. The checks read the score through a small Demos-side test hook (`window.smoApp`, set by `runDemo`), so Smoosic gets no test code. The spec joins the existing `check` and `check:local` chains, so Smoosic's `npm run test:demos` runs it against the local build. Problems found go into `issues.md`, and their checks are marked as expected failures until fixed. Decisions are in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.9; Node 22.19; checks run in Playwright's Chromium.

**Primary Dependencies**: Demos' existing `@playwright/test` 1.65, `smoosic` (published 2.0.5 or local alias), webpack and express. Nothing new in either repository.

**Storage**: None. The catalog lives in `Demos/checks/dialogCatalog.ts`; known issues live in `specs/045-dialog-regression-tests/issues.md`.

**Testing**: Playwright test runner (`checks/dialogs.spec.ts`). The existing page, logic and visual checks, and Smoosic's 27 unit suites, must still pass.

**Target Platform**: Playwright Chromium on the maintainer's Windows machine, headless, offline.

**Project Type**: Two sibling repositories. Smoosic is the library and application; Demos holds the browser checks.

**Performance Goals**: The whole `check:local` (including dialogs) finishes in under 10 minutes (SC-004). That allows about 10 seconds per dialog check.

**Constraints**:
- No network.
- Checks are independent: a fresh page per test.
- Results are steady across 5 runs (SC-005).
- Smoosic runtime code changes only for trivial fixes found by the checks.
- Demos uses only the public `smoosic` API.

**Scale/Scope**: 44 dialog checks (coverage list in the spec), 1 spec file, 2 helper files, 1 hook line, 3 script changes, README section, issues list.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
|-----------|-------|--------|
| #1 Serialization | No change to SMO or serialization. | Pass |
| #2 Editing and transformation logic | Unit tests stay in Smoosic. These checks are consumer-level UI checks; any trivial Smoosic fix that touches logic gets a unit test there. | Pass |
| #3 Rendering performance | No rendering code changes. Checks only wait for `updatePromise()`. | Pass |
| #4 Logical dependencies | No test code in Smoosic. The hook is in the Demos page code. | Pass |
| Ecosystem: UI and browser tests belong in Demos | All checks are in `../Demos/checks`. | Pass |
| Lower priority of rendering regression | No picture comparison; the score's content is checked. | Pass |

**Post-design re-check**: still passes. The design adds no Smoosic code; Smoosic changes are limited to documentation (`changes.md`, this folder) and trivial fixes recorded in `issues.md`.

## Project Structure

### Documentation (this feature)

```text
specs/045-dialog-regression-tests/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/commands.md
├── issues.md            # created during implementation: problems found (DLG-nnn)
├── checklists/requirements.md
└── tasks.md             # created by /speckit-tasks
```

### Source Code

```text
../Demos/
├── package.json              # + check:dialogs; added to check and check:local (after check:logic)
├── src/demoStatus.ts         # + window.smoApp = app (test hook)
├── checks/
│   ├── dialogHelpers.ts      # new: openEditor, menu/ribbon/marking openers, dialog locators, readScore, waitForDraw, error filter
│   ├── dialogCatalog.ts      # new: DialogCheck type + 44 entries
│   └── dialogs.spec.ts       # new: one test per catalog entry, test.step per part, localOnly/knownIssue handling
└── README.md                 # + dialog checks: commands, adding a dialog, marking a known issue

Smoosic/
├── changes.md                # entry: dialog checks in Demos, and any fixes
├── specs/045-dialog-regression-tests/issues.md
└── src/…                     # only trivial fixes found by the checks (each listed in issues.md)
```

**Structure Decision**: Follow the 043 layout. Browser checks go in `Demos/checks`, and page code goes in `Demos/src`. The catalog is kept apart from the runner, so that adding a dialog means adding one entry.

## Implementation notes

- **Order**:
  1. The hook and the helpers, with one dialog end to end (slur).
  2. The Lines and Text marking dialogs, which need a marking selected.
  3. The Measure, Notes, Score, Parts, File and Library dialogs.
  4. The scripts and the README.
  5. Breakage trials (quickstart §4) and five steady runs.
  6. Writing up `issues.md` and `changes.md`.
- **Exact titles, controls and read functions** are taken from each dialog's `…Vue.ts` and `.vue` file while writing its entry. The catalog records them, so they aren't repeated here.
- **Published-mode differences** are found by running `npm run check` after the local run passes. Each difference gets a `localOnly` reason.
- **Tracked build output**: `Demos/build/demo.js` is tracked. Leave it built against the published package at the end, as in 043 and 044.
- **Commits**: nothing is committed in either repository unless asked.

## Complexity Tracking

No constitution violations. One choice is worth recording:

| Choice | Why Needed | Simpler Alternative Rejected Because |
|--------|------------|-------------------------------------|
| Test hook `window.smoApp` in the Demos page code | The checks need to read the score to tell whether a dialog's change applied (FR-006, FR-007) | Reading the SVG is tied to rendering details, and pictures are flaky. Exporting the app from Smoosic would put test code in the library |
