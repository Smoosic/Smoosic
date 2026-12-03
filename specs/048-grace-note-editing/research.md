# Research: Edit grace notes

Decisions for the technical unknowns in [plan.md](plan.md). The product decisions are in the [spec](spec.md) clarifications, from the #73 decisions comment.

## What exists today

- `SmoGraceNote` (`src/smo/data/noteModifiers.ts`) has pitches, ticks, slash, clef, noteType, flagState, and `endBeam`/`beamBeats` in its defaults only; nothing reads `endBeam`. Its constructor merges whatever keys are in its defaults.
- Drawing (`VxNote.createGraceNotes`) beams all the grace notes of a note together with `GraceNoteGroup.beamNotes()`, unless one is a quarter or longer, in which case none are beamed.
- The tracker keeps grace note selections as `ModifierTab`s in `modifierSelections`. `_growGraceNoteSelections` (Shift+arrow) indexes the note's grace notes by the position *within the selection*, which is wrong when the selection doesn't start at the first grace note.
- With a grace note selected, `transposeSelections`, `toggleEnharmonic`, `toggleCourtesyAccidentals`, `batchDurationOperation` (double/halve only) and `setPitches` (one grace note) act on it. `setPitch`, `setInterval`, dots, `deleteNote`, the beam keys, left/right arrows and `addSlur` act on the main note.
- `addGraceNote` always appends; `removeGraceNote` always removes index 0.
- Dialogs installed with `InstallDialog` are modal: they trap input in the dialog container and take the keyboard and mouse away from the score until closed.
- Slurs are drawn from `scoreRender.renderModifiers`, which finds the VexFlow note for each end with `system.getVxNote(note)`.
- `getDefaultSlurDirection` copies the selection's selectors, including a `pitches` entry when a pitch in a chord was selected. That's where the three library slurs with `pitches` came from.
- Paste rebuilds a slur's start and end selectors from the destination notes, dropping `pitches`.
- Library scan (65 SMO files in SmoScores and Demos): 36 grace notes, all single grace notes on their note. None has `endBeam: true`, none mixes a quarter grace note with shorter ones, none is a chord.

## D1: Beam state on grace notes

- **Decision**: `SmoGraceNote` gets `beamState` with the same values as `SmoNote.beamStates` (`auto: 0, continue: 1, end: 2, secondary: 3`), saved by name through `serializedEnums`, default `auto` not saved. `endBeam` is removed from the defaults, so it's no longer saved; the constructor turns a legacy `endBeam: true` into `beamState: end`. `beamBeats` stays as it is.
- **Rationale**: Same names and values as notes, so the beam keys and the schema share them. `noteModifiers.ts` can't import `SmoNote` (note.ts imports noteModifiers), so `SmoGraceNote.beamStates` repeats the four values, with a unit check that they match `SmoNote.beamStates`.
- **Alternatives**: Keeping `endBeam` alongside `beamState` (two ways to say one thing; rejected by the decisions).

## D2: Drawing grace note beams

- **Decision**: `createGraceNotes` splits the grace notes into runs. A grace note of a quarter or longer closes the run and isn't beamed. A grace note with `end` closes the run after itself. Each run of two or more is beamed with `GraceNoteGroup.beamNotes(run)`, which can be called once per run. A grace note with `secondary` breaks the secondary beams after it (`Beam.breakSecondaryAt`). `continue` and `auto` keep the run going.
- **Rationale**: VexFlow's `beamNotes` takes a subset, so no VexFlow change is needed. For every grace note in the library this draws exactly what is drawn now (D0 scan), so existing pictures don't change.
- **Alternatives**: Keeping the "no beams if any is a quarter" rule. Rejected: it would leave two eighths unbeamed beside a quarter, and nothing in the library depends on it.

## D3: Grace note mode is a modeless dialog

- **Decision**: `InstallDialog` gets a `modeless` option. A modeless dialog doesn't trap input or take the keyboard and mouse, so the existing key bindings and clicks keep acting on the score. The grace note dialog is the only modeless dialog. A small controller (`SuiGraceNoteMode` in `src/ui/dialogs/gracenote.ts`) owns it: `open`, `close`, `isOpen`, and `sync`, which the event handler calls after each key and click.
  - `sync` opens the dialog when a grace note becomes selected (covers Alt+arrow and click), refreshes the arrow buttons, and closes it when grace notes are no longer selected.
  - Escape closes it in the event handler (a modal dialog's Escape handler isn't installed for a modeless one) and selects the main note.
  - Opened from the Notes menu with no grace note selected, the dialog stays open while the same main note is selected, so **+** can add the first grace note.
