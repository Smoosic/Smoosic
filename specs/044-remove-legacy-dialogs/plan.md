# Implementation Plan: Remove Unused Legacy Dialogs

**Branch**: `044-remove-legacy-dialogs` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/044-remove-legacy-dialogs/spec.md`

## Summary

This feature removes 13 old dialog classes that nothing opens, together with:
- their exports from `src/application/exports.ts` and the `Smo` object,
- their registrations for translation,
- any adapter or helper that only those dialogs used,
- leftover imports of the old framework that nothing uses.

Kept unchanged:
- the adapters that Vue dialogs reuse,
- the old framework (base classes, controls and the control registry),
- the tie dialog.

The work is done in this order:
1. Record test results before the change.
2. Remove the code, one file at a time.
3. Run the type checker with unused-import detection, to find imports that became unused.
4. Regenerate the type declarations.
5. Run the Smoosic unit tests and the Demos checks against the local Smoosic, and compare with the results from step 1.

## Technical Context

**Language/Version**: TypeScript 5.9; Vue 3.5 single-file components for the current dialogs.

**Primary Dependencies**:
- webpack 5 and ts-loader for the build,
- jQuery for the old framework,
- Vue 3 for the current dialogs.

**Storage**: N/A

**Testing**:
- `npx tsc --noEmit` (type check). A one-off run with `--noUnusedLocals` finds imports that became unused.
- The ts-node unit suites (`npm run test:*`).
- `npm run test:demos`, which runs the Demos project's `check:local`: page, logic and visual checks in Chromium against the local Smoosic source.

**Target Platform**: Browser (Chromium checks); Node for the unit suites.

**Project Type**: Library and web application (Smoosic). The Demos project is a sibling repo that consumes it.

**Performance Goals**: None. The bundle gets slightly smaller because less code is shipped.

**Constraints**:
- No change in what the app does.
- The public framework API keeps the same names.
- The Demos custom-dialog example must build without being edited.

**Scale/Scope**:
- Three files deleted outright.
- About eight files lose one class each.
- About ten files lose imports only.
- `exports.ts`, `factory.ts` and `language.ts` are edited.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Effect | Status |
|-----------|--------|--------|
| 1. Serialization | No SMO classes or serialized data change. | Pass |
| 2. Editing logic tested | No editing logic changes. The adapters, which hold the dialogs' editing logic, are kept as they are. The unit suites are run before and after. | Pass |
| 3. Rendering performance | No rendering code changes. | Pass |
| 4. Logical dependencies | Only UI-layer code is removed. `smo/` and `render/` are not touched. | Pass |
| Ecosystem (Demos holds the browser checks) | The Demos checks against the local source are the end-to-end check. | Pass |

Re-checked after design: no change. Nothing needs justifying.

## Project Structure

### Documentation (this feature)

```text
specs/044-remove-legacy-dialogs/
├── plan.md
├── research.md
├── data-model.md        # inventory: removed / kept, per file
├── quickstart.md
├── contracts/
│   └── public-api.md    # exported names removed vs. guaranteed kept
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/application/exports.ts             # drop imports, export-star lines, Smo entries
src/ui/dialogs/
├── addMeasure.ts        # remove SuiInsertMeasures (keep SuiInsertMeasuresVue)
├── audioSettings.ts     # DELETE (dialog + adapter, no other users)
├── customTuplets.ts     # remove SuiCustomTupletDialog (keep SuiCustomTupletAdapter)
├── hairpin.ts           # remove SuiHairpinAttributesDialog (keep adapter)
├── keySignature.ts      # remove SuiKeySignatureDialog (keep adapter)
├── library.ts           # DELETE (dialog + SuiLibraryAdapter, not used by libraryVue)
├── pedalMarking.ts      # remove dialog (keep adapter)
├── slur.ts              # remove dialog (keep adapter, SlurNumber)
├── tabNote.ts           # DELETE (dialog + adapter, no other users)
├── tabStave.ts          # remove SuiTabStaveDialog + SuiTabStaveAdapter (keep SuiTabStaveDialogVue)
├── tempo.ts             # remove dialog (keep adapter)
├── textBracket.ts       # remove dialog (keep adapter)
├── volta.ts             # remove dialog (keep adapter, SmoVoltaNumberParam)
├── factory.ts           # drop removed dialogs from initDialogTranslationElements + imports
├── clefChange.ts, microtones.ts, scoreId.ts, transposeScore.ts, fileDialogs.ts   # unused imports
src/ui/menus/{file,note,parts,text,voices}.ts   # unused createAndDisplayDialog import
src/ui/i18n/language.ts                         # SmoTranslator.allDialogs list
types/                                          # regenerated (npm run types)
changes.md                                      # API change note
```

**Structure Decision**: All changes are in the Smoosic repo. The Demos repo is only used to check the result and is not edited. The kept adapters stay in the files they are in now. The Vue dialogs import them from there, so moving them would mean extra changes for no benefit.

## Complexity Tracking

None. The constitution check has no violations.
