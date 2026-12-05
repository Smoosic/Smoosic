# Research: Ornament accidentals, delayed ornaments, and finger and string numbers

## D1. Delayed is the existing `offset`

- **Decision**: The Ornaments dialog's Delayed checkbox sets `SmoOrnament.offset` to `after` (ticked) or `on`. Nothing new is saved.
- **Rationale**: `offset: after` is already saved, already in the schema, and already drawn with `Ornament.setDelayed(true)`. Settled with the user.
- **Alternatives considered**: A new `delayed` boolean replacing `offset` (needs a migration and a legacy schema entry for no gain).

## D2. Ornament accidentals are strings, empty for none

- **Decision**: `accidentalAbove` and `accidentalBelow` hold one of `#`, `b`, `n`, `##`, `bb`, or `''`. `''` is the default and isn't saved. Values are passed straight to `setUpperAccidental` / `setLowerAccidental`. Any other value read from a file is treated as `''`.
- **Rationale**: These are the codes Smoosic pitches already use and the codes VexFlow accepts. The two fields were already declared on `SmoOrnamentParams` but never saved or drawn.
- **Alternatives considered**: An enumeration saved by name (sharp, flat...): an extra mapping, and the pitch accidentals in the same file are already saved as these codes.

## D3. Options apply only to trills, mordents and turns

- **Decision**: `SmoOrnament.hasOptions()` is true for `tr` and for `isMordent()` / `isTurn()` ornaments. The view operation only changes those; drawing only reads accidentals on those.
- **Rationale**: The decisions on #79. Jazz ornaments and breath marks have no meaning for an upper or lower note.

## D4. Fingering is one object per note, with an entry per pitch

- **Decision**: `SmoNote.fingering?: SmoFingering`, with `entries: SmoFingeringEntry[]`. An entry has `pitchIndex` (0 for the lowest), `finger` (`''`, `0` to `5`, `T`), `fingerPosition`, `stringNumber` (0 for none, 1 to 8) and `stringPosition`. The note has no `fingering` when there are no entries. Entries are kept sorted by pitch index, one per pitch, and an entry with neither a finger nor a string number is dropped.
- **Rationale**: Follows `SmoFretText` (one note-level object with per-pitch entries), which the guitar tab work added, so the dialog, the schema and the tests follow a known pattern.
- **Alternatives considered**: A field on each pitch (pitches are plain objects copied everywhere, and every pitch would grow); two separate arrays for fingers and strings (two objects to keep in step).

## D5. Positions are an enumeration saved by name

- **Decision**: `SmoFingering.positions = { auto: 0, above: 1, below: 2, left: 3, right: 4 }`; entries save `fingerPosition` / `stringPosition` by name, and `auto` isn't saved. Loading reads names or numbers.
- **Rationale**: The project rule from the schema sync work: enumerations saved as names, defaults left out.

## D6. Finger numbers above and below are stacked text; left and right use FretHandFinger

- **Decision**: For `above` / `below` (including `auto`, which resolves to above for voice 1 and below for other voices) a finger number is a `VF.Annotation` with top or bottom vertical justification and the class `fingering`. For `left` / `right` it is a `VF.FretHandFinger` on that pitch's index.
- **Rationale**: In vexflow_smoosic 4.2.17, `FretHandFinger` above or below is drawn at its own note head with no stacking, so it overlaps the stem and the other numbers of a chord. Annotations stack above the stem and below the staff the way piano fingering is printed. Adding the chord's annotations from the lowest pitch up puts the lowest pitch's number nearest the note above the staff; below the staff the order is reversed so the lowest pitch's number is farthest down.
- **Alternatives considered**: SMuFL fingering glyphs as articulations (the VexFlow music fonts in the fork have no fingering glyphs); FretHandFinger everywhere (overlaps, as above).

## D7. String numbers use StringNumber, circled

- **Decision**: `VF.StringNumber` on the pitch's index, with `setPosition` from the entry (`auto` is above) and the circle on (the default).
- **Rationale**: StringNumber stacks above and below through the modifier context, and handles left and right.

## D8. Numbers follow their pitch when pitches change

- **Decision**: `SmoNote.remapFingering(before: Pitch[])` maps each entry to the new index of the same pitch object, dropping entries whose pitch is gone. `sortPitches` (used when a chord pitch is added by key, interval, transpose or the piano) and `toggleAddPitch` call it, and a new `removePitchAt(index)` is used where the view deletes one chord pitch. Entries past the last pitch are not drawn.
- **Rationale**: FR-010. Pitch objects are kept when a pitch is pushed and sorted, so identity is a reliable key.
- **Alternatives considered**: Leave entries on their index like fret text (a pitch added below would move every number to the wrong pitch).

## D9. Splits, copies and rests

- **Decision**: A note is cloned through save and load, so copies keep fingering. When rebar splits a note across a barline, the tied continuation drops its fingering, like its ornaments. A rest keeps its entries but they aren't drawn.
- **Rationale**: FR-011 and the edge cases in the spec; matches how ornaments behave.

## D10. Dialogs

- **Decision**:
  - Ornaments dialog: a new "Trill, mordent and turn" row with two selects (accidental above, accidental below: none, sharp, flat, natural, double sharp, double flat) and a Delayed checkbox. Each change applies at once to the selected notes' trills, mordents and turns (`view.setOrnamentOptions`), inside the dialog's existing undo group, so Cancel undoes it. The controls show the first selected ornament with options, and are disabled when there is none.
  - Fingering dialog (Notes > Fingering): one row per pitch of the first selected non-rest note, lowest pitch first, labelled like the Fret Text dialog, each with a finger select (none, 0 to 5, T), a position select (default, above, below, left, right), a string select (none, 1 to 8) and its position select. OK calls `view.setFingering(entries)`, which sets each selected note by pitch position and skips positions the note doesn't have; Cancel changes nothing.
- **Rationale**: Matches the existing ornament dialog (changes at once, undo on cancel) and the Fret Text dialog (rows per pitch, applied on OK).
