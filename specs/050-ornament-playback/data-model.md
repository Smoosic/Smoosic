# Data model: Playing grace notes and ornaments

Nothing here is saved. These structures exist only while a score plays or is exported to MIDI.

## PlayedNote (src/smo/data/note.ts)

| Field | Type | Meaning |
|---|---|---|
| pitches | Pitch[] | Pitches that sound together, as written (transposition is applied later). |
| duration | number | Length in SMO ticks (4096 to a quarter note). The next played note starts when this one ends. |
| durationPct | number | The fraction of `duration` that sounds. |
| holdPitches | Pitch[] (optional, **new**) | Pitches that start with this played note and hold until the note's last played note ends. They do not move the start of the next played note. |

**Rules**
- A note's played-note durations add up to its sounding length (the whole tie, for a tied note).
- At most one played note in a note has `holdPitches`.
- `holdPitches` never includes a pitch in that played note's `pitches`.

## Inputs read (unchanged)

- **SmoGraceNote**: `pitches`, `tickCount()`, `slash`.
- **SmoOrnament**: `ornament`, `accidentalAbove`, `accidentalBelow` and `offset` (`on` / `after`).
- **SmoNote**: `tickCount`, `pitches`, `getGraceNotes()`, `ornaments`, `getArticulations()`, `isRest()`.
