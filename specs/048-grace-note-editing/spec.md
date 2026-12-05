# Feature Specification: Edit grace notes

**Feature Branch**: `grace-notes` (in Smoosic, SmoSchema and Demos)

**Created**: 2026-12-03

**Status**: Draft

**Input**: Issue #73 and its sub-issues #74 (grace note mode and the grace note dialog), #75 (editing keys on grace notes), #76 (beam breaks between grace notes) and #77 (slurs to and from grace notes). User description: "Right now you can enter grace notes but you can't change the length, add chords, slurs, dots, etc because those keys apply to the notes even though the grace note is selected. We should support a type of grace note entry similar to what we have for lyrics."

## Clarifications

### Session 2026-12-03

Questions Spec Kit would raise are answered from the decisions comment on #73, which is settled.

- Q: How does someone enter grace note mode? → A: Grace note mode is on whenever a grace note is selected. Selecting one, by clicking it or with Alt+arrow, opens the grace note dialog, as the Notes menu entry does.
- Q: What controls does the dialog have? → A: Like the lyric editor: left and right arrow buttons, **+** (adds a grace note after the selected one and selects it), **x** (deletes the selected grace notes), a **Close** button, and the existing Slash setting.
- Q: What happens at the first and last grace note? → A: Moving further left or right is disabled. The arrows don't move on to the main note or wrap around.
- Q: How does the mode end? → A: Close, Escape, or selecting a regular note.
- Q: Which keys act on the selected grace notes? → A: Pitch letters, interval numbers (chords), the keys that select a pitch within a chord, transpose, left and right arrows, Shift+arrow, the length keys `,` `.` `<` `>`, the beam keys, and delete.
- Q: Does changing a grace note's length change other notes? → A: No. Grace notes are out of time, so only that grace note changes.
- Q: How are beams broken between grace notes? → A: Grace notes get the same beam state as notes (auto, continue, end, secondary), replacing the old end-beam flag. A score saved with the old flag set loads as "end", and the old flag is no longer saved. A grace note of a quarter or longer is never beamed.
- Q: How does a slur point at a grace note? → A: A single pitch entry in the slur's start or end selector is the index into that note's grace notes. Adding or deleting grace notes updates the index; a slur on a deleted grace note moves to the main note. An index past the end, or an entry on a note with no grace notes, means the main note.
- Q: What about slurs saved before this feature that already have a pitch entry? → A: On a note without grace notes the entry can't mean a grace note, so it's cleared on load. New slurs between regular notes save no pitch entry.
- Q: How are slurs added in grace note mode? → A: Lines > Slur with several grace notes selected slurs from the first to the last. The dialog's **Slur to note** button slurs from the first selected grace note to the main note.
- Q: What is out of scope? → A: Ties on grace notes, MusicXML import and export of grace note slurs and beam breaks, and playback changes.
- Q: What about the schema? → A: Anything new or changed in what is saved is described in the SMO schema in SmoSchema, with enumerations saved as names and defaults not saved, and the strict schema tests cover it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Grace note mode and the grace note dialog (Priority: P1)

A composer clicks a grace note. The grace note dialog opens, with arrows to step between the grace notes of that note, **+** to add another after the selected one, **x** to delete the selected ones, and **Close**. They add two grace notes, which are selected as they're added, step back to the first with the left arrow, and close the dialog.

**Why this priority**: Every other story depends on a grace note being selected and staying selected while the user works on it.

**Independent Test**: Select a grace note, use the arrows, +, x and Close, and check which grace notes exist and which is selected after each.

**Acceptance Scenarios**:

1. **Given** a note with grace notes, **When** the user clicks a grace note, **Then** the grace note dialog opens with that grace note selected.
2. **Given** the first grace note is selected, **When** the dialog is shown, **Then** the left arrow is disabled; at the last grace note the right arrow is disabled.
3. **Given** a grace note is selected, **When** the user presses **+**, **Then** a new grace note is added right after it and becomes the selection.
4. **Given** two grace notes are selected, **When** the user presses **x**, **Then** both are removed and the rest remain.
5. **Given** the dialog is open, **When** the user presses Close or Escape, or selects a regular note, **Then** grace note mode ends.
6. **Given** any of these changes, **When** the user undoes, **Then** the grace notes are as they were.

---

### User Story 2 - Editing keys act on grace notes (Priority: P1)

With a grace note selected, the composer types a pitch letter, adds a third with an interval number to make a chord, dots it with `>` and halves the next one with `,`. Every key acts on the grace note, not the main note, and no other note's length changes.

