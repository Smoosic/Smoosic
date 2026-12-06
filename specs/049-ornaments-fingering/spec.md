# Feature Specification: Ornament accidentals, delayed ornaments, and finger and string numbers

**Feature Branch**: `ornaments-fingering` (in Smoosic, SmoSchema and Demos)

**Created**: 2026-12-04

**Status**: Draft

**Input**: Issue #79 (ornament accidentals and delayed ornaments, split from #1) and issue #15 (finger and string numbers on notes). User description: "Add the ornament changes and finger/string numbers first, that will also change the schema. When those are done, we can work on playback and midi import."

## Clarifications

### Session 2026-12-04

Questions Spec Kit would raise are answered from the body of #79 and the decisions comment on #15, which the user settled.

- Q: How is a delayed ornament saved? → A: With the ornament's existing on/after setting. "After" already draws as delayed; the ornament dialog gets a Delayed checkbox that sets it. Nothing new is saved for it and old scores are unchanged.
- Q: Which ornaments take accidentals and Delayed? → A: Trills, mordents and turns. Other ornaments ignore them.
- Q: Do finger and string numbers belong to the note or to one pitch? → A: To one pitch, so each pitch of a chord can have its own.
- Q: How are they edited? → A: A new Notes > Fingering dialog. Like the Fret Text dialog, it shows one row for each pitch of the first selected note, with a finger number (none, 0 to 5, thumb), a string number (none, 1 to 8) and a position for each. OK applies the rows to all the selected notes, by pitch position.
- Q: Where are they drawn by default? → A: Finger numbers above the note, or below for a lower voice (piano style). String numbers above, circled. The dialog can set above, below, left or right.
- Q: What happens to finger and string numbers when a chord pitch is added or removed? → A: Each stays on its pitch. A removed pitch's numbers go with it.
- Q: What is out of scope? → A: MusicXML import and export of these markings, and playback (#1 and #4 come next).
- Q: What about the schema? → A: Everything new that is saved is described in the SMO schema in SmoSchema, with enumerations saved as names and defaults not saved, and the strict schema tests cover it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Accidentals on trills, mordents and turns (Priority: P1)

A composer adds a trill to a note and wants it to trill to a sharp above. In the Ornaments dialog they choose a sharp for the accidental above. The trill is drawn with a small sharp above it. On a turn they add a flat below as well.

**Why this priority**: Without the accidental the ornament is ambiguous whenever the upper or lower note is not in the key, which is common in real music.

**Independent Test**: Put a trill, a mordent and a turn on notes, set accidentals above and below in the dialog, and check they are drawn, saved, loaded again and undone.

**Acceptance Scenarios**:

1. **Given** a note with a trill, **When** the user sets the accidental above to sharp in the Ornaments dialog, **Then** the trill is drawn with a sharp above it.
2. **Given** a note with a turn, **When** the user sets an accidental above and an accidental below, **Then** both are drawn.
3. **Given** several selected notes with mordents, **When** the user sets an accidental, **Then** every selected mordent gets it.
4. **Given** a note with only a breath mark or a jazz ornament, **When** the user sets an accidental, **Then** nothing changes on that note.
5. **Given** an accidental was set, **When** the user chooses none again, or undoes, **Then** the ornament is drawn without it.
6. **Given** a score with ornament accidentals, **When** it is saved and loaded again, **Then** the accidentals are still there.

---

### User Story 2 - Delayed ornaments (Priority: P2)

A composer wants a turn drawn after the note rather than over it. In the Ornaments dialog they tick Delayed. The turn moves to the right of the note.

**Why this priority**: Smoosic already draws and saves delayed ornaments, but nobody can set one, so the value is cheap to deliver.

**Independent Test**: Tick and untick Delayed on a turn, a mordent and a trill, and check the ornament moves after the note and back, is saved, and undoes.

**Acceptance Scenarios**:

1. **Given** a note with a turn, **When** the user ticks Delayed, **Then** the turn is drawn after the note.
2. **Given** a delayed turn, **When** the dialog opens, **Then** Delayed is ticked; unticking it puts the turn back over the note.
3. **Given** a score saved before this feature with a delayed ornament, **When** it is loaded, **Then** it is drawn as before and the dialog shows Delayed ticked.

---

### User Story 3 - Finger numbers (Priority: P1)

A pianist selects a three-note chord and opens Notes > Fingering. The dialog has a row for each pitch, lowest first. They choose 1, 3 and 5. The numbers are drawn above the chord, stacked in pitch order. On a lower voice they're drawn below. For one note they move the number to the left of the note head.

**Why this priority**: Finger numbers are the main request in #15 and the most common marking of this kind.

**Independent Test**: Set finger numbers on single notes and on each pitch of a chord, change positions, and check drawing, saving, loading and undo.

**Acceptance Scenarios**:

1. **Given** a single note, **When** the user sets finger 2 in the Fingering dialog, **Then** a 2 is drawn above the note.
2. **Given** a three-note chord, **When** the user sets 1, 3 and 5 on its rows, **Then** each pitch gets its own number.
3. **Given** a note in a lower voice, **When** a finger number with the default position is set, **Then** it is drawn below the note.
4. **Given** a finger number, **When** the user sets its position to left, **Then** it is drawn to the left of the note head.
5. **Given** several selected notes, **When** the user presses OK, **Then** each selected note gets the rows' numbers by pitch position; pitch positions a note doesn't have are skipped.
6. **Given** a fingered note, **When** the user sets the finger back to none, or undoes, **Then** the number is gone.
7. **Given** the thumb choice, **When** it is set, **Then** the thumb sign used for fingering is drawn.

---

### User Story 4 - String numbers (Priority: P2)

A guitarist marks a note to be played on the third string. In the Fingering dialog they choose string 3. A circled 3 is drawn above the note. They can draw it below instead.

**Why this priority**: String numbers share the dialog and storage with finger numbers, so they come with little extra cost, but fewer users need them.

**Independent Test**: Set string numbers on notes and chord pitches, change positions, and check drawing, saving, loading and undo.

**Acceptance Scenarios**:

1. **Given** a note, **When** the user sets string 3, **Then** a circled 3 is drawn above the note.
2. **Given** a note with a finger number and a string number, **When** both are set on the same pitch, **Then** both are drawn and neither hides the other.
3. **Given** a string number, **When** the user sets its position to below, **Then** it is drawn below the note.

---

### Edge Cases

- A chord pitch is added below a fingered pitch: each existing number stays on its pitch, though the pitch's position in the chord changes.
- A fingered chord pitch is removed: its numbers are removed; the other pitches keep theirs.
- A note is changed to a rest: the numbers are kept but not drawn on the rest.
- A saved entry points past the note's last pitch (from a hand-edited file): it is not drawn and the score still loads.
- Notes are copied and pasted, or split across a barline: finger and string numbers stay on the first part of a split note and are copied with copied notes, like articulations.
- The dialog opens with no note selected, or only rests: it shows no rows and OK changes nothing.
- An ornament has an accidental and Delayed: both are drawn.
- Ornaments with accidentals on a note that also has articulations: the accidentals stay with the ornament.

## Requirements *(mandatory)*

### Functional Requirements

**Ornaments (#79)**

- **FR-001**: Trills, mordents and turns MUST be able to have an accidental above, an accidental below, or both, chosen from none, sharp, flat, natural, double sharp and double flat.
- **FR-002**: The accidentals MUST be drawn as small accidentals above and below the ornament.
- **FR-003**: The Ornaments dialog MUST let the user set the accidental above, the accidental below and Delayed for the trills, mordents and turns on the selected notes, and MUST show the current values of the first selected note that has one.
- **FR-004**: Delayed MUST set the ornament's existing on/after setting, so a delayed ornament is drawn after the note.
- **FR-005**: Accidentals and Delayed MUST NOT change ornaments other than trills, mordents and turns.

**Finger and string numbers (#15)**

- **FR-006**: Each pitch of a note MUST be able to have a finger number (0 to 5, or thumb) and a string number (1 to 8), each with a position: default, above, below, left or right.
- **FR-007**: With the default position, finger numbers MUST be drawn above the note, or below it for a note in a lower voice; string numbers MUST be drawn above the note. String numbers MUST be circled.
- **FR-008**: A Notes > Fingering menu entry MUST open a dialog with one row per pitch of the first selected note, lowest pitch first, each with the finger number, its position, the string number and its position, showing the current values.
- **FR-009**: OK MUST apply the rows to every selected note by pitch position, replacing that note's finger and string numbers; positions a note doesn't have are skipped. Cancel MUST change nothing.
- **FR-010**: When a chord pitch is added or removed, each finger and string number MUST stay with its pitch, and a removed pitch's numbers MUST be removed.
- **FR-011**: Finger and string numbers MUST be kept when notes are copied, and when the note is split or cloned; a number pointing past the last pitch MUST be ignored when drawing.

**Both**

- **FR-012**: Every change MUST be made to both the score and its stored copy, and MUST be undoable in one step.
- **FR-013**: Everything new that is saved MUST be described in the SMO schema in SmoSchema; enumerations MUST be saved as names and default values MUST NOT be saved, and the strict schema tests MUST cover the new values.
- **FR-014**: Scores saved before this feature MUST load and draw exactly as before.
- **FR-015**: MusicXML import and export and playback MUST be left unchanged.

### Key Entities

- **Ornament**: gains an accidental above and an accidental below (each empty for none). Its existing on/after setting is the Delayed value.
- **Fingering**: belongs to a note; a list of entries, one per fingered pitch, each with the pitch position (0 for the lowest), the finger number and its position, and the string number and its position.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can add a sharp above a trill in under 15 seconds from selecting the note.
- **SC-002**: A user can finger a three-note chord with three different numbers in one dialog visit.
- **SC-003**: All existing Demos pictures are unchanged, and every score in the score library loads and saves as before.
- **SC-004**: A score using every new marking passes strict schema validation, and saving and loading it again gives the same document.
- **SC-005**: Each change can be undone in one step and redone, in 100% of the tested cases.

## Assumptions

- The thumb sign is the one VexFlow uses for fret-hand fingering ('T').
- String numbers above 8 are rare enough to leave out.
- Finger and string numbers are not drawn on the tab stave; the tab stave already shows the string.
- Grace notes don't get finger or string numbers in this feature.
- The split of #1 leaves playback of ornaments, with their accidentals, to #1.
