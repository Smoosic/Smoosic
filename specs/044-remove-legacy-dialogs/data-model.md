# Inventory: Remove Unused Legacy Dialogs

This feature has no data model. This file lists what is removed and what is kept, file by file.

## Removed dialog classes (FR-001)

| Dialog class | File | What happens to the file | Replacement |
|--------------|------|--------------------------|-------------|
| `SuiInsertMeasures` | `ui/dialogs/addMeasure.ts` | class removed; `SuiInsertMeasuresVue` kept | `SuiInsertMeasuresVue` |
| `SuiTempoDialog` | `ui/dialogs/tempo.ts` | class removed; `SuiTempoAdapter` kept | `SuiTempoDialogVue` |
| `SuiKeySignatureDialog` | `ui/dialogs/keySignature.ts` | class removed; `SuiKeySignatureAdapter` kept | `SuiKeySignatureDialogVue` |
| `SuiSlurAttributesDialog` | `ui/dialogs/slur.ts` | class removed; adapter and `SlurNumber` kept | `SuiSlurAttributesDialogVue` |
| `SuiHairpinAttributesDialog` | `ui/dialogs/hairpin.ts` | class removed; adapter and params kept | `SuiHairpinAttributesDialogVue` |
| `SuiPedalMarkingDialog` | `ui/dialogs/pedalMarking.ts` | class removed; adapter kept | `SuiPedalMarkingDialogVue` |
| `SuiVoltaAttributeDialog` | `ui/dialogs/volta.ts` | class removed; adapter and params kept | `SuiVoltaAttributeDialogVue` |
| `SuiTextBracketDialog` | `ui/dialogs/textBracket.ts` | class removed; adapter kept | `SuiTextBracketDialogVue` |
| `SuiLibraryDialog` | `ui/dialogs/library.ts` | **file deleted** (`SuiLibraryAdapter` and `LibraryDefinition` go with it) | `SuiLibraryDialogVue` |
| `SuiCustomTupletDialog` | `ui/dialogs/customTuplets.ts` | class removed; adapter kept | `SuiCustomTupletDialogVue` |
| `SuiTabStaveDialog` | `ui/dialogs/tabStave.ts` | class and `SuiTabStaveAdapter` removed; `SuiTabStaveDialogVue` kept | `SuiTabStaveDialogVue` |
| `SuiTabNoteDialog` | `ui/dialogs/tabNote.ts` | **file deleted** (adapter goes with it) | none (unused) |
| `SuiAudioSettingsDialog` | `ui/dialogs/audioSettings.ts` | **file deleted** (adapter goes with it) | none (unused) |

## Registrations (FR-002, FR-003)

- **`application/exports.ts`**:
  - Remove the named imports and the `Smo` entries for the dialogs above. The entries are `SuiTempoDialog`, `SuiLibraryDialog`, `SuiTextBracketDialog`, `SuiKeySignatureDialog`, `SuiSlurAttributesDialog`, `SuiPedalMarkingDialog`, `SuiVoltaAttributeDialog` and `SuiHairpinAttributesDialog`.
  - Remove `export * from` for the deleted files: `audioSettings`, `library` and `tabNote`.
  - Keep `SuiTieAttributesDialog`, `SuiKeySignatureAdapter`, `SuiComponentAdapter`, `SuiDialogAdapterBase`, `SuiDialogBase`, `createAndDisplayDialog` and every control.
- **`ui/dialogs/factory.ts`**:
  - `initDialogTranslationElements` keeps only the tie entry.
  - Remove the imports of the hairpin, slur, pedal-marking and volta dialogs.
- **`ui/i18n/language.ts`**: remove `SuiHairpinAttributesDialog`, `SuiInsertMeasures`, `SuiSlurAttributesDialog`, `SuiTempoDialog` and `SuiVoltaAttributeDialog` from `allDialogs`.

## Leftover imports (FR-005)

| File | Unused import |
|------|---------------|
| `ui/menus/file.ts`, `note.ts`, `parts.ts`, `text.ts`, `voices.ts` | `createAndDisplayDialog` |
| `ui/dialogs/clefChange.ts`, `microtones.ts`, `scoreId.ts`, `transposeScore.ts`, `fileDialogs.ts` | `SuiComponentAdapter` and/or `SuiDialogAdapterBase` |
| each edited dialog file | any import that becomes unused once its class is removed (found with `--noUnusedLocals`) |

## Kept on purpose (FR-006, FR-007, FR-008)

- **Adapters**:
  - tempo, slur, hairpin, pedal marking, volta, text bracket, key signature, custom tuplet,
  - rehearsal mark (`rehearsalMark.ts`),
  - tie,
  - beam groups (`SuiBeamGroupsAdapter` in `beamGroupsVue.ts`).
- **Framework**:
  - `dialog.ts`: `SuiDialogBase`, `createAndDisplayDialog`, `InstallDialog`, `DialogDefinition`, the translation types.
  - `adapter.ts`: `SuiComponentAdapter`, `SuiDialogAdapterBase`, `getModifierDialogPosition`.
  - `components/*`, including `SuiTreeComponent` and `SuiPitchArrayComponentTab`.
  - `SmoDynamicComponentCtor` and `initDialogConstructors`.
- **Tie dialog**: `SuiTieAttributesDialog` and `TieMappingComponent`.
- **Label strings**: `ctor: 'Sui…Dialog'` in the ribbon, menus and key commands; `SuiModalButtonTypes` in `ribbon.ts`.
