# Data Model: Enharmonic key choice for transposed parts

## SmoInstrument (saved)

| Field | Type | Default | Saved |
|---|---|---|---|
| `enharmonicKey` | boolean | `false` | only when `true` |

- Added to `SmoInstrumentParams` and `SmoInstrumentBooleanParams`, so `serialize()`, `SmoSystemStaff.deserialize` and the dialog pick it up like `usePercussionNoteheads`.
- `eq()` compares it, with the other booleans.
- Schema: `SmoInstrument.properties.enharmonicKey`, `{ "type": "boolean", "default": false }`.

## SmoMeasure (display state, not saved)

| Field | Type | Default | Saved |
|---|---|---|---|
| `enharmonicKey` | boolean | `false` | never: a display attribute, like `activeVoice` |

- Set by the staff from the instrument covering the measure:
  - in `SmoSystemStaff.deserialize`;
  - in `updateInstrumentOffsets`;
  - in `SmoScore.setNonTransposing`.
- Carried in undo buffers (`UndoBuffer.addMeasureDisplayState`), in paste JSON, and by `clone`.
- Read by every conversion between the measure's part key and its concert key.

**Invariant**: a measure's flag equals its instrument's `enharmonicKey` after any operation completes.

## Key naming (derived)

`partKey = vexKeySigWithOffset(concertKey, transposeIndex, enharmonicKey)` and
`concertKey = vexKeySigWithOffset(partKey, -transposeIndex, enharmonicKey)`. These are exact inverses for every key and offset (contract in [contracts/key-naming.md](contracts/key-naming.md)).

## State transitions

- **Instrument setting turned on or off** (dialog → `changeInstrument`):
  - `updateInstrumentOffsets` gets the concert key with the old flag and the part key with the new one;
  - the notes are respelled (`transposeToOffset`), and the measure flag is updated;
  - it's one whole-score undo step.
- **Load:** the instrument flag is read; each measure's flag is set before its constructor names the key; notes are as saved.
- **Undo/paste/view refresh:** the measure JSON carries the flag; the key name round-trips and the notes are kept.
