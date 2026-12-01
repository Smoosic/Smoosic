# Contract: menus and dialogs

| Where | Entry | Shown when | Opens / does |
|---|---|---|---|
| Lines menu | Tab tie → Hammer-on, Pull-off, Slide up, Slide down, Tap | `SmoSelection.hasTabStave(selections)` | Adds one tab tie per adjacent pair of selected notes (one undo step). |
| Lines menu | Vibrato | always | Adds a vibrato from the first to the last selected note. |
| Notes menu | Fret text | `SmoSelection.hasTabStave(selections)` | Fret text dialog: one text box per pitch position of the first selected note; applies to all selected notes. |
| Notes menu | Bend | `SmoSelection.hasTabStave(selections)` | Bend dialog: a list of steps (Up/Down and text), with add and remove step buttons; applies to all selected notes. |
| Parts menu → Guitar Tablature | Hide music stave (checkbox) | as today | Sets `hideMusicStave` on the tab stave. |
| View button, or Parts → Show/Hide Staves (View Staves) | Music stave above the tab (one per staff with tablature) | the staff has a tab stave | On OK, sets `hideMusicStave` on all of the staff's tab staves (`setMusicStaveHidden`). Added after review. |
| Click a tab tie | Tab tie dialog | | Kind (select) and text. Remove deletes it; Cancel restores it. |
| Click a vibrato | Vibrato dialog | | Harsh (checkbox). Remove deletes it; Cancel restores it. |

Dialog ids, for the Demos dialog checks: `tabTieDialog`, `vibratoDialog`, `fretTextDialog`, `bendDialog`.
