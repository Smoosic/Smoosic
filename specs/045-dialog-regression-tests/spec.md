# Feature Specification: Dialog Regression Tests in the Demos Application

**Feature Branch**: `045-dialog-regression-tests`

**Created**: 2026-11-29

**Status**: Draft

**Input**: User description: "Now I'd like to add some functional regression testing to all of the major dialogs, using chromium, on the demo app. We want to be able to identify if a dialog is broken from seemingly unrelated changes. We may also capture some issues while doing this and we could identify those. For the demo app, we should make it able to test against the local Smoosic, so that we can check in demo and Smoosic changes together and insure demo apps still work."

## Background

Smoosic has over 40 dialogs that users open from the ribbon, the menus, keys, or by selecting a marking in the score. Smoosic's own tests check the music logic, not the dialogs. A dialog can break because of a change somewhere else (a renamed export, a changed view operation, a styling change, a removed adapter) and nobody finds out until a user tries it. Feature 044 removed old dialog code and changed seven marking dialogs; those were checked once by a throwaway script, and nothing will check them again.

The Demos project (feature 043) already has browser checks: every demo page must load without errors, QUnit logic checks, and picture comparisons. It can build against the published Smoosic package or against a local Smoosic checkout, and `npm run test:demos` in Smoosic builds the Demos against the local checkout and runs all its checks. This feature adds dialog checks to that same set, so one run covers the library, the demos and the dialogs, and Smoosic and Demos changes can be checked in together.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every major dialog opens and closes cleanly (Priority: P1)

A maintainer changes Smoosic and runs the Demos checks. For every major dialog, a check opens the full editor page, gets the score ready, opens the dialog the way a user does, confirms it shows its title, its controls and its OK and Cancel buttons, then cancels it and confirms it closed. Any error in the page or the browser console fails that dialog's check. The report lists each dialog by name with pass or fail.

**Why this priority**: A dialog that does not open, opens empty, or throws an error is the most common and most visible kind of breakage. Covering all dialogs at this level gives the widest safety net for the least effort, and it is useful on its own.

**Independent Test**: Run the dialog checks against the current Smoosic: every dialog in the coverage list passes. Then break one dialog on purpose (for example, rename a label it depends on or make it throw when opened): that dialog's check fails, the others still pass, and the report names it.

**Acceptance Scenarios**:

1. **Given** the full editor page with its starting score, **When** a check opens a dialog through the ribbon, a menu, a key or by selecting a marking, **Then** the dialog appears with its expected title and its OK and Cancel buttons.
2. **Given** an open dialog, **When** the check cancels it, **Then** the dialog closes and the editor accepts keys again.
3. **Given** a dialog that needs something in the score first (a marking, text, a lyric, a chord, a second note of the same pitch, a selection of several notes), **When** its check runs, **Then** the check creates that state first through the editor, the way a user would.
4. **Given** any page error or console error while the dialog is opened or closed, **When** the check ends, **Then** that check fails and the report shows the error text.
5. **Given** one dialog's check fails, **When** the run continues, **Then** the other dialogs are still checked; each check starts from a freshly loaded page so one failure does not cause others.

---

### User Story 2 - Dialog changes reach the score, and OK, Cancel and Remove behave (Priority: P2)

For each dialog that edits the score, a check changes at least one setting, confirms the score changed accordingly, and then confirms what each button does: OK keeps the change, Cancel puts the score back as it was when the dialog opened, and Remove (where the dialog offers it) removes the marking from the score.

**Why this priority**: A dialog can open fine but no longer apply its settings, or Cancel can stop restoring the score. These are the breakages that unrelated changes cause most quietly, as happened with the tie dialog's lines not being restored on Cancel.

**Independent Test**: Run the checks for the line dialogs (slur, tie, hairpin, pedal marking, volta, text bracket). Each changes a setting, sees the score change, and passes for OK, Cancel and Remove. Then make one dialog's Cancel do nothing on purpose: its Cancel check fails.

**Acceptance Scenarios**:

1. **Given** an open dialog for an existing marking, **When** the check changes a setting, **Then** the marking in the score has the new value before the dialog is closed (for dialogs that apply changes as they are made) or after OK (for dialogs that apply on OK).
2. **Given** a changed setting, **When** the check clicks OK, **Then** the score keeps the new value after the dialog closes.
3. **Given** a changed setting, **When** the check clicks Cancel, **Then** the score has the value it had when the dialog opened.
4. **Given** a dialog with a Remove button, **When** the check clicks Remove, **Then** the marking is no longer in the score.
5. **Given** a dialog that only shows information or starts another action (for example print or save), **When** its check runs, **Then** it is checked for opening and closing only, and the report says so.

