# Data Model: Edit grace notes

## SmoGraceNote (changed)

| Field | Type | Default | Saved | Notes |
|---|---|---|---|---|
| pitches | Pitch[] | one B4 | yes | more than one makes a chord |
| ticks | Ticks | 4096 | when not default | dotted lengths are ordinary tick counts (3072, 1536, ...) |
| slash | boolean | false | when true | |
| flagState | enum | auto | by name, when not default | |
| **beamState** | enum `auto`, `continue`, `end`, `secondary` | `auto` | **by name, when not `auto`** | new; replaces `endBeam` |
| beamBeats | number | 4096 | when not default | unchanged |
| ~~endBeam~~ | boolean | | **no longer saved** | read on load: `true` becomes `beamState: end` |

`SmoGraceNote.beamStates` has the same values as `SmoNote.beamStates`.

## SmoSlur selectors (meaning changed)

`startSelector` and `endSelector` are `SmoSelector`s: `staff`, `measure`, `voice`, `tick`, `pitches`.

- `pitches` with one entry `i`, on a note that has a grace note at index `i`: the slur end is that grace note.
- Anything else (empty, more than one entry, an index past the end, a note with no grace notes): the slur end is the main note.
- On load, `pitches` is cleared on a selector whose note has no grace notes.
- New slurs between regular notes save `pitches: []`.

### Index updates

| Change to the note's grace notes | Slur entry `i` |
|---|---|
| add at index `k`, `k <= i` | `i + 1` |
| add at index `k`, `k > i` | unchanged |
| delete index `i` | cleared (main note) |
| delete index `k < i` | `i - 1` |

## Grace note mode (UI state, not saved)

- On while one or more grace notes of one note are selected.
- Tracker state: `modifierSelections` holding the selected grace notes; a grace pitch index for a grace chord.
- Dialog state: the main note's selector, whether the left and right arrows are enabled.
