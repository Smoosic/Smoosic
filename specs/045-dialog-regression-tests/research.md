# Research: Dialog Regression Tests in the Demos Application

## R1. Where the checks run and with what tool

- **Decision**: A new Playwright spec, `checks/dialogs.spec.ts`, in the Demos project. It runs on `test/demo.html` (the full editor) with the Playwright Chromium, the config and the local server that feature 043 set up (`playwright.config.ts`, `server.js` on port 3011, network refused by `openPage`).
- **Rationale**: The constitution names Demos as the home of browser tests. Reusing the 043 setup gives offline runs, the local/published switch, and the same report for free.
- **Alternatives considered**: Tests in Smoosic with a headless browser (rejected by the constitution); a second Playwright config only for dialogs (more to keep in step, and the combined command would need to call both).

## R2. How a check reads the score

- **Decision**: Add a test hook in the Demos page code. `runDemo` (src/demoStatus.ts) already gets the `SuiApplication` back from the page's entry; it stores it as `window.smoApp`. Checks call `page.evaluate(() => window.smoApp.view.score …)` to read the value a dialog edits, and wait for drawing with `window.smoApp.view.renderer.updatePromise()`.
- **Rationale**: The score's content is the truth about whether a change applied; it is stable where pictures are not (the constitution gives rendering regression low priority). The hook is in the Demos, so Smoosic gets no test-only code, and it changes nothing a user sees.
- **Alternatives considered**: Reading the drawn SVG (fragile: ids and structure change with rendering work); picture comparison (flaky, low priority); exporting the app from Smoosic for tests (adds test code to the library).

## R3. Starting from the same score every time

- **Decision**: Each dialog check opens a fresh page in a fresh browser context (Playwright's default per test). The application then finds nothing in `localStorage` and starts with its default score. The check builds what it needs on top with editor keys and menus.
- **Rationale**: `SuiApplication` loads `remoteScore`, then `initialScore`, then the score saved in `localStorage`, then a default. A fresh context has empty storage, so the start is always the same without any special setup.
- **Alternatives considered**: Loading a prepared score file (another file to keep valid; dialogs mostly need one marking, which is quicker to add than to maintain in a file).

## R4. Opening a dialog the way a user does

- **Decision**: Four opening methods, used as each dialog requires:
  1. **Menu**: click the left menu button `#controls-left-<menuId>-<menuId>` (ids from `defaultRibbonLayout.leftRibbonIds`), then the menu entry by its label in `.mitem-label`.
  2. **Ribbon**: click `#controls-top-1-<id>-<id>` (key signature, tempo, time signature).
  3. **Key**: `page.keyboard.press` (for example to set pitches before opening a note dialog).
  4. **Marking**: after adding the marking, press Alt+Right to move the modifier selection and Enter to open its dialog, repeating until the dialog with the expected title appears (cancelling any other dialog met on the way). This is what a keyboard user does; `SuiEventHandler.keydown` opens the selected modifier's dialog on Enter.
- The start-up help card covers the left menu; the check closes it first (it is part of the page, not a dialog under test).
- **Rationale**: Opening through the real controls catches broken menus and ribbons as well as broken dialogs.
- **Alternatives considered**: Calling the `Sui…DialogVue` functions directly from the page (misses menu and factory breakage, which is the kind of unrelated breakage the feature is for); clicking markings with the mouse (needs drawn positions, which change with rendering).

## R5. Finding the dialog and its buttons

- **Decision**: All current dialogs render through `dialogContainer.vue`: title in `h2.dlg-title`, buttons `button.ok-button`, `button.cancel-button`, and a Remove button when the dialog offers one. A check finds its dialog by the exact title text, and controls by the id suffixes the components build (`<domId>-<name>`, for example `-thickness-text`, `-line-1-from-select-button`).
- The few messages that are not dialogs (`modalMessage.vue`, for example "Print complete!") are recognised by their own text.
- **Rationale**: These selectors come from shared components, so one fix covers every dialog if they change.

## R6. One test per dialog, with named steps

- **Decision**: One Playwright `test` per dialog, with `test.step` for each part: prepare, open, check controls, change and check the score, Cancel restores, OK keeps, Remove removes. The dialog is reopened between steps on the same page.
- **Rationale**: A page load costs a few seconds; one load per dialog keeps the run within the 10-minute budget (SC-004) with 44 dialogs. Steps show in the report which part failed (FR-017). Tests stay independent of each other (FR-010).
- **Alternatives considered**: One test per behaviour (about three times the page loads); one long test for all dialogs (one failure would hide the rest).

## R7. Dialogs that apply live and dialogs that apply on OK

- **Decision**: Each catalog entry says `applies: 'live' | 'ok'`. Live dialogs (the marking dialogs, dynamics) are checked for the change while open, and for Cancel putting back the value. OK dialogs (for example time signature, which only collects choices) are checked for no change while open and after Cancel, and for the change after OK. Dialogs that only open or start another action (print, save, library) have `applies: 'none'` and are checked for opening and closing.
- **Rationale**: Both kinds exist in Smoosic and need opposite expectations.

## R8. Known problems and published mode

- **Decision**:
  - A dialog problem found and not fixed is listed in `specs/045-dialog-regression-tests/issues.md` with an id (DLG-001…) and marked on the check's entry as `knownIssue: 'DLG-001: …'`. The test is then run with `test.fail(true, …)`: it passes while the problem happens and Playwright reports it as "unexpectedly passed" once fixed (FR-016). This is the pattern 043 used for `sampleLoadingBug`.
  - In published mode, entries with `localOnly: '<reason>'` are skipped with that reason (FR-014), for dialogs changed after the released version (for example the tie dialog, rewritten in 044).
  - In published mode with Smoosic 2.0.5 or earlier, `demo.html` logs the known uncaught sound-font error at start-up (`sampleLoadingBug` in `checks/helpers.ts`). The dialog checks ignore that one error message in that case only, instead of failing every dialog.
- **Rationale**: The suite passes while problems stay visible, and becomes noisy exactly when a mark can be removed.

## R9. Running them

- **Decision**: New script `check:dialogs` (`playwright test checks/dialogs.spec.ts`), added to `check` and `check:local` after `check:logic` and before `check:visual`. `npm run check:dialogs -- --grep "<dialog name>"` runs one. Smoosic's `test:demos` already runs `check:local`, so it includes the dialog checks with no Smoosic change.
- **Rationale**: Uses the existing commands, so nothing new to remember (US3).

## R10. Print and save

- **Decision**: Before the page loads, the check replaces `window.print` with a function that records the call (`page.addInitScript`), so printing does not wait on a system window; the print check confirms the call and the "Print complete!" message. The save dialog is checked for opening and for OK starting a download (Playwright's download event), without saving the file anywhere.
- **Rationale**: Checks the user-visible flow without system dialogs.

## R11. Making the checks steady

- **Decision**: Wait for the editor's own promises (`updatePromise()`) and for elements, not fixed times. Each catalog step that changes the score waits for drawing to finish before reading. SC-005 is checked by running the dialog checks five times in a row before the feature is finished.
- **Rationale**: Fixed waits are both slow and flaky.
