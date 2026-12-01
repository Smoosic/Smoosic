# Implementation Plan: Finish the guitar tab feature

**Branch**: `guitar-tab` (Smoosic, SmoSchema, Demos) | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/047-guitar-tab/spec.md`; decisions on issue #64; sub-issues #66–#71.

## Summary

Draw and edit the guitar tab techniques VexFlow already supports. Articulations and annotations are copied to tab notes (#66). Two new note modifiers, fret text (#67) and bends (#70), are drawn on tab notes and edited from the Notes menu. The existing `SmoTabTie` is drawn with VexFlow's `TabTie`/`TabSlide` and added from the Lines menu (#68). A new `SmoVibrato` staff modifier is drawn with `VibratoBracket` above the music stave and the tab (#69). A new `hideMusicStave` setting on the tab stave draws the music stave faint on screen and leaves it out when printing (#71). Every new saved field goes into the SMO schema, and the strict schema suites cover it. See [research.md](research.md) for the decisions (D1–D12).

## Technical Context

**Language/Version**: TypeScript 5 (Smoosic), JavaScript/JSON (SmoSchema), TypeScript with Playwright (Demos)

**Primary Dependencies**: vexflow_smoosic 4.2.17 (TabTie, TabSlide, VibratoBracket, Bend, TabNote), Vue 3 for dialogs, ajv 8 in SmoSchema

**Storage**: SMO JSON in `.smz` files, browser storage and autosave; the SMO schema in SmoSchema

**Testing**: ts-node unit suites in `tests/` (new `test:guitar-tab`; extended `test:schema-features`); SmoSchema `npm test`; Demos Playwright checks (`npm run test:demos` / `check:local`)

**Target Platform**: Web browsers (the application and library builds)

**Project Type**: Web application and music notation library

**Performance Goals**: No extra repaint passes. Tab ties, vibrato and the faint stave are drawn during the existing measure and modifier render, before any DOM measurement (Principle #3).

**Constraints**:
- Scores without the new features save byte-for-byte as before, and all existing Demos pictures are unchanged.
- Demos must still build and type-check against the published Smoosic 2.0.6.

**Scale/Scope**: 3 new SMO classes, 1 new property, 4 new dialogs, 4 menu entries; 6 sub-issues

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| #1 Serialization | New objects use `SmoDynamicCtor`, `serializedMergeNonDefault` and enumerations by name. Legacy scores load (no new required fields; `SmoTabTie` unchanged). The schema is updated in SmoSchema and the strict feature score covers each new object. | Pass |
| #2 Editing logic tested | The new suite tests adding tab ties per adjacent pair, fret text and bends through operations, undo, copy and paste, transposition keeping fret text, and `SmoSelection.hasTabStave`. | Pass |
| #3 Rendering performance | All drawing happens inside `VxMeasure.render` / `VxSystem.renderModifier`; no new DOM measurement. The faint stave is an attribute on the existing group. | Pass |
| #4 Logical dependencies | SMO classes have no rendering code; `hasTabStave` lives in `smo/xform`; rendering reads SMO only; menus and dialogs call view operations. | Pass |
| Ecosystem | Schema in SmoSchema; drawing checks in Demos; vexflow_smoosic unchanged. | Pass |

Post-design re-check: the data model and contracts add no UI dependency to `src/smo` and no extra render pass. **Pass.**

## Project Structure

### Documentation (this feature)

```text
specs/047-guitar-tab/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── menus-and-dialogs.md
│   └── view-operations.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code

```text
Smoosic/
├── src/smo/data/noteModifiers.ts        # SmoFretText, SmoBend; ctor registration
├── src/smo/data/note.ts                 # fretText, bend on SmoNote (serialize/deserialize/setters)
├── src/smo/data/staffModifiers.ts       # SmoVibrato; SmoTabStave.hideMusicStave; SmoTabTie kind helpers
├── src/smo/xform/selections.ts          # SmoSelection.hasTabStave
├── src/smo/xform/operations.ts          # setFretText, setBend, tab tie pairs
├── src/render/vex/smoAdapter.ts         # fret text / x note head in tab positions
├── src/render/vex/vxNote.ts             # articulations, annotations, bends on tab notes
├── src/render/vex/vxMeasure.ts          # noteToTabMap; faint / not printed music stave
├── src/render/vex/vxSystem.ts           # getVxTabNote; SmoTabTie and SmoVibrato drawing
├── src/render/sui/formatter.ts          # tab stave takes the music stave's place when printing
├── src/render/sui/scoreRender.ts        # pass printing to the formatter; skip hidden-stave modifiers when printing
├── src/render/sui/scoreViewOperations.ts# addTabTies, addVibrato, setFretText, setBend
├── src/ui/menus/staffModifier.ts        # Tab tie submenu, Vibrato
├── src/ui/menus/note.ts                 # Fret text, Bend
├── src/ui/dialogs/{tabTieVue,vibratoVue,fretTextVue,bendVue}.ts
├── src/ui/components/dialogs/{tabTie,vibrato,fretText,bend}.vue
├── src/ui/dialogs/factory.ts            # SmoTabTie, SmoVibrato dialogs
├── src/ui/dialogs/tabStave.ts, src/ui/components/dialogs/guitarTab.vue  # Hide music stave
├── tests/guitarTab.ts                   # new suite (test:guitar-tab)
├── tests/featureScore.ts                # adds the new objects
├── changes.md, types/
SmoSchema/
├── smoosic-schema.json                  # SmoFretText, SmoBend, SmoVibrato, hideMusicStave
├── package.json (2.1.0), README.md
Demos/
├── src/guitarTabDemo.ts, src/runner.ts, test/guitarTabDemo.html
├── checks/visual.spec.ts (localOnly), checks/dialogCatalog.ts (new dialogs, localOnly), checks/pages.spec.ts
└── checks/visual.spec.ts-snapshots/guitarTabDemo-p0-*.png
```

**Structure Decision**: The existing layout of each repository; no new folders other than the spec.

## Complexity Tracking

No constitution violations.
