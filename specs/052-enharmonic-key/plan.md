# Implementation Plan: Enharmonic key choice for transposed parts

**Branch**: `enharmonic-key` (issue #87) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/052-enharmonic-key/spec.md`

## Summary

`SmoInstrument` gets `enharmonicKey` (boolean, default false, saved only when true). One function, `SmoMusic.vexKeySigWithOffset(key, offset, enharmonic)`, names part keys for the whole program:
- A key on an enharmonic pair follows the direction of the key it was moved from.
- `enharmonic` swaps C#↔Db and F#↔Gb when the offset is not 0.
- An offset of 0 keeps the key as written.

The same rule, with the same flag, converts a part key back to its concert key. So the round trip never changes the concert key, including for a horn (+7) in concert F# or Gb (research D2).

Measures are rebuilt from the concert key in many places: the constructor, `getDefaultMeasure`, undo, paste and the view. So each measure carries its instrument's flag as an unsaved display attribute, `SmoMeasure.enharmonicKey`, like `activeVoice`:
- The staff sets it from the instrument when it builds or re-maps its measures.
- Undo, paste and view JSON carry it.
- Every key conversion reads it (D3, D4).

An instrument change respells the notes for the new key name (D5), and becomes a whole-score undo step, so undo also restores the instrument (D6).

MusicXML import is also fixed. It read 5 and 6 flats as C# and F#; it now reads them as Db and Gb, and turns the flag on where the file's part key is the other name (D7). The Instrument dialog gets a toggle. The SmoSchema version goes to 2.4.0.

## Technical Context

**Language/Version**: TypeScript (strict), as in the repo

**Primary Dependencies**: VexFlow fork (key signatures drawn by name), Vue 3 (dialog)

**Storage**: SMO JSON (`.smz`/`.json`). New optional property `SmoInstrument.enharmonicKey`. `SmoMeasure.enharmonicKey` is never saved.

**Testing**:
- ts-node unit suites in `tests/` (a new one is added, `test:enharmonic-key`);
- the strict schema suites (`test:schema-*`);
- Demos `test:demos`, which runs pages, logic, dialogs and pictures.

**Target Platform**: browser application and library

**Project Type**: music notation library and web application

**Performance Goals**: no measurable cost. The work is O(measures) when keys or instruments change, as today.

**Constraints**:
- Old scores load and draw as before: no library score uses C#, Db, F# or Gb (research D8).
- Demos pictures must not change.
- Every conversion between part key and concert key must use the same flag.

**Scale/Scope**: about 12 call sites of the key conversion, the measure display attribute, the staff instrument mapping, an instrument-change undo step, MusicXML import, the dialog, the schema, and Demos checks.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Principle 1, serialization:**
  - The new instrument property is saved only when true, and old scores load with it false.
  - The measure attribute is display state, never saved.
  - The schema is updated in SmoSchema (2.4.0), and the strict suites cover a score with the property on. **Pass.**
- **Principle 2, transformation logic:**
  - Unit tests cover the spelling table, the round trip, note respelling, instrument change and undo, paste, adding measures, key changes, the concert/transposed switch, part views and MusicXML. **Pass.**
- **Principle 3, rendering performance:** there's no new rendering work; key names are already compared to decide when a key signature is drawn. **Pass.**
- **Principle 4, dependencies:** the logic is in `src/smo`. The dialog toggle only sets the instrument property. **Pass.**

Re-check after design: unchanged, pass.

## Project Structure

### Documentation (this feature)

```text
specs/052-enharmonic-key/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── key-naming.md
└── tasks.md             # from /speckit-tasks
```

### Source Code (repository root)

```text
src/smo/data/music.ts            # vexKeySigWithOffset(key, offset, enharmonic), vexKeySignatureTranspose(..., enharmonic)
src/smo/data/staffModifiers.ts   # SmoInstrument.enharmonicKey (boolean param), eq() compares booleans
src/smo/data/measure.ts          # SmoMeasure.enharmonicKey display attribute; constructor, getDefaultMeasure, clone
src/smo/data/systemStaff.ts      # deserialize sets each measure's flag from its instrument; updateInstrumentOffsets
src/smo/data/score.ts            # serializeColumnMapped, addKeySignature, setTransposing, setNonTransposing, addStaff
src/smo/xform/undo.ts            # addMeasureDisplayState carries the flag; concert conversions use it
src/smo/xform/copypaste.ts       # copy and paste conversions use the flag; ser carries it
src/smo/mxml/xmlToSmo.ts         # fifths -5/-6 read as Db/Gb; flag set from the file's part key
src/render/sui/scoreView.ts      # replaceMeasureView conversion uses the flag
src/render/sui/scoreViewOperations.ts  # changeInstrument becomes a whole-score undo step
src/ui/components/dialogs/instrumentProperties.vue  # Enharmonic key toggle
tests/enharmonicKey.ts           # new suite, test:enharmonic-key
tests/featureScore.ts            # feature score gains an instrument with the flag (strict schema)
../SmoSchema/smoosic-schema.json # SmoInstrument.enharmonicKey, version 2.4.0
../Demos/checks/dialogCatalog.ts # Instrument dialog toggle check (local only)
../Demos/src/checks/logicChecks.ts  # transposed part key check (local only)
```

**Structure Decision**: single project. The logic goes in `src/smo`, the UI in `src/ui`, and the checks in `tests/` and Demos, following the existing layout.

## Complexity Tracking

No constitution violations.
