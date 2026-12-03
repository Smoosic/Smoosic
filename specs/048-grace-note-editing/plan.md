# Implementation Plan: Edit grace notes

**Branch**: `grace-notes` (Smoosic, SmoSchema, Demos) | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/048-grace-note-editing/spec.md`; decisions on issue #73; sub-issues #74–#77.

## Summary

Make grace notes editable with the keys that already edit notes. Selecting a grace note opens a modeless Grace Notes dialog (arrows, +, x, Slur to note, Slash, Close), and while grace notes are selected the existing view operations act on them (#74, #75). Grace notes get `beamState`, replacing the legacy `endBeam`, and are beamed in runs (#76). A slur selector's single `pitches` entry becomes a grace note index, kept up to date as grace notes are added and deleted, cleared on load where it can't mean a grace note, and drawn from the grace note (#77). The SMO schema in SmoSchema describes `beamState` and the grace slur selectors. See [research.md](research.md) for decisions D1–D9.

## Technical Context

**Language/Version**: TypeScript 5 (Smoosic), JSON/JavaScript (SmoSchema), TypeScript with Playwright (Demos)

**Primary Dependencies**: vexflow_smoosic 4.2.17 (`GraceNoteGroup.beamNotes(subset)`, `Beam.breakSecondaryAt`, `GraceNote`), Vue 3 dialogs, ajv 8 in SmoSchema

**Storage**: SMO JSON (`.smz`, autosave); the SMO schema in SmoSchema

**Testing**: ts-node unit suites in `tests/` (new `test:grace-notes`; extended `test:schema-features` via `tests/featureScore.ts`); SmoSchema `npm test`; Demos Playwright checks (`npm run test:demos`)

**Target Platform**: Web browsers (application and library builds)

**Project Type**: Web application and music notation library

**Performance Goals**: No extra render passes: grace beams and grace slurs are drawn during the existing note and modifier render. The dialog's `sync` reads tracker state only; it never measures the DOM (Principle #3).

**Constraints**:
- Scores with grace notes and no new edits save as before, except that a legacy `endBeam: true` is written as `beamState: "end"` (none in the library).
- Existing Demos pictures unchanged; Demos still compiles against the published Smoosic.
- Keys stay in the existing key bindings; no second key map.

**Scale/Scope**: 1 changed SMO class, 1 changed selector meaning, 1 rewritten dialog, grace branches in ~10 view operations; 4 sub-issues

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| #1 Serialization | `beamState` saved by name, default not saved; legacy `endBeam` read and no longer written; stale slur `pitches` cleared on load; schema updated in SmoSchema; the strict feature score covers a grace chord, dotted grace notes, a beam break and grace slurs. | Pass |
| #2 Editing logic tested | New `test:grace-notes` suite: lengths change only the grace note, chords, beam keys, legacy `endBeam`, slur index updates on add/delete, bad indices, load-time clearing, undo, copy and paste. | Pass |
| #3 Rendering performance | Beams and slurs drawn in the existing passes; no DOM reads added. | Pass |
| #4 Logical dependencies | Index updates and slur reading live in `src/smo`; the dialog controller lives in `src/ui` and is called from the event handler, not the tracker. | Pass |

Re-check after design: still Pass. No violations to track.

## Project Structure

### Documentation (this feature)

```text
specs/048-grace-note-editing/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── keys-and-dialog.md
│   └── smo-format.md
├── checklists/requirements.md
└── tasks.md            (from /speckit-tasks)
```

### Source Code

```text
Smoosic/
├── src/smo/data/noteModifiers.ts        SmoGraceNote.beamState, beamStates, legacy endBeam
├── src/smo/data/staffModifiers.ts       SmoSlur.graceIndex
├── src/smo/data/systemStaff.ts          clear stale slur pitches on load
├── src/smo/xform/operations.ts          add/remove grace note at index, updateGraceSlurs, dot/undot,
│                                         interval/pitch/beam on grace notes, grace slur creation,
│                                         empty pitches on new slurs
├── src/smo/xform/copypaste.ts           keep slur pitches on paste
├── src/render/vex/vxNote.ts             beam runs of grace notes
├── src/render/sui/scoreRender.ts        draw slur ends from grace notes
├── src/render/sui/tracker.ts            grace arrows, grow fix, grace pitch index, selectGraceNotes
├── src/render/sui/scoreViewOperations.ts grace branches, slur undo grouping, reselect after redraw
├── src/application/eventHandler.ts      await key actions, grace mode sync, Escape
├── src/ui/dialogs/dialog.ts             modeless option
├── src/ui/dialogs/gracenote.ts          SuiGraceNoteMode controller
├── src/ui/components/dialogs/graceNotes.vue  arrows, +, x, Slur to note, Slash, Close
├── src/ui/dialogs/factory.ts            SmoGraceNote opens grace note mode
├── src/styles/dialogs.css               modeless dialog lets clicks through
├── tests/graceNotes.ts                  new suite (package.json test:grace-notes)
├── tests/featureScore.ts                grace chord, dots, beam break, grace slurs
├── changes.md, types/
SmoSchema/
├── smoosic-schema.json                  SmoGraceNote.beamState, endBeam legacy, slur selector text
├── package.json, package-lock.json      2.2.0
Demos/
├── src/graceNoteDemo.ts, test/graceNoteDemo.html, runner entry
├── checks/pages.spec.ts, checks/visual.spec.ts (+ baseline)
├── checks/dialogCatalog.ts              grace note dialog: old publishedOnly, new localOnly
```

**Structure Decision**: Existing layout; no new modules beyond the test suite and the demo.

## Complexity Tracking

No constitution violations.
