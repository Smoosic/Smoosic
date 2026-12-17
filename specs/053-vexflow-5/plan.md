# Implementation Plan: Move to VexFlow 5

**Branch**: `vex5` (issue #91, includes #58) | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/053-vexflow-5/spec.md`

## Summary

Smoosic moves from vexflow_smoosic 4.2.17 to upstream `vexflow` 5.12.0 on the `vex5` branch. It imports the font-free `vexflow/core` entry, and serves the four music fonts and Academico from its own files (`@vexflow-fonts/*`). A new `loadMusicFont` loads the score's font before drawing (research D1, D2).

All VexFlow use stays behind `src/common/vex.ts`:
- **Renamed identifiers** are fixed in place, and a new unit suite keeps VexFlow 4 names from coming back (D6).
- **Layout estimates** use a generated glyph width table with today's numbers, so they stay the same and still run in Node (D3).
- **Text** is measured by Smoosic's own `TextFormatter` (D4).
- **Chord symbol glyphs, dynamics and glyph notes** use VexFlow 5 glyph codes (D5).
- **The vexflow_smoosic-only calls** get local bridges: an annotation subclass (until an upstream PR is released), a copied vibrato line helper, the stave section's own box, and the new `Bend` and `Volta` calls (D7).

Selection geometry comes from VexFlow 5's `getBoundingBox`:
- `vexBox` gives element boxes in Smoosic's coordinates, and the mapper and `measureRenderedElements` use it first.
- They fall back to SVG measuring, and record the fallback, only when VexFlow has no box (D8).
- A note's box leaves out lyrics and chord symbols (D9).

The SMO classes stop importing VexFlow (D10). Changes VexFlow needs go to vexflow/vexflow from our fork, after the maintainer confirms (D11).

The Demos pictures will change. Each changed picture is reviewed side by side before its baseline is replaced. New Demos checks cover selection in each font and opening every library score (D12).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), as in the repo

**Primary Dependencies**:
- `vexflow` 5.12.0 (`vexflow/core`), replacing `vexflow_smoosic` 4.2.17;
- `@vexflow-fonts/bravura`, `gonville`, `petaluma`, `leland`, `academico` (font files only);
- Vue 3 and webpack 5, unchanged.

**Storage**: SMO JSON, unchanged. No schema change.

**Testing**:
- ts-node unit suites in `tests/`, plus the new `test:vex5-names`;
- `tsc`;
- Demos `test:demos`: pages, logic (with the new selection, font and library checks), dialogs, and pictures with review.

**Target Platform**: browser application and library

**Project Type**: music notation library and web application

**Performance Goals**: the largest library score opens within 10% of `main`'s time (SC-006). Box lookups replace SVG measuring, which should save the reflow.

**Constraints**:
- Saved files don't change.
- No CDN at run time.
- Unit tests run in Node without a canvas.
- main stays on 4.2.17 until the branch merges.
- Upstream PRs need the maintainer's go-ahead.

**Scale/Scope**:
- about 51 typed errors and about 30 untyped renames;
- 4 files with direct VexFlow imports;
- about 10 bridge functions in `vex.ts`;
- the box lookup in the mapper and in `measureRenderedElements`;
- 2 new Demos checks, and a picture review of the 15 baselines plus the per-font pictures.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle 1, serialization:** no saved field changes, and the schema is untouched. Old scores load, and a font VexFlow 5 can't load falls back for drawing only. **Pass.**
- **Principle 2, transformation logic:** pitch, duration, selection and clef logic don't change. The unit suites run unchanged, and layout estimates keep today's numbers (D3). **Pass.**
- **Principle 3, rendering performance:**
  - Boxes come from VexFlow's geometry, which needs no DOM reads, instead of `getBBox`, which forces a reflow.
  - Fonts load once and before drawing, so nothing is drawn twice.
  - Timing is measured against main (SC-006). **Pass.**
- **Principle 4, dependencies:**
  - The SMO classes lose their VexFlow imports (D10).
  - VexFlow is reached only through `vex.ts`, and a unit suite enforces it. **Pass. This fixes an existing violation.**
