# Contract: saved format

## Ornament with options

```json
{ "ctor": "SmoOrnament", "ornament": "tr", "accidentalAbove": "#" }
{ "ctor": "SmoOrnament", "ornament": "turn", "offset": "after", "accidentalAbove": "b", "accidentalBelow": "#" }
```

- `accidentalAbove` / `accidentalBelow` are left out when empty.
- `offset: "after"` is a delayed ornament (unchanged meaning).

## Note with fingering

```json
{
  "ctor": "SmoNote",
  "pitches": [ ... three pitches ... ],
  "fingering": {
    "ctor": "SmoFingering",
    "entries": [
      { "pitchIndex": 0, "finger": "1" },
      { "pitchIndex": 1, "finger": "3", "stringNumber": 2, "stringPosition": "below" },
      { "pitchIndex": 2, "finger": "5", "fingerPosition": "left" }
    ]
  }
}
```

- `fingering` is left out when there are no entries.
- In an entry, `finger: ""`, `stringNumber: 0` and the `auto` positions are left out.

## Schema (SmoSchema 2.3.0)

- `SmoOrnament.accidentalAbove`, `accidentalBelow`: enum `["", "#", "b", "n", "##", "bb"]`, default `""`.
- New `$defs/SmoFingering` and `$defs/FingeringPosition` (enum `auto`, `above`, `below`, `left`, `right`).
- `SmoNote.fingering`: `$ref` SmoFingering.
- Strict mode: no other properties on an entry; `pitchIndex` required; `finger` enum `["", "0", "1", "2", "3", "4", "5", "T"]`; `stringNumber` integer 0 to 8.
