# Feature Specification: Remove Unused Legacy Dialogs

**Feature Branch**: `044-remove-legacy-dialogs`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Remove legacy (pre-Vue) dialog classes that are no longer used, as cleanup before adding dialog regression tests. Remove the 13 unused legacy dialog classes: SuiInsertMeasures, SuiTempoDialog, SuiKeySignatureDialog, SuiSlurAttributesDialog, SuiHairpinAttributesDialog, SuiPedalMarkingDialog, SuiVoltaAttributeDialog, SuiTextBracketDialog, SuiLibraryDialog, SuiCustomTupletDialog, SuiTabStaveDialog, SuiTabNoteDialog, SuiAudioSettingsDialog, plus their exports in exports.ts and the Smo object, their registrations in initDialogTranslationElements and SmoTranslator.allDialogs, and stray unused imports (createAndDisplayDialog in menus, SuiDialogAdapterBase/SuiComponentAdapter in Vue-era dialog files). Keep the adapter classes that Vue dialogs still use (SuiTempoAdapter, SuiSlurAdapter, SuiHairpinAdapter, SuiPedalMarkingAdapter, SuiVoltaAdapter, SuiTextBracketAdapter, SuiKeySignatureAdapter, SuiCustomTupletAdapter, SuiRehearsalMarkAdapter). Keep the legacy dialog framework (SuiDialogBase, SuiDialogAdapterBase, components, SmoDynamicComponentCtor) because the tie dialog (SuiTieAttributesDialog) still uses it and the Demos customMenuDialog example teaches it as public API. Every dialog must still open and work in the app; Smoosic type check, unit suites and the Demos checks must pass."

## Context

Smoosic's dialogs were rewritten as Vue dialogs. The older dialogs they replaced are still in the source. Nothing in the app opens them, but they are still exported and still listed for translation. So anyone reading the code, or writing tests for the dialogs, sees two of most dialogs and can't easily tell which one is real.

This cleanup comes before the dialog regression checks (the next feature). That way the checks cover only the dialogs people actually use, and the list of dialogs to check is easy to see.

In this spec:
- An **old dialog** is a dialog built on the older dialog framework.
- An **adapter** is the part of an old dialog that reads and changes the score. Several Vue dialogs reuse the adapter of the old dialog they replaced.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Only the dialogs that are used remain (Priority: P1)

A maintainer opens the dialogs folder or the list of exported dialogs. Each dialog the app shows appears once. There are no unused old versions beside the Vue versions.

**Why this priority**: This is the purpose of the feature. It also sets the list of dialogs that the dialog regression checks will cover.

**Independent Test**: Search the source for each of the 13 removed dialog names. The only remaining mentions are translation strings, comments that say what replaced the old dialog, and the change notes.

**Acceptance Scenarios**:

1. **Given** the cleaned-up source, **When** a maintainer searches for any of the 13 removed dialogs, **Then** no class, export or translation registration for it remains.
2. **Given** the cleaned-up source, **When** a maintainer looks at a Vue dialog that reused an old dialog's adapter, **Then** the adapter is still there and the Vue dialog still uses it.
3. **Given** the cleaned-up source, **When** a maintainer looks at the dialog and menu files, **Then** none of them imports a part of the old framework that it does not use.

---

### User Story 2 - Every dialog still works in the app (Priority: P1)

A person using the Smoosic app opens each dialog from its menu, ribbon button or shortcut key. Each dialog opens, its changes apply to the score, and cancelling leaves the score as it was, exactly as before the cleanup.

**Why this priority**: Removing code must not break anything people use. This matters as much as the removal itself.

**Independent Test**: Build the app and open each Vue dialog, and the tie dialog, from the app. Smoosic's type check, its unit test suites and the Demos checks (run against the local Smoosic source) all pass.

**Acceptance Scenarios**:

1. **Given** the cleaned-up app, **When** the person opens and uses each of these dialogs, **Then** it behaves as it did before the cleanup: tempo, key signature, slur, hairpin, pedal marking, volta, text bracket, library, custom tuplet, tab stave, insert measures, rehearsal mark and tie.
2. **Given** the cleaned-up source, **When** the type check, the unit suites and the local Demos checks run, **Then** they all pass with the same results as before the cleanup.

---

### User Story 3 - People who build their own dialogs are not affected (Priority: P2)

A developer who adds a custom dialog through the old dialog framework keeps working without changes. The Demos custom-dialog example is the reference case.

**Why this priority**: The old framework is public. The Demos project teaches it, and the tie dialog still uses it, so it must keep working.

**Independent Test**: Run the Demos custom-dialog page against the local Smoosic source. Open the demo dialog from the note menu, change its setting, and see the score change.

**Acceptance Scenarios**:

1. **Given** the cleaned-up source, **When** the Demos project builds against it, **Then** the custom-dialog example compiles and its page finishes without errors.
2. **Given** the cleaned-up source, **When** a developer uses the framework's dialog base class, adapter base class and controls, **Then** all of them are still exported under the same names.

---