---

### User Story 3 - Check Smoosic and Demos together, against the local Smoosic (Priority: P2)

A maintainer who changes Smoosic, or Smoosic and the Demos together, runs one command and gets one answer for both. The dialog checks are part of the existing Demos checks, so they run in the local mode (built against the Smoosic checkout next to the Demos) and in the published mode (built against the released package). The maintainer can also run only the dialog checks, or only one dialog's check, while working on it.

**Why this priority**: The dialog checks are only useful if they run when Smoosic changes, before the change is checked in. The local mode already exists; the dialog checks must be part of it and not a separate step that is easy to forget.

**Independent Test**: In Smoosic, run `npm run test:demos`: the report includes the dialog checks next to the page, logic and picture checks, built against the local checkout. In the Demos project, run the dialog checks alone and for one named dialog.

**Acceptance Scenarios**:

1. **Given** a Smoosic checkout with the Demos next to it, **When** the maintainer runs the combined Demos check from Smoosic, **Then** the dialog checks run against the local Smoosic build together with the existing checks, and the command fails if any dialog check fails.
2. **Given** the Demos project on its own, **When** the maintainer runs its full check in published mode, **Then** the dialog checks run against the released package.
3. **Given** a dialog that changed in Smoosic after the released version, **When** the checks run in published mode, **Then** that dialog's check is skipped or adjusted with a stated reason instead of failing for a change that is not released yet.
4. **Given** no network connection, **When** the dialog checks run, **Then** they pass or fail the same as with a network.
5. **Given** a maintainer working on one dialog, **When** they run the dialog checks for that dialog only, **Then** only that dialog is checked.

---

### User Story 4 - Problems found are recorded (Priority: P3)

While the checks are written, problems in the dialogs will be found (wrong values shown, settings that do not apply, Cancel that does not restore, errors). Each problem is recorded in an issues list in the feature folder, with the dialog, what happens, what should happen and how to reproduce it. A problem that is not fixed in this feature is marked in its check as a known problem, so the suite still passes and the problem stays visible.

**Why this priority**: The user expects the tests to find problems. Recording them keeps this feature about testing, and lets the maintainer decide what to fix and when.

**Independent Test**: Read the issues list: every known-problem mark in the checks has a matching entry, and every entry names its check.

**Acceptance Scenarios**:

1. **Given** a check finds a dialog problem, **When** it is not fixed in this feature, **Then** the issues list has an entry for it and the check marks it as a known problem with a reference to that entry.
2. **Given** a known-problem mark, **When** the problem is later fixed, **Then** the check reports that the known problem no longer happens, so the mark can be removed.
3. **Given** a problem that is trivial to fix (a one-line obvious mistake), **When** it is found, **Then** it may be fixed in this feature, and the issues list records it as fixed.

### Edge Cases

