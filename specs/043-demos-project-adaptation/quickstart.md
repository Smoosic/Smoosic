# Quickstart: validating the Demos adaptation

Commands are run in `../Demos` unless noted. See [contracts/commands.md](contracts/commands.md) for what each command does and [contracts/page-contract.md](contracts/page-contract.md) for the page rules.

## Prerequisites

- Node 22, npm, and the sibling checkouts `../Smoosic` (built with `npm run build`) and `../Demos`.
- `npm install` then `npx playwright install chromium` in `../Demos` (one time).

## 1. Demos build and run (User Story 1)

1. `npm run typecheck` gives no errors (today it reports `asyncDemo.ts(182,16)`).
2. `npm run build` succeeds. `build/smoosic-source.json` says `published` and `2.0.5`.
3. `npm run server`, then open each page in `http://localhost:3001/test/`: `demo.html`, `syncDemo.html`, `asyncDemo.html`, `demoMenuDialog.html`, `fileConversionDemo.html`, `loadFileDemo.html`, `loadXml.html`. Each shows its score. The async demo ends with smaller notes (scale 60%). The browser console has no errors.
4. `npm run check:pages` passes.
5. `git status` in `../Demos` still shows the user's version bump in `package.json`.

## 2. Logical checks (User Story 2)

1. `npm run check:logic` passes, listing the QUnit modules from `logic.html` and `fileConversionDemo.html`.
2. Disconnect the network (or note that the runner blocks it): run again; same result, "Blocked requests: none" for scores.
3. Change one expected value in `src/checks/` and rebuild: the run fails and names the module, the test, and the expected and actual values. The other tests still run. Undo the change.

## 3. Visual checks (User Story 3)

1. First time only: `npm run check:approve` creates the baselines. Look at them in `checks/visual.spec.ts-snapshots/`.
2. `npm run check:visual` twice: both pass. (SC-004 asks for 10 runs; run `npx playwright test checks/visual.spec.ts --repeat-each 10`.)
3. Make a small drawing change, for example change one pitch in one reference score under `scores/`. Run again: that score's page fails. `npm run check:report` shows the expected, actual and diff images. Undo.
4. Approve one score only: `npm run check:approve -- --grep <name>` replaces just its baselines.

## 4. Drift against local Smoosic (User Story 4)

1. In `../Smoosic`: `npm run build`, then `npm run test:demos`. It passes, and the header says `Smoosic source: local`.
2. In a scratch change to `../Smoosic/types/src/render/sui/scoreViewOperations.d.ts`, add a required parameter to a method a demo uses (for example `beamSelections`). Run `npm run test:demos`: it fails at `typecheck:local`, naming the demo file and line. Undo.
3. `changes.md` in Smoosic has an "API changes" list in its newest entry.

## 5. Feature demos (User Story 5)

1. Open `timeSignatureDemo.html`: two 4/4 measures become three 3/4 measures with the same notes.
2. Open `beamGroupsDemo.html`: the measures show the chosen beam groups.
3. Both appear in `npm run check:visual` and `npm run check:logic` results and in the README demo list.
