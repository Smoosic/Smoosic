# Implementation Plan: Ornament accidentals, delayed ornaments, and finger and string numbers

**Branch**: `ornaments-fingering` (Smoosic, SmoSchema, Demos) | **Date**: 2026-12-04 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/049-ornaments-fingering/spec.md`; decisions in the body of #79 and on #15.

## Summary

Trills, mordents and turns get an accidental above and below (`SmoOrnament.accidentalAbove`, `accidentalBelow`, drawn with VexFlow's `Ornament.setUpperAccidental` / `setLowerAccidental`), and the Ornaments dialog sets them along with Delayed, which is the existing `offset: on | after` (#79). Notes get a `fingering` object holding one entry per fingered pitch, with a finger number, a string number and a position for each; a new Notes > Fingering dialog edits it one row per pitch, like the Fret Text dialog, and drawing uses stacked text above or below, VexFlow `FretHandFinger` left or right, and VexFlow `StringNumber` for string numbers (#15). The SMO schema in SmoSchema describes both. See [research.md](research.md) for decisions D1 to D10.

## Technical Context

**Language/Version**: TypeScript 5 (Smoosic), JSON/JavaScript (SmoSchema), TypeScript with Playwright (Demos)

**Primary Dependencies**: vexflow_smoosic 4.2.17 (`Ornament.setUpperAccidental`, `setLowerAccidental`, `setDelayed`; `FretHandFinger`; `StringNumber`; `Annotation`), Vue 3 dialogs, ajv 8 in SmoSchema

**Storage**: SMO JSON (`.smz`, autosave); the SMO schema in SmoSchema

**Testing**: ts-node unit suites in `tests/` (new `test:ornaments-fingering`; extended `test:schema-features` via `tests/featureScore.ts`); SmoSchema `npm test`; Demos Playwright checks (`npm run test:demos`)

**Target Platform**: Web browsers (application and library builds)

**Project Type**: Web application and music notation library

**Performance Goals**: The new marks are added as VexFlow modifiers during the existing note render; no extra passes and no DOM reads (Principle #3).

**Constraints**:
- Scores without the new markings save exactly as before (new values are left out when empty or default).
- Existing Demos pictures unchanged; Demos still compiles against the published Smoosic.
- No change to MusicXML or playback.

**Scale/Scope**: 1 changed SMO class (`SmoOrnament`), 1 new SMO class (`SmoFingering`), 1 changed dialog, 1 new dialog, 2 view operations; 2 issues

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| #1 Serialization | New values saved only when set; positions saved as names; old scores load unchanged; schema updated in SmoSchema; the strict feature score covers ornament accidentals, a delayed ornament, a fingered chord and string numbers. | Pass |
| #2 Editing logic tested | New `test:ornaments-fingering` suite: ornament options only on trills/mordents/turns, fingering by pitch position across several notes, pitches added and removed keep numbers on their pitch, clone, copy and paste, undo, save and load. | Pass |
| #3 Rendering performance | Marks added as modifiers in the existing render; no DOM reads added. | Pass |
| #4 Logical dependencies | `SmoFingering` and the pitch remapping live in `src/smo`; drawing in `src/render/vex`; dialogs in `src/ui`. | Pass |

Re-check after design: still Pass. No violations to track.

## Project Structure

### Documentation (this feature)

```text
specs/049-ornaments-fingering/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── dialogs.md
│   └── smo-format.md
├── checklists/requirements.md
└── tasks.md            (from /speckit-tasks)
```

### Source Code

```text
Smoosic/
├── src/smo/data/noteModifiers.ts        SmoOrnament accidentals, hasOptions(); SmoFingering
├── src/smo/data/note.ts                 fingering field, save/load, setFingering, pitch remapping
│                                         in sortPitches / toggleAddPitch / removePitchAt
├── src/smo/xform/operations.ts          setOrnamentOptions, setFingering
├── src/smo/xform/rebar.ts               a split note's tied continuation drops its fingering
├── src/render/vex/vxNote.ts             ornament accidentals; finger and string numbers
├── src/render/vex/toVex.ts              the same in the exported VexFlow code
├── src/render/sui/scoreViewOperations.ts setOrnamentOptions, setFingering (score + store, undo);
│                                         chord pitch delete uses removePitchAt
├── src/ui/dialogs/ornament.ts, src/ui/components/dialogs/ornaments.vue   accidentals and Delayed
├── src/ui/dialogs/fingering.ts, src/ui/components/dialogs/fingering.vue  new dialog
├── src/ui/menus/note.ts                 Fingering menu entry
├── tests/ornamentsFingering.ts          new suite (package.json test:ornaments-fingering)
├── tests/featureScore.ts, tests/schemaFeatureScore.ts   new features in the strict score
├── changes.md, types/
SmoSchema/
├── smoosic-schema.json                  SmoOrnament accidentals, SmoFingering, SmoNote.fingering
├── package.json, package-lock.json      2.3.0
Demos/
├── src/ornamentFingeringDemo.ts, test/ornamentFingeringDemo.html, runner entry
├── checks/pages.spec.ts, checks/visual.spec.ts (+ baseline)
├── checks/dialogCatalog.ts              Fingering dialog check; Ornaments dialog options check (localOnly)
```

**Structure Decision**: Existing layout; new files are one SMO class inside an existing module, one dialog, one test suite and one demo.

## Complexity Tracking

No constitution violations.
