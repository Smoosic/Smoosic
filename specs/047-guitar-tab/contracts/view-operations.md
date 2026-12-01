# Contract: new view operations (`SuiScoreViewOperations`)

Each changes the score and the store score, takes an undo snapshot, and redraws the measures it touched.

| Operation | Effect |
|---|---|
| `addTabTies(kind: SmoTabTieKind)` | One `SmoTabTie` per adjacent pair of selected notes, per staff and voice; replaces a tab tie already on that pair. |
| `addVibrato()` | One `SmoVibrato` from the first to the last selected note of each staff. |
| `setFretText(texts: SmoFretTextEntry[])` | Sets (or, for an empty list, removes) `fretText` on each selected note. |
| `setBend(phrase: SmoBendStep[])` | Sets (or, for an empty list, removes) `bend` on each selected note. |
| `setMusicStaveHidden(storeStaff: number, hide: boolean)` | Sets `hideMusicStave` on all tab staves of a staff (View Staves dialog), with a score undo. |

Editing and removing tab ties and vibrato use the existing generic operations (`addOrUpdateStaffModifier`, `removeStaffModifier`); `hideMusicStave` uses `updateTabStave`.

Shared check, with no UI dependency: `SmoSelection.hasTabStave(selections: SmoSelection[]): boolean`.
