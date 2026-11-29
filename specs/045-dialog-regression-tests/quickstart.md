# Quickstart: Validating the Dialog Regression Tests

Prerequisites: Smoosic and Demos checked out side by side (`d:\github\org\Smoosic`, `d:\github\org\Demos`), `npm install` done in both, and Playwright's Chromium installed in Demos (`npx playwright install chromium`, once).

## 1. Everything against the local Smoosic (US3)

```sh
cd Smoosic
npm run build
npm run test:demos
```

Expected: the run prints the local Smoosic source; pages, logic, **dialogs** and visual checks all pass. The dialog section lists 44 dialog checks by name (known issues show as expected failures).

## 2. Only the dialog checks, or one dialog (US3)

```sh
cd Demos
npm run check:dialogs
npm run check:dialogs -- --grep "Lines: tie"
```

Expected: the second command runs one check. `npm run check:report` shows its steps.

## 3. Published mode (US3)

```sh
cd Demos
npm run check
```

Expected: dialog checks run against the installed package; entries marked local-only are reported as skipped with their reason.

## 4. A broken dialog is caught (US1, US2, SC-003)

Make each of these temporary changes in Smoosic, run `npm run build` and `npm run check:dialogs` in Demos (after `npm run build:local`), check the result, and undo the change:

1. In `src/ui/dialogs/slurVue.ts`, throw an error at the start of `SuiSlurAttributesDialogVue`. Expected: only `Lines: slur` fails, at its open step, with the error text.
2. In `src/ui/dialogs/hairpinVue.ts`, make `cancelCb` do nothing. Expected: only `Lines: hairpin` fails, at its Cancel step.
3. Rename the menu entry `Score Fonts` in `src/ui/menus/score.ts`. Expected: only `Score: fonts` fails, at its open step.

## 5. Steady results (SC-005)

```sh
cd Demos
for i in 1 2 3 4 5; do npm run check:dialogs || break; done
```

Expected: five identical passing runs.

## 6. Known issues (US4, SC-006)

Every `knownIssue` in `Demos/checks/dialogCatalog.ts` has an entry with the same id in [issues.md](issues.md), and every entry there names its check.