**Why this priority**: This is the core complaint in #73: the keys act on the main note.

**Independent Test**: Select a grace note, apply each key, and check the grace note changed and the main note and its neighbours did not.

**Acceptance Scenarios**:

1. **Given** a grace note is selected, **When** the user types a pitch letter, **Then** the grace note's pitch changes and the main note's doesn't.
2. **Given** a grace note is selected, **When** the user types an interval number, **Then** the grace note becomes a chord.
3. **Given** a grace chord, **When** the user uses the pitch selection keys and transposes, **Then** only the selected pitch of the grace note moves.
4. **Given** a grace note is selected, **When** the user dots, undots, halves or doubles it, **Then** only that grace note's length changes; no other note, before or after, changes.
5. **Given** a grace note is selected, **When** the user presses the left or right arrow, **Then** the selection moves to the neighbouring grace note, stopping at the first and last; Shift+arrow grows the selection.
6. **Given** grace notes are selected, **When** the user presses delete, **Then** those grace notes are removed and the main note stays.

---

### User Story 3 - Beam breaks between grace notes (Priority: P2)

A composer has four sixteenth grace notes beamed together and wants them in two pairs. They select the second grace note and use the beam key to end the beam there. The grace notes draw as two beamed pairs.

**Why this priority**: Less common than pitch and length edits, but it changes what's saved, so the schema must describe it.

**Independent Test**: Set "end" on a grace note, save, load, and check the beam break is kept and drawn; load an old score with the old end-beam flag and check it reads as "end".

**Acceptance Scenarios**:

1. **Given** four beamed grace notes, **When** the user ends the beam on the second, **Then** they draw as two beamed pairs, and the saved file records "end" on the second grace note by name.
2. **Given** a score saved with the old end-beam flag, **When** it is opened, **Then** the grace note's beam state is "end", and saving it no longer writes the old flag.
3. **Given** a grace note with the default beam state, **When** the score is saved, **Then** no beam state is written for it.
4. **Given** a quarter-note grace note, **When** it is drawn, **Then** it is not beamed whatever its beam state.

---

### User Story 4 - Slurs to and from grace notes (Priority: P2)

A composer selects three grace notes and adds a slur from Lines > Slur; it runs from the first to the last grace note. Then they press **Slur to note** to slur the first grace note to its main note. Later they delete a grace note, and the slurs stay attached to the right notes.

**Why this priority**: Grace notes are almost always slurred to their note; today that slur can't start on the grace note.

**Independent Test**: Add both kinds of slur, save, load, add and delete grace notes, and check where each slur starts and ends.

**Acceptance Scenarios**:

1. **Given** three grace notes are selected, **When** the user adds a slur from Lines > Slur, **Then** it starts at the first and ends at the last of them.
2. **Given** a grace note is selected, **When** the user presses **Slur to note**, **Then** a slur runs from the first selected grace note to the main note.
3. **Given** a slur starting on the second grace note, **When** a grace note is added before it, **Then** the slur still starts on the same grace note (now the third).
4. **Given** a slur starting on a grace note, **When** that grace note is deleted, **Then** the slur starts on the main note.
5. **Given** a slur whose grace note index is past the end of the group, **When** it is drawn, **Then** it is drawn from the main note and nothing fails.
6. **Given** an old score whose slur has a pitch entry on a note with no grace notes, **When** it is opened, **Then** the entry is cleared and the slur draws as before.
7. **Given** a slur between two regular notes, **When** it is added and saved, **Then** its selectors save no pitch entry.
8. **Given** slurs on grace notes, **When** the measures are copied and pasted, or the change is undone, **Then** the slurs come back on the same grace notes.

### Edge Cases

- A note with one grace note: both arrows are disabled.
- Deleting every grace note of a note ends grace note mode and selects the main note.
- **+** with several grace notes selected adds after the last selected one.
- A grace note on a rest's position or in a tuplet behaves the same as on any other note.
- The key that ends a beam on a grace note of a quarter or longer is saved, but has no effect on the drawing.
- A slur from a grace note to its own main note is short; it must still draw without errors.
- Undo after a slur index was updated restores both the grace notes and the old index.
- A score with grace notes and no beam or slur changes saves exactly as before (apart from the old end-beam flag being replaced by the beam state "end" where it was set).

## Requirements *(mandatory)*

### Functional Requirements