- The full editor shows a start-up help card that covers part of the left menu; checks must deal with it the way a user would (close it) rather than depend on its position.
- Some dialogs open only for a selected marking, and selecting a marking with keys cycles through every marking near the selection; the check must open the intended dialog, not whichever marking comes first.
- Dialogs that open a file chooser, download a file or print must be checked without leaving the browser waiting on a system window.
- Dialogs that apply changes as they are made and dialogs that apply on OK need different checks for "the score changed".
- Changes are often drawn after a short delay; checks wait for the editor to finish drawing instead of waiting a fixed time.
- The score shown by the editor at start may be restored from an earlier session; each check must start from the same known score.
- A dialog's labels may be translated; checks find dialogs and controls in a way that does not break if the wording of other labels changes.
- Two dialogs can share a title (for example several marking dialogs use "Properties"); checks identify a dialog by its full title.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Demos browser checks MUST include a check for each dialog in the coverage list below.
- **FR-002**: Each dialog check MUST open the dialog the way a user does: through the ribbon, a menu, a key, or by selecting the marking in the score.
- **FR-003**: Each check MUST first put the score in the state the dialog needs, using the editor's own commands, starting from the same known score every time.
- **FR-004**: Each check MUST confirm the dialog shows its expected title, its main controls, and its OK and Cancel buttons (and Remove where offered).
- **FR-005**: For dialogs that edit an existing marking or setting, each check MUST confirm that at least one control shows the current value from the score.
- **FR-006**: For dialogs that edit the score, each check MUST change at least one setting and confirm the score reflects it.
- **FR-007**: For dialogs that edit the score, the checks MUST confirm that OK keeps the change and Cancel restores the score as it was when the dialog opened.
- **FR-008**: For dialogs with a Remove button, the checks MUST confirm Remove takes the marking out of the score.
- **FR-009**: Any page error or browser console error during a check MUST fail that check and appear in the report.
- **FR-010**: Each check MUST be independent: it starts from a freshly loaded page, and a failure in one check MUST NOT affect the others.
- **FR-011**: The dialog checks MUST run as part of the existing full Demos check in both local mode and published mode, and as part of `npm run test:demos` in Smoosic.
- **FR-012**: The maintainer MUST be able to run only the dialog checks, and only the checks for one named dialog.
- **FR-013**: The dialog checks MUST run headless and offline.
- **FR-014**: A dialog whose behavior changed after the released Smoosic version MUST be skipped or adjusted in published mode with a stated reason.
- **FR-015**: Problems found MUST be recorded in an issues list in the feature folder; unfixed problems MUST be marked in their check as known problems referencing that list, so the suite passes while the problem remains.
- **FR-016**: A known-problem mark MUST make its check report when the problem no longer happens.
- **FR-017**: The report MUST list every dialog check by name with its result, and for a failure, the step that failed and the error text.
- **FR-018**: The Demos README MUST describe how to run the dialog checks (all, one dialog, local mode) and how to mark a known problem.

**Coverage list** (dialog, where it is opened from):

- **File**: save, print.
- **Score**: preferences, identification, fonts, page layout, global layout, view (staves shown), transpose.
- **Parts**: part info, instrument, staff groups, tab stave, new part.
- **Measure**: add measures, time signature, key signature, tempo, measure format, endings, paste special, delete special.
- **Notes**: durations, pitch, articulations, ornaments, microtones, note head, grace notes, custom tuplet, beam groups.
- **Text**: text block, lyrics, chords, annotations, dynamics, rehearsal mark.
- **Lines**: slur, tie, hairpin, pedal marking, volta, text bracket.
- **Library**.

### Key Entities

- **Dialog check**: one dialog under test. It has the dialog's name and title, how to get the score ready, how to open it, which controls to look for, which setting to change and how to tell the score changed, which buttons to check, and any known-problem mark or published-mode skip with its reason.
- **Known problem**: an entry in the issues list: dialog, what happens, what should happen, how to reproduce, and whether it was fixed in this feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All dialogs in the coverage list (44) have a check, and all pass against the current local Smoosic, apart from checks marked as known problems.
- **SC-002**: Every dialog that edits the score is checked for applying a change and for Cancel; every dialog with Remove is checked for Remove.
- **SC-003**: Breaking any one dialog on purpose (making it throw when opened, or making its Cancel do nothing) makes that dialog's check fail, and no other dialog's check, in each of three trial breakages.
- **SC-004**: The whole Demos check, including the dialog checks, runs from one command in Smoosic and finishes in under 10 minutes on the maintainer's machine.
- **SC-005**: Running the dialog checks five times in a row with no code change gives the same result each time (no flaky checks).
- **SC-006**: Every known-problem mark in the checks has an entry in the issues list, and every issues-list entry names its check.

## Assumptions

- The checks run in the Demos project, which the constitution names as the home of browser-based tests, on the full editor page (`demo.html`), using the browser check tool and local server that the Demos project already uses.
- The local mode and `npm run test:demos` from feature 043 are reused; no second way of building against the local Smoosic is added.
- The released package for published mode is the latest published Smoosic (2.0.5 today). Dialogs changed since then (for example the tie dialog rewritten in feature 044) are skipped or adjusted in published mode.
- Checks may read the editor's state through what the demo page exposes, and the demo page may be given a small test hook (for example access to the running application) if needed to confirm the score changed; such a hook does not change what the page shows a user.
- Picture comparisons are not used for dialogs; "the score changed" is confirmed from the score's content or from the drawn score's structure, not pixels.
- Dialog text is checked in English, the default language.
- Problems found are fixed in this feature only when trivial; anything else is recorded for a later feature.
- Smoosic's own unit tests are not changed by this feature, except where a trivial fix needs a test.
