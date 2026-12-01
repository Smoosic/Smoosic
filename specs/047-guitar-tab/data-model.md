# Data model: Finish the guitar tab feature

Saved forms follow the #59 rules: enumerations by name, coordinates as integers, defaults left out. Each new object is described in the SMO schema (`SmoSchema/smoosic-schema.json`).

## SmoTabStave (changed)

| Property | Type | Default | Notes |
|---|---|---|---|
| `hideMusicStave` | boolean | `false` | Hides the music stave for the measures this tab stave covers: faint on screen, not drawn when printing. |

All other properties are unchanged.

## SmoFretText (new note modifier, `note.fretText`)

| Property | Type | Default | Notes |
|---|---|---|---|
| `ctor` | `"SmoFretText"` | | |
| `texts` | array of `{ pitchIndex: integer ≥ 0, text: string }` | `[]` | Text drawn instead of the fret number for that pitch position. |

- A note with no fret text has no `fretText`. Setting an empty list removes it.
- An entry for a pitch position the note doesn't have is kept but not drawn.
- Entries with empty text are dropped.

## SmoBend (new note modifier, `note.bend`)

| Property | Type | Default | Notes |
|---|---|---|---|
| `ctor` | `"SmoBend"` | | |
| `phrase` | array of `{ type: "UP" \| "DOWN", text: string }` | `[]` | Steps in order. `type` is a number in memory (`SmoBend.bendTypes`). |

- Old or wrong values: a numeric `type`, or a number saved as text, is read as that number. An unknown name is read as `UP`.
- Drawn on the tab note only.

## SmoVibrato (new staff modifier, in `staff.modifiers`)

| Property | Type | Default | Notes |
|---|---|---|---|
| `ctor` | `"SmoVibrato"` | | |
| `attrs` | SmoAttrs | | as other staff modifiers |
| `startSelector`, `endSelector` | SmoSelector | | first and last note |
| `harsh` | boolean | `false` | harsh (sharp-cornered) wave |

## SmoTabTie (unchanged saved form)

| Dialog kind | Saved |
|---|---|
| Hammer-on | `hammerType: "Hammeron"` |
| Pull-off | `hammerType: "Pulloff"` |
| Slide up | `slideType: "SlideUp"` |
| Slide down | `slideType: "SlideDown"` |
| Tap | `isTap: true`, `hammerType: "Pulloff"` |

`text` replaces the default label ("H", "P"); slides always show "sl.".

## SmoNote (changed)

- New optional `fretText: SmoFretText` and `bend: SmoBend`, saved after `tabNote`.
- `clone`, paste and the undo buffers keep them through `serialize`/`deserialize`.
