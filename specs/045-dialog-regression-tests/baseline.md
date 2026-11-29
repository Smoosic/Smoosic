# Before and After Results: Dialog Regression Tests

## Before the change (2026-11-29, T001)

`npm run build` in Smoosic, then `npm run test:demos` (Demos `check:local` against the local Smoosic 2.0.6): exit 0 in 67 seconds.
- Pages: 9 passed.
- Logic: 2 passed (`logic.html` 35/35 QUnit, `fileConversionDemo.html` 5/5 QUnit).
- Visual: 12 passed.
- No dialog checks yet.

## After the change (2026-11-29)

- `npx tsc --noEmit -p .`: clean.  Unit suites: all 27 passed.
- `npm run test:demos` (local Smoosic 2.0.6): exit 0 in 235 seconds (SC-004: under 10 minutes).
  - Pages: 9 passed.  Logic: 2 passed (35/35 and 5/5 QUnit).  Visual: 12 passed.
  - Dialogs: 45 passed: 44 dialog checks (5 of them known issues, reported as expected failures: DLG-006, DLG-007 ×3, DLG-008) and the check that every mark names an issue.
- `npm run check` in Demos (published Smoosic 2.0.5): dialogs 44 passed, 1 skipped (tie, rewritten after 2.0.5).  The three dialogs fixed in this feature (DLG-001, DLG-009, DLG-010) are expected failures against 2.0.5 (`fixedInSource`).

### Breakage trials (T028, SC-003)

Three temporary breakages, made together (each one targets a different dialog), then `npm run build`, `npm run build:local` and `npm run check:dialogs`:
1. `SuiSlurAttributesDialogVue` throws at its start: only `Lines: slur` failed, at "open the dialog" ("the 'Slur Properties' dialog did not open"; the check now adds the page errors to that message).
2. The hairpin dialog's Cancel does nothing: only `Lines: hairpin` failed, at "Cancel puts the score back" (expected 10, received 15).
3. The Score menu entry `Score Fonts` renamed: only `Score: fonts` failed, at "open the dialog" (menu has no entry 'Score Fonts').

The other 42 checks passed.  The three changes were then undone (the files match the last commit again).

### Steady runs (T029, SC-005)

`npx playwright test checks/dialogs.spec.ts` five times in a row with no change: 45 passed each time (2.8 to 2.9 minutes per run), no flaky results.
