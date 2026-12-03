# Contract: SMO file format changes

## SmoGraceNote

```json
{ "ctor": "SmoGraceNote", "pitches": [{ "letter": "g", "octave": 4, "accidental": "n" }],
  "ticks": { "numerator": 1024, "denominator": 1, "remainder": 0 }, "beamState": "end" }
```

- `beamState`: `"auto" | "continue" | "end" | "secondary"`, written only when not `auto`.
- `endBeam`: no longer written. When read as `true`, the grace note's `beamState` is `end`.

## SmoSlur selectors

```json
{ "ctor": "SmoSlur",
  "startSelector": { "staff": 0, "measure": 1, "voice": 0, "tick": 0, "pitches": [0] },
  "endSelector": { "staff": 0, "measure": 1, "voice": 0, "tick": 0, "pitches": [] } }
```

This slur runs from the first grace note of the note at measure 1, tick 0 to the note itself.

- A single `pitches` entry is an index into that note's grace notes.
- An index past the end, or any entry on a note without grace notes, means the main note.
- On load, entries on notes without grace notes are cleared.

Both are described in `smoosic-schema.json` in SmoSchema; the strict suites validate them.