- **Rationale**: The decisions say the keys act on the selected grace notes while the dialog is open. A modal dialog would swallow them. Calling `sync` from the event handler keeps the tracker free of UI code (Principle #4).
- **Alternatives**: Forwarding keys from a modal dialog to the key handler (duplicates the key map, which the run rules out). Polling the tracker (wasteful).
- The event handler now awaits the bound key action before calling `sync`, so the dialog sees the result of the key.

## D4: Keys act on the selected grace notes

- **Decision**: Each view operation the keys call gets a grace note branch when `tracker.getSelectedGraceNotes()` is non-empty. The branches change the grace note in the score and the same grace note (by index) in the store score, under one measure undo:
  - `setPitch(letter)`: pitch from the letter, hinted by the grace note's own pitch and the key; no auto-advance.
  - `setInterval(n)`: adds a pitch to each selected grace note (chord), using the same interval code as notes.
  - `batchDurationOperation`: `dotDuration` and `undotDuration` join double and halve, through new `SmoOperation.dotGraceNoteDuration`/`undotGraceNoteDuration`. A grace note's length is out of time, so nothing else changes.
  - `deleteNote`: removes the selected grace notes (or, with one grace chord pitch selected, just that pitch).
  - `unbeamSelections` (x) sets `end` on the selected grace notes, toggling back to `auto`; `beamSelections` (X) sets `continue` on all but the last selected and `end` on the last.
  - `transposeSelections` with one grace chord pitch selected moves only that pitch.
- Left and right arrows (`moveSelectionLeft/Right`) and Shift+arrow (`growSelectionLeft/Right`) move or grow the selection within the note's grace notes when a grace note is selected, and stop at the ends. Shift+Up/Down (`moveSelectionPitchUp/Down`) cycles a grace pitch index on a grace chord.
- `_growGraceNoteSelections` is fixed to grow from the selected grace note's real index.

## D5: Keeping the grace note selection across a redraw

- **Decision**: After a grace note operation, the view re-selects grace notes by `(selector, index)` once the measure has redrawn, with a new `tracker.selectGraceNotes(selector, indices)`. `addGraceNote` selects the new grace note; deleting selects the grace note before the deleted ones, or the main note when none are left.
- **Rationale**: The decisions say new grace notes are selected as entered. The modifier selection holds the grace note object, which survives a redraw only when the measure isn't replaced, so selecting again by index is reliable.

## D6: Adding and deleting at a position

- **Decision**: `addGraceNote` adds after the last selected grace note when grace notes are selected, otherwise at the end (as now). `removeGraceNote` removes the selected grace notes when there are any, otherwise the first (as now). New grace notes copy the selected grace note's pitches and length when there is one, otherwise the main note's pitches and an eighth (as now).

## D7: Slur ends on grace notes

- **Decision**:
  - Reading: a new `SmoSlur.graceIndex(selector, note)` returns the grace note index when `pitches` has exactly one entry and it is a valid index into `note.graceNotes`, otherwise -1 (main note).
  - Drawing: `scoreRender.renderModifiers` swaps in the grace note's `vexGraceNote` for a slur end with a valid grace index.
  - Index updates: `SmoOperation.addGraceNote` and `removeGraceNote` call a new `SmoOperation.updateGraceSlurs(staff, selector, index, delta)`. It shifts indices at or after an added grace note, and on delete clears the entry pointing at the deleted grace note (so the slur moves to the main note) and shifts later ones down.
  - Undo: the view stores a `STAFF_MODIFIER` update for each slur that will change, grouped with the measure undo, before changing it, so one undo restores both.
  - Loading: `SmoSystemStaff.deserialize` clears `pitches` on slur selectors (same staff) whose note has no grace notes. Undo buffers don't go through this, so undo keeps grace indices.
  - Saving: `getDefaultSlurDirection` clears `pitches` on both selectors, so a new slur between regular notes saves `pitches: []`.
  - Adding in grace note mode: `addSlur` with grace notes selected slurs from the lowest selected index to the highest in the same note. With one grace note selected (Lines > Slur, or **Slur to note**), it slurs from that grace note to the main note. **Slur to note** always uses the lowest selected index.
  - Paste: `_populateModifier` and the placement step keep a slur's `pitches` (slurs only), so pasted slurs stay on their grace notes.
- **Rationale**: Ties keep their `pitches` meaning; only `SmoSlur` reads a single entry as a grace index. A slur whose start and end are the same note (grace note to its main note) is allowed by `SmoSelector` ordering and draws with two different VexFlow notes.

## D8: Schema

- **Decision**: In SmoSchema, `SmoGraceNote` gets `beamState` (same enum and description as `SmoNote`), `endBeam` stays as a legacy property with a description saying it's read as `beamState: end` and no longer written, and the `SmoSlur` selector descriptions say a single `pitches` entry is a grace note index. Version 2.2.0.
- The strict feature score (`tests/featureScore.ts`) gets a grace chord, dotted grace notes, a beam break and slurs at both ends on grace notes.

## D9: Demos

- **Decision**: A new scripted `graceNoteDemo` builds its score through the saved form (JSON patched before `SmoScore.deserialize`), as `guitarTabDemo` does, so it compiles against the published Smoosic. Its picture is a `localOnly` visual check. The grace note dialog check splits: the old one `publishedOnly`, a new one `localOnly` that opens the dialog by selecting a grace note and uses the new controls.

## Implementation decisions

Choices made while implementing that the #73 decisions didn't settle:

1. **Lines > Slur with one grace note selected** slurs from it to its note (the same as Slur to note).
2. **Left/right with several grace notes selected** moves from the first (left) or last (right); at the end it selects just that one, instead of doing nothing.
3. **Shift+G with one note selected selects the grace note it adds**, so it starts grace note mode ("new grace notes are selected as they're entered"). With several notes selected, the selection stays on the notes.
4. **A new grace note copies the selected grace note's pitches and length**; without a selected grace note it copies the note's pitches and is an eighth, as before.
5. **Delete with one pitch of a grace chord selected** (Shift+Up/Down) removes just that pitch, as for notes.
6. **After deleting**, the grace note before the deleted ones is selected (or the first one left); with none left, the note is selected and grace note mode ends.
7. **`x` toggles the beam break** after the selected grace notes (`end` and back to `auto`); **`X` beams them together** (`continue`, the last `end`).
8. **One dot**: dotting a dotted grace note does nothing; undotting an undotted one does nothing.
9. **Several slurs on one note**: slurs that start and end on the same notes but different grace notes are different slurs. `SmoSystemStaff.removeStaffModifier` compares the grace indices of slurs, and `getModifier` (used by undo) finds a modifier by id first.
10. **Paste copies every slur that ends on a pasted note.** It used to copy only the first, which lost the second slur of a grace note pair.
11. **Drawing slurs on grace notes**: from note head to note head, on the side away from the grace note's stem (orientation still applies), with a small fixed curve; the slur's offsets and control points adjust it relative to their defaults.
12. **A click on a grace note of the selected note** goes to grace note mode; the note entry caret, which covers the selected note and its grace notes, used to take it.
13. **Another dialog opened while grace note mode is on** (from a menu) replaces the grace note dialog and ends the mode, leaving the selection as it is.
14. **Notes > Grace Notes on one note with no grace note selected** selects its first grace note, or adds one if it has none, and then opens the dialog in grace note mode (asked for in review). With several notes selected it opens without a grace note selected; **+** then adds a grace note to each note and the mode ends, since no single grace note is selected.
15. **Clearing stale slur `pitches` on load** looks only at selectors on the staff being loaded (a slur's ends are on its own staff).
16. **Beam runs**: a grace note of a quarter or longer ends the run before it, instead of turning off beams for the whole group. No library score has such a group, so nothing drawn before changes.
17. **Making a slur** uses the slur's own selectors (with empty `pitches`) to find the notes it covers; with a chord pitch selected that the first note doesn't have, it used to fail.