### Edge Cases

- A removed dialog is still named in a ribbon layout, key binding or menu, for example the `SuiTempoDialog` and `SuiLibraryDialog` button names in the ribbon. These names only label a button or choose which Vue dialog to open. They stay, and they must still open the Vue dialog.
- The language files list the removed dialogs' labels for translation. These text entries are data, not code. They may stay, so translators lose nothing. They must not cause errors when the matching class no longer exists.
- Some names are kept on purpose because they are still used by the tie dialog, a Vue dialog or the custom-dialog demo. Removing one of them anyway must cause a build or check failure, not a silent change.
- Outside code may refer to a removed dialog through the exported `Smo` object. The change notes must list each removed name.

## Requirements *(mandatory)*

### Functional Requirements

**Removing the unused old dialogs**

- **FR-001**: These 13 old dialogs MUST be removed from the source: `SuiInsertMeasures`, `SuiTempoDialog`, `SuiKeySignatureDialog`, `SuiSlurAttributesDialog`, `SuiHairpinAttributesDialog`, `SuiPedalMarkingDialog`, `SuiVoltaAttributeDialog`, `SuiTextBracketDialog`, `SuiLibraryDialog`, `SuiCustomTupletDialog`, `SuiTabStaveDialog`, `SuiTabNoteDialog` and `SuiAudioSettingsDialog`.
- **FR-002**: Each removed dialog MUST also be removed from the module exports and from the exported `Smo` object.
- **FR-003**: Each removed dialog MUST be removed from the dialog translation registrations (`initDialogTranslationElements`) and from the translator's list of dialogs (`SmoTranslator.allDialogs`).
- **FR-004**: Any adapter or helper used only by a removed dialog MUST be removed along with it. This applies, for example, to the adapters of the audio-settings and tab-note dialogs, and to the library tree setup, if nothing else uses them.

**Removing leftover imports**

- **FR-005**: Imports of the old dialog framework that a file does not use MUST be removed from the menu and dialog files. This includes the dialog-display function in the menus and the dialog and adapter base classes in the Vue dialog files.

**Keeping what is still used**

- **FR-006**: The adapters that Vue dialogs still use MUST be kept, with the same names and behavior: tempo, slur, hairpin, pedal marking, volta, text bracket, key signature, custom tuplet and rehearsal mark.
- **FR-007**: The old dialog framework MUST be kept and remain exported under the same names: the dialog base class, the adapter dialog base class, the component adapter, the controls, the control registry, the dialog-display function and the dialog definition types.
- **FR-008**: The tie dialog MUST keep working through the old framework, unchanged.
- **FR-009**: The ribbon buttons, menu entries and shortcut keys that name a removed dialog MUST still open the matching Vue dialog.

**Behavior and verification**

- **FR-010**: What the app does MUST NOT change. Every dialog opens from the same place, applies the same changes and cancels the same way as before.
- **FR-011**: The Smoosic type check, the Smoosic unit suites and the Demos checks against the local Smoosic source MUST pass after the cleanup. Their results, such as counts and expected failures, MUST match those from before the cleanup.
- **FR-012**: The published type declarations MUST be regenerated so the removed dialogs no longer appear in them.
- **FR-013**: The change notes MUST list the removed dialog names as an API change, and name the Vue dialog that replaces each one where there is one.

### Key Entities

- **Old dialog**: a dialog class built on the older framework. Thirteen are unused and removed. One, the tie dialog, is still used and kept.
- **Adapter**: the part of a dialog that reads and changes the score. It is kept whenever a Vue dialog uses it.
- **Vue dialog**: the current form of a dialog. It is not changed by this feature.
- **Old dialog framework**: the base classes, controls and registry for old dialogs. It is kept as public API.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: None of the 13 removed dialogs is still defined, exported or registered. Only translation strings, comments and change notes still mention them.
- **SC-002**: Each of the 13 dialogs that people use can still be opened and applied in the app with the same result as before: 12 Vue dialogs and the tie dialog.
- **SC-003**: The type check, every unit suite and the full local Demos checks pass, with the same counts as just before the change.
- **SC-004**: The custom-dialog example in the Demos project builds and runs without being edited.
- **SC-005**: The dialogs folder holds only one version of each dialog, apart from the kept adapters and the tie dialog. Someone counting the dialogs to check can list them from the folder without guessing.

## Assumptions

- The 13 dialogs were found to be unused by searching for every place a dialog is created or opened: menus, ribbon, shortcut keys, the modifier dialog factory and the Demos project. Only the tie dialog, and the custom dialog defined inside the Demos example, still use the old framework.
- The old dialogs are not documented as public API for outside use. Removing them is acceptable as long as the change notes list them.
- The text entries for translators in the language files may stay. Translation of dialogs is not finished (the language switch is a placeholder), so leaving the data costs nothing, and removing it is optional.
- Moving the tie dialog to Vue, and removing the old framework entirely, are out of scope. They may follow later.
- The before-and-after test results come from the same machine and setup, with the Demos checks run against the local Smoosic source.
