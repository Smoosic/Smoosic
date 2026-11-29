# Contract: Public API Changes

These are the changes to what `smoosic` exports, both as module exports and through the `Smo` default object.

## Removed

| Name | Export path | Use instead |
|------|-------------|-------------|
| `SuiInsertMeasures` | module | `SuiInsertMeasuresVue` |
| `SuiTempoDialog` | module, `Smo` | `SuiTempoDialogVue` |
| `SuiKeySignatureDialog` | module, `Smo` | `SuiKeySignatureDialogVue` |
| `SuiSlurAttributesDialog` | module, `Smo` | `SuiSlurAttributesDialogVue` |
| `SuiHairpinAttributesDialog` | module, `Smo` | `SuiHairpinAttributesDialogVue` |
| `SuiPedalMarkingDialog` | module, `Smo` | `SuiPedalMarkingDialogVue` |
| `SuiVoltaAttributeDialog` | module, `Smo` | `SuiVoltaAttributeDialogVue` |
| `SuiTextBracketDialog` | module, `Smo` | `SuiTextBracketDialogVue` |
| `SuiLibraryDialog`, `SuiLibraryAdapter`, `LibraryDefinition` (and other `library.ts` exports) | module, `Smo` (dialog) | `SuiLibraryDialogVue` |
| `SuiCustomTupletDialog` | module | `SuiCustomTupletDialogVue` |
| `SuiTabStaveDialog`, `SuiTabStaveAdapter` | module | `SuiTabStaveDialogVue` |
| `SuiTabNoteDialog`, `SuiTabNoteAdapter` | module | none |
| `SuiAudioSettingsDialog`, `SuiAudioSettingsAdapter` | module | none |

## Guaranteed unchanged

Everything the Demos custom-dialog example uses, and everything the tie dialog depends on, keeps the same name and behavior:
- `SuiDialogBase`
- `SuiDialogAdapterBase`
- `SuiComponentAdapter`
- `SuiDialogParams`
- `DialogDefinition`
- `createAndDisplayDialog` (module and `Smo`)
- `SuiConfiguredMenu`, `SuiConfiguredMenuOption`, `SuiMenuBase`, `SuiMenuCustomizer`
- all `Sui*Component` and `Sui*Composite` controls, plus `SmoDynamicComponentCtor`
- `SuiTieAttributesDialog`, `SuiTieAdapter`
- every kept adapter listed in [data-model.md](../data-model.md)
- every `Sui*Vue` dialog function

**How this is checked**: the Demos project's `typecheck:local`. It compiles `src/customMenuDialog.ts` against the regenerated `types/`.