- **Ecosystem:**
  - VexFlow changes go to vexflow/vexflow from Smoosic/vex5_smoosic.
  - Demos gets the new checks and baselines.
  - SmoSchema is unchanged. **Pass.**

Re-check after design: unchanged, pass.

## Project Structure

### Documentation (this feature)

```text
specs/053-vexflow-5/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── vex-adapter.md
├── upstream.md          # bridges waiting for an upstream release, with PR links (written during implementation)
└── tasks.md             # from /speckit-tasks
```

### Source Code (repository root)

```text
package.json                     # vexflow 5.12.0, @vexflow-fonts/*; vexflow_smoosic removed
tsconfig.json, tests/tsconfig.json   # paths entry for vexflow/core
build/build.js                   # copy the font .woff2 files to release/styles/fonts/vexflow/
tools/glyphWidths.js             # generates src/render/vex/glyphWidths.ts from vexflow_smoosic 4.2.17 data
src/common/vex.ts                # the adapter: imports, renames, loadMusicFont, vexBox, glyph, dynamics, vibrato, annotation bridges
src/common/textformatter.ts      # imports only
src/render/vex/glyphWidths.ts    # generated table (new)
src/render/vex/glyphDimensions.ts
src/render/vex/vxMeasure.ts      # renames, tab dots, keep VexFlow objects for boxes
src/render/vex/vxNote.ts         # renames, annotation bridge, Bend, keep modifier objects
src/render/vex/vxSystem.ts       # TabTie notes, Volta, vibrato line, rehearsal mark box, keep modifier objects
src/render/vex/toVex.ts          # VexFlow 5 names in exported code
src/render/sui/renderState.ts    # await loadMusicFont before drawing
src/render/sui/scoreViewOperations.ts  # setEngravingFontFamily awaits loadMusicFont
src/render/sui/mapper.ts         # vexBox first, fallback recorded
src/render/sui/scoreRender.ts    # measure and staff modifier boxes from VexFlow
src/render/sui/svgHelpers.ts     # updateArtifactBox takes an optional VexFlow element
src/render/sui/textRender.ts     # chord glyph metrics from the table
src/render/sui/NoteEntryCaret.ts # VexFlow types through vex.ts
src/smo/data/note.ts, noteModifiers.ts, tuplet.ts, common.ts   # no VexFlow imports
tests/vex5Names.ts               # new unit suite
changes.md, types/               # change notes and regenerated declarations

../Demos/checks/                 # selection-in-each-font check, library-scores check, picture review page
../Demos/checks/visual.spec.ts-snapshots/   # new baselines after review
../vex5_smoosic/                 # branch for the Annotation reportWidth PR to vexflow/vexflow
```

**Structure Decision**: the existing layout. VexFlow stays behind `src/common/vex.ts`, and only render code uses it. The two sibling repos (Demos, and the fork) get their changes on branches named for the feature.

## Phases for implementation

1. **Build on VexFlow 5:** dependencies, the `paths` entry, the import in `vex.ts`, removing the SMO imports, and the renames. The result type-checks and the unit suites pass.
2. **Fonts and glyphs:** `loadMusicFont`, the font files in the build, the glyph width table, chord symbol glyphs, dynamics, glyph notes. Scores draw in each font.
3. **Bridges:** annotation width, vibrato line, Bend, Volta, tab dots, rehearsal mark box, and the ornament subclass check. The Demos feature pictures draw.
4. **Boxes (#58):** `vexBox` and `vexNoteBox`, keeping the VexFlow objects, the mapper and `measureRenderedElements`, and the fallback record. Selection works in each font.
5. **Upstream:** the `setReportWidth` PR prepared on the fork, and opened after the maintainer confirms. `upstream.md` lists it.
6. **Checks and review:** the Demos selection and library checks, timing, the picture review pages, and new baselines after approval. Then change notes and types.

## Complexity Tracking

No constitution violations.
