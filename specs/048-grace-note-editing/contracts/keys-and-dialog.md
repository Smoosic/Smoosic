# Contract: keys and the grace note dialog

## Grace note dialog (modeless)

Title "Grace Notes". Element ids are `<domId>-<name>`.

| Control | id | Action | Enabled |
|---|---|---|---|
| Left arrow | `previous-grace` | select the grace note before | a grace note is selected and it isn't the first |
| Right arrow | `next-grace` | select the grace note after | a grace note is selected and it isn't the last |
| + | `add-grace` | add a grace note after the selected one (or at the end), select it | always |
| x | `remove-grace` | delete the selected grace notes (or the first, when none is selected) | the note has grace notes |
| Slur to note | `slur-to-note` | slur from the first selected grace note to the main note | a grace note is selected |
| Slash | `slash-grace` | toggle the slash on the selected grace notes | a grace note is selected |
| Close | dialog button | end grace note mode, select the main note | always |

Opened by: selecting a grace note (click, Alt+arrow), or Notes > Grace Notes.
Closed by: Close, Escape, or selecting something other than a grace note.

## Keys while grace notes are selected

| Key | Existing action | With grace notes selected |
|---|---|---|
| a–g | setPitch | sets the pitch of the selected grace notes |
| Shift+2..8 (`@`..`*`) | interval | adds a pitch to the selected grace notes (chord) |
| = / - / + / _ | transpose | moves the selected grace notes (only the selected pitch of a grace chord) |
| Shift+Up / Shift+Down | moveSelectionPitchUp/Down | selects the next pitch of a grace chord |
| ← / → | moveSelectionLeft/Right | selects the grace note before/after; stops at the ends |
| Shift+← / Shift+→ | growSelectionLeft/Right | grows the selection over the note's grace notes |
| `.` `,` | doubleDuration / halveDuration | doubles / halves the selected grace notes only |
| `>` `<` | dotDuration / undotDuration | dots / undots the selected grace notes only |
| x | unbeamSelections | toggles `end` on the selected grace notes |
| X | beamSelections | beams the selected grace notes together (`continue`, last `end`) |
| Delete | deleteNote | deletes the selected grace notes (or one selected chord pitch) |
| Escape | — | ends grace note mode |

Lines > Slur with grace notes selected: first to last selected grace note; with one selected, that grace note to the main note.

## View operations (SuiScoreViewOperations)

Existing methods gain grace note branches; new methods:

- `selectGraceNotes(selector, indices)` on the tracker: select grace notes of a note by index.
- `slurGraceNoteToNote(): Promise<void>`: the **Slur to note** button.
- `moveGraceNoteSelection(offset: number): Promise<void>`: the dialog arrows (same as the arrow keys).

Every change goes to the score and the store score and is one undo step.
