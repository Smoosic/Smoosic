# Contract: dialogs and view operations

## Ornaments dialog (Notes > Ornaments)

New controls under the existing buttons, ids `<dialog id>-` +:

- `accidental-above`: select, values `''` (none), `#`, `b`, `n`, `##`, `bb`
- `accidental-below`: same
- `delayed`: checkbox

They show the first selected trill, mordent or turn, appear only when the selection has one, and each change calls `view.setOrnamentOptions({ accidentalAbove?, accidentalBelow?, offset? })` at once. Cancel undoes everything done in the dialog (existing undo group).

## Fingering dialog (Notes > Fingering)

Rows, one per pitch of the first selected non-rest note, ids `<dialog id>-` +:

- `label-<i>`: the pitch, e.g. `C#4`
- `finger-<i>`: select `''`, `0`–`5`, `T`
- `finger-position-<i>`: select Default, Above, Below, Left, Right (values are the `SmoFingering.positions` numbers)
- `string-<i>`: select None (`0`), `1`–`8`
- `string-position-<i>`: as finger position

With no such note, a `no-pitches` message and no rows. OK calls `view.setFingering(entries)`; Cancel does nothing.

## View operations (`SuiScoreViewOperations`)

- `setOrnamentOptions(options)`: for each selected note, and its store copy, sets the given fields on each ornament with `hasOptions()`. One undo step; redraws the measures.
- `setFingering(entries)`: for each selected note, and its store copy, replaces its fingering with the entries whose `pitchIndex` the note has. One undo step; redraws the measures.
