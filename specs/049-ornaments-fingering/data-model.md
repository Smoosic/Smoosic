# Data model

## SmoOrnament (changed)

| Field | Type | Default (not saved) | Notes |
|---|---|---|---|
| ornament | string | `mordent` | unchanged |
| position | `above` / `below` / `auto` | `auto` | unchanged |
| offset | `on` / `after` | `on` | `after` is Delayed (D1) |
| accidentalAbove | `''` / `#` / `b` / `n` / `##` / `bb` | `''` | new; only used on trills, mordents and turns |
| accidentalBelow | same | `''` | new; same |

`hasOptions()`: true for `tr`, mordents and turns.

## SmoFingering (new, `SmoNote.fingering`)

| Field | Type | Notes |
|---|---|---|
| ctor | `'SmoFingering'` | |
| entries | SmoFingeringEntry[] | sorted by pitchIndex, one per pitch; empty means the note has no `fingering` |

### SmoFingeringEntry

| Field | Type | Default (not saved) | Notes |
|---|---|---|---|
| pitchIndex | integer ≥ 0 | (required) | 0 is the lowest pitch |
| finger | `''`, `0`–`5`, `T` | `''` | |
| fingerPosition | `auto` / `above` / `below` / `left` / `right` | `auto` | saved by name |
| stringNumber | integer 0–8 | 0 | 0 means none |
| stringPosition | same as fingerPosition | `auto` | saved by name |

An entry with no finger and no string number is dropped.

## State changes

- Adding, removing or reordering chord pitches remaps entries to the same pitch (D8).
- Rebar's tied continuation of a split note has no fingering (D9).
