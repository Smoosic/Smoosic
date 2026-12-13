# Research: Enharmonic key choice for transposed parts

## D1. How part keys are named today

- **Decision:** replace the naming rule in `SmoMusic.vexKeySigWithOffset`, the one function every key conversion uses.
- **Findings:**
  - The function adds the offset to the key's pitch and takes `smoIntToPitch`'s name for the result: pitch class 1 is `db`, and pitch class 6 is `f#`. Then `toValidKeySignature` maps a#→bb, g#→ab, d#→eb and cb→b.
  - The special case `c#` with a flat source key → `db` never fires, because the name is already `db`.
  - Corrected while implementing: `smoIntToPitch` names pitch class 1 `c#`. The special case changes it to `db` when the source key's name contains the letter `b`. That is every flat key, and also B, by accident. Pitch class 6 is always `f#`.
  - So today concert B on a Bb clarinet (+2) gives Db, concert Eb with +3 gives F#, and concert C gives C# and F#.
  - Offset 0 also goes through the pitch number, so `gb` becomes `f#`. The renderer draws every key with `vexKeySignatureTranspose(key, 0)`, so a measure in Gb is drawn as F#. Choosing Gb Major in the key dialog shows F#.
- **Alternatives considered:**
  - A separate function for parts. Rejected: there are about 12 call sites in both directions, and they must all agree (D2).

## D2. The naming rule, and why the reverse conversion needs the flag

- **Decision:** `vexKeySigWithOffset(key, offset, enharmonic = false)` works out the name as today, then, if the result is on an enharmonic pair:
  - **Offset 0:** return the source key as written, if it's on a pair. The flag is ignored.
  - **Otherwise:**
    - the default is the sharp name if the source key is a sharp key (`keyFifths > 0`), the flat name if it's flat (`< 0`), and today's name for C;
    - with `enharmonic`, the other name.
- **Rationale:** the default follows the user's example (concert B, +2 → C#). The flag is the switch they asked for. Offset 0 keeping the key fixes the Gb bug in D1.
- **The reverse conversion:**
  - Part → concert is the same function with a negative offset. Both a concert key and its part key can be on a pair when the offset mod 12 is 0, 5 or 7. A horn is +7: concert F#/Gb gives part C#/Db.
  - With the direction rule alone, the round trip is stable: F# → C# → F#, and Gb → Db → Gb.
  - With the flag, Gb → C# (flag), and C# → F# without the flag, which changes the concert key. Passing the same flag in reverse gives C# → F# → swapped → Gb, which is right.
  - So every conversion between a part and its concert key passes the measure's flag, in both directions.
- **Alternatives considered:**
  - Applying the flag only forward, and fixing keys after each rebuild. Rejected: the reverse step loses the concert key in the cases above, and saved scores would change key.

## D3. Where the flag lives on a measure

- **Decision:** `SmoMeasure.enharmonicKey` is a display attribute, like `activeVoice`:
  - it's in `defaultAttributes` and `displayAttributes`, so `serialize()` never writes it;
  - it's read from params when present;
  - the constructor and `getDefaultMeasure` pass it to the key conversion;
  - `clone` copies it.
- **Rationale:** measures are rebuilt from a concert key in:
  - the constructor (`measure.ts:417`);
  - `getDefaultMeasure` (`measure.ts:918`);
  - undo (`undo.ts`, three branches);
  - paste (`copypaste.ts:1175`);
  - the view refresh (`scoreView.ts:884`).
  Each one converts part → concert and back. With the flag on the measure and in its JSON, each round trip keeps the name and needs no fix afterwards.
- **Alternatives considered:**
  - The staff respells measures after every rebuild. Rejected: notes in rebuilt measures are already spelled for the chosen key, and respelling them again moves them 12 more fifths (Db → C double-sharp territory), so the fix would have to tell the cases apart.
  - Saving the flag per measure. Rejected: it's derived from the instrument, and saving it would mean a second schema change and could disagree with the instrument.

## D4. Who sets the measure flag, and the call sites

- **Decision:** the staff sets each measure's flag from its instrument:
  - in `SmoSystemStaff.deserialize`, on the measure JSON before the constructor, from the instrument covering that measure index;
  - in `updateInstrumentOffsets`, after the conversion.

The conversion call sites, with the flag each one uses:

| Site | Direction | Flag |
|---|---|---|
| `SmoMeasure` constructor | concert → part | `params.enharmonicKey` |
| `SmoMeasure.getDefaultMeasure` | part → concert, then the constructor | `params.enharmonicKey` |
| `SmoSystemStaff.updateInstrumentOffsets` | part → concert | the measure's (old) flag |
| | concert → part | the new instrument's flag |
| `SmoScore.serializeColumnMapped` | part → concert | the measure's |
| `SmoScore.addKeySignature` | concert → part | the measure's |
| `SmoScore.setTransposing` | part → concert | the measure's |
| `SmoScore.setNonTransposing` | concert → part | the instrument's (and set it on the measure) |
| `SmoScore.addStaff` | proto part → concert | the proto measure's |
| `PasteBuffer` copy (`copypaste.ts:535`) | part → concert, through `vexKeySignatureTranspose` | the source measure's |
| `PasteBuffer.pasteSelections` (`:1175`) | part → concert | the measure's; `ser.enharmonicKey` too |
| `UndoBuffer.undo`, column and measure branches | part → concert | from the JSON |
| `SuiScoreView.replaceMeasureView` | part → concert | from the serialized measure |

- **Display state:** `UndoBuffer.addMeasureDisplayState` adds `enharmonicKey` next to `activeVoice`. Staff and score buffers rebuild through `SmoSystemStaff.deserialize`, which takes the flag from the instrument.
- **Renderer calls** at offset 0 (`toVex`, `vxMeasure`, `formatter`) need no flag; they now keep the key as written.

## D5. Respelling notes when the name changes

- **Decision:** `updateInstrumentOffsets` already calls `measure.transposeToOffset(offset, targetKey)`. With the same offset and a new key name, that calls `SmoMusic.transposePitchForKey` with offset 0.
  - It shifts each pitch by the difference in fifths between the keys, ±12 for an enharmonic pair: C# → Db, E# → F, B → Cb.
  - Pitches that would go out of range are spelled by `spellSoundingValue` for the new key.
- **Rationale:** no new respelling code is needed. Rebuild paths (D3) never call it, so notes already spelled for the key aren't respelled twice.

## D6. Undo of an instrument change

- **Finding:** `changeInstrument` records only measure buffers, so undo restores the measures but leaves the new instrument in place. Today the instrument change can't be fully undone. With the flag, the measures would go back to the old key while the instrument kept the new flag.
- **Decision:** `changeInstrument` records a whole-score undo step (`_undoScore`), as setting the time signature already does.
- **Alternatives considered:**
  - A new staff-level undo type. Rejected: more code for a rare operation, and whole-score undo is already used for similar edits.

## D7. MusicXML

- **Import finding:** `xmlToSmo` maps `<fifths>` through `circleOfFifths`, which has 12 entries. So −5 → `c#` (7 sharps) and −6 → `f#`: a part written in Db or Gb imports in the wrong key signature.
- **Import decision:**
  - Map −5 → `db` and −6 → `gb`; ±7 stay as today (`c#`, `b`).
  - After the staff is built, for each instrument with a transposition, look at the first measure it covers whose key is on a pair. Turn the flag on if that key isn't the default name, `f(f(key, −ti), ti)`. Then set every measure the instrument covers to that flag.
  - When the concert key is itself on a pair (offset mod 12 of 0, 5 or 7), the default already matches the file, so the flag stays off and the key is kept as written.
- **Export:** `smoToXml` writes fifths from the measure's key name (`getFlatsInKeySignature` and `getSharpsInKeySignature`). Db gives −5, so it needs no change. A round-trip test confirms it.

## D8. Old scores and pictures

- **Finding:** a scan of the 107 library scores in SmoScores found no measure in C#, Db, F#, Gb or Cb, as written or as a transposed part. 58 of the scores have a transposing instrument.
- **Decision:** no migration is needed. The default naming change and the offset-0 fix draw no library score differently, and Demos pictures don't change.

## D9. Instrument equality

- **Finding:** `SmoInstrument.eq` compares the number and string parameters, but not the booleans. So `consolidateInstruments` would merge two adjacent instruments that differ only in `enharmonicKey` (or `usePercussionNoteheads`).
- **Decision:** `eq` compares `SmoInstrumentBooleanParams` too.

## D10. The schema

- **Decision:** in `../SmoSchema/smoosic-schema.json`, add `SmoInstrument.enharmonicKey`:
  - `{ "description": ..., "type": "boolean", "default": false }`;
  - package version 2.4.0;
  - nothing in the README changes.

  The Smoosic feature score gets an instrument with the flag on, so the strict suite covers it.
- **Merge order:** SmoSchema, then Smoosic (update the lock with `npm install -D smoschema@github:Smoosic/SmoSchema`), then Demos.