**Grace note mode (#74)**

- **FR-001**: Selecting a grace note, by clicking it or with Alt+arrow, MUST open the grace note dialog with that grace note selected.
- **FR-002**: The dialog MUST have left and right arrow buttons, **+**, **x**, **Close** and the existing Slash setting.
- **FR-003**: The left arrow MUST be disabled at the first grace note and the right arrow at the last; the arrows MUST NOT move onto the main note or wrap around.
- **FR-004**: **+** MUST add a grace note right after the selected one (after the last when several are selected) and select it.
- **FR-005**: **x** MUST delete the selected grace notes.
- **FR-006**: Close, Escape, or selecting a regular note MUST end grace note mode.

**Editing keys (#75)**

- **FR-007**: While grace notes are selected, pitch letters, interval numbers, chord pitch selection, transpose, the length keys, left and right arrows, Shift+arrow and delete MUST act on the selected grace notes and not on the main note.
- **FR-008**: A length change on a grace note MUST change only that grace note.
- **FR-009**: The keys MUST stay in the existing key bindings; there is no separate key map for grace note mode.

**Beams (#76)**

- **FR-010**: Grace notes MUST have a beam state with the same values as notes: auto, continue, end, secondary.
- **FR-011**: The beam keys MUST set the beam state on the selected grace notes.
- **FR-012**: Drawing MUST beam each run of grace notes up to a grace note whose state is "end"; a grace note of a quarter or longer MUST NOT be beamed.
- **FR-013**: A score saved with the old end-beam flag set MUST load as beam state "end"; the old flag MUST NOT be saved again.
- **FR-014**: The beam state MUST be saved by name and only when it isn't "auto".

**Slurs (#77)**

- **FR-015**: A slur selector whose pitch list holds one entry MUST be read as pointing at that grace note of the selected note.
- **FR-016**: Adding or deleting grace notes MUST update the index of any slur pointing into that note's grace notes; a slur pointing at a deleted grace note MUST move to the main note.
- **FR-017**: An index past the end of the grace notes, or an entry on a note with no grace notes, MUST be treated as the main note without errors.
- **FR-018**: On load, a slur selector with a pitch entry on a note that has no grace notes MUST have the entry cleared.
- **FR-019**: New slurs between regular notes MUST save an empty pitch list.
- **FR-020**: Lines > Slur with several grace notes selected MUST slur from the first to the last of them.
- **FR-021**: The dialog's **Slur to note** button MUST slur from the first selected grace note to the main note.

**Across the feature**

- **FR-022**: Every change MUST apply to both the displayed score and the stored score, and MUST be undoable as one step.
- **FR-023**: Copy and paste MUST keep grace note beam states and slurs on grace notes.
- **FR-024**: Everything new or changed in what is saved MUST be described in the SMO schema in SmoSchema and covered by the strict schema tests.
- **FR-025**: Scores saved before this feature MUST load and draw as before; existing Demos pictures MUST NOT change.
- **FR-026**: Ties on grace notes, MusicXML import and export of grace note slurs and beam breaks, and playback are out of scope.

### Key Entities

- **Grace note**: a note drawn before a main note, out of time. Has pitches (a chord when more than one), a length, an optional slash, and now a beam state.
- **Beam state**: auto, continue, end or secondary; shared with regular notes.
- **Slur selector**: the position a slur starts or ends at: staff, measure, voice, note, and a pitch list. With this feature a single pitch entry is a grace note index.
- **Grace note mode**: the editing state while grace notes are selected, shown by the grace note dialog.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each of the editing keys listed in FR-007 changes the selected grace note and leaves the main note and all other notes unchanged, in 100% of the unit checks.
- **SC-002**: A grace note with a chord, a dot, a beam break and slurs at both ends survives save and load unchanged and passes the strict schema check.
- **SC-003**: All existing Demos picture comparisons pass unchanged, and all library scores load and pass the schema check.
- **SC-004**: Slurs stay on the intended grace note or main note after every add, delete, undo, copy and paste in the unit checks.
- **SC-005**: A user can enter four grace notes, make a chord of one, dot another, break the beam and slur them to the note without leaving the keyboard except for the dialog buttons.

## Assumptions

- The arrow, add, delete and Close pattern follows the lyric editor so the two dialogs behave alike.
- The Slur to note button uses the first selected grace note because the usual slur runs from the first grace note to the note.
- Deleting every grace note of a note selects the main note, since there is no grace note left to select.
- The demo for the new pictures is scripted and built so it still compiles against the published Smoosic.
- The three library slurs with leftover pitch entries (BachInvention twice, Danzon-sauce once) are on notes without grace notes, so clearing the entries changes nothing drawn.
