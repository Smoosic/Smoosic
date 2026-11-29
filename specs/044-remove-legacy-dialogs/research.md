# Research: Remove Unused Legacy Dialogs

## R1. How "unused" was established

**Decision**: An old dialog counts as unused when nothing constructs it and nothing passes it to `createAndDisplayDialog`, and the only remaining references are exports, translation registrations, comments or `ctor:` label strings. The search covered:
- `src/` (menus, ribbon, key commands, the modifier dialog factory),
- `tests/`,
- the Demos project (outside `node_modules`, `build` and `types`).

**Findings**:
- Every ribbon, menu and key-binding path calls the Vue function, for example `SuiTempoDialogVue`, `SuiKeySignatureDialogVue`, `SuiLibraryDialogVue` and `SuiCustomTupletDialogVue`.
- Strings such as `ctor: 'SuiTempoDialog'` are labels. They are not looked up as classes.
- The only old-framework dialogs still created are:
  - `SuiTieAttributesDialog`, created in `factory.ts`,
  - the Demos `DemoDialog`, created through `Smo.createAndDisplayDialog`.
- `tests/` and the Demos sources do not reference any of the 13 dialogs.

**Alternatives considered**: Removing code based on what the running app showed. Rejected, because a static search is complete and a manual run might miss a code path.

## R2. Which adapters stay

**Decision**: Keep the adapters that the Vue dialogs import:

| Adapter | Imported by |
|---------|-------------|
| `SuiTempoAdapter` | `tempoVue` |
| `SuiSlurAdapter`, `SlurNumber` | `slurVue` |
| `SuiHairpinAdapter`, `SmoHairpinNumberParams` | `hairpinVue` |
| `SuiPedalMarkingAdapter` | `pedalMarkingVue` |
| `SuiVoltaAdapter`, `SmoVoltaNumberParam` | `voltaVue` |
| `SuiTextBracketAdapter` | `textBracketVue` |
| `SuiKeySignatureAdapter` | `keySignatureVue`; also in the `Smo` object |
| `SuiCustomTupletAdapter` | `customTupletsVue` |
| `SuiRehearsalMarkAdapter` | `rehearsalMarkVue` |
| `SuiTieAdapter` | the tie dialog |

Remove these adapters, because nothing outside their own old dialog uses them:
- `SuiAudioSettingsAdapter`
- `SuiTabNoteAdapter`
- `SuiTabStaveAdapter`
- `SuiLibraryAdapter`

`libraryVue` and `library.vue` do not import `library.ts`; they only mention the old dialog in comments.

**Rationale**: FR-004 and FR-006.

## R3. Translation registrations and the translation editor

**Decision**: Remove the four removed dialogs from `initDialogTranslationElements`:
- `SuiHairpinAttributesDialog`
- `SuiPedalMarkingDialog`
- `SuiSlurAttributesDialog`
- `SuiVoltaAttributeDialog`

Keep `SuiTieAttributesDialog` there.

Remove `SuiHairpinAttributesDialog`, `SuiInsertMeasures`, `SuiSlurAttributesDialog`, `SuiTempoDialog` and `SuiVoltaAttributeDialog` from `SmoTranslator.allDialogs`.

Leave the `language_*.js/json` text entries as they are.

**Rationale**:
- `SmoTranslationEditor.getDialogTranslationHtml` looks up each listed name in the `Smo` object. A missing name is already handled: it logs a warning and skips the dialog. Several names on the list never existed, for example `SuiLoadFileDialog`. So leftover names cannot cause errors, but removing them stops the warnings.
- The language data is only text. Language switching is not implemented yet (`setLanguage` logs "need to implement languages").

**Alternatives considered**: Also pruning the language JSON files. Rejected because it isn't needed and would make large data-file diffs.

## R4. Finding imports that became unused

**Decision**: Do a one-off run of `npx tsc --noEmit --noUnusedLocals -p .` and keep only its reports for files this feature touches. The project's `tsconfig` stays as it is.

**Rationale**: `noUnusedLocals` is not turned on for the project. Turning it on would flag unrelated code all over the source. A one-off run finds every import left behind in the edited files, which FR-005 asks for.

## R5. Before and after results

**Decision**: Before editing, record:
- the type check result,
- the result of each unit suite listed in `package.json` under `test:*` (except `test:demos`),
- `npm run test:demos`: page, logic (QUnit totals) and visual counts.

Run the same commands after the change and compare.

**Rationale**: SC-003 requires the same counts. Recording a baseline separates failures this feature causes from ones that were already there.

## R6. Type declarations and the Demos drift check

**Decision**: Run `npm run types` after the change. The Demos `typecheck:local` step reads `../Smoosic/types/...`, so it confirms that the custom-dialog example still compiles against the slimmer API.

**Rationale**: FR-012 and SC-004. If a kept framework name had been removed by mistake, `customMenuDialog.ts` would fail to compile there.

## R7. Compatibility note

**Decision**: Add an entry to `changes.md` listing each removed exported name, with the Vue replacement where there is one. Examples: `SuiTempoDialog` → `SuiTempoDialogVue`; `SuiTabNoteDialog` → none (unused).

**Rationale**: FR-013. Outside code could have referred to `Smo.SuiTempoDialog` and similar names.
