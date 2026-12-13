# Feature Specification: Enharmonic key choice for transposed parts

**Feature Branch**: `enharmonic-key` (issue #87)

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Enharmonic key choice for transposed parts. An instrument gets a new boolean property, enharmonicKey (default false, saved only when true), that picks the enharmonic spelling of a transposed part's key when that key is one of the two enharmonic pairs C#/Db or F#/Gb. ... Unit tests cover the spelling table, the flag through load/undo/paste/add measure/key change/instrument change/views, note spelling, and MusicXML import/export; a Demos check covers the dialog field and a transposed part in the chosen key."

In this document:
- The **concert key** is the key the music sounds in: the key of the score in concert pitch.
- A **transposed part** is a staff, or part of a staff, whose instrument reads music written higher or lower than it sounds: a Bb clarinet, a horn in F, an alto saxophone. Its **transposition** is the number of half steps between the two. A clarinet's music is written 2 half steps higher than it sounds.
- The **part key** is the key the player of a transposed part reads: the concert key moved by the transposition.
- An **enharmonic pair** is two names for the same key. Only two pairs can come out of a transposition: **C# and Db**, and **F# and Gb**. Every other part key already has one fixed name (Bb rather than A#, Ab rather than G#, Eb rather than D#, B rather than Cb).
- The **enharmonic key** setting is a new on/off choice on an instrument. It is off unless the user turns it on.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A transposed part reads in the expected key (Priority: P1)

A user writes a score in concert pitch, and the transposed parts come out in keys a player expects. When a part key falls on an enharmonic pair, the part follows the concert key: a sharp concert key gives a sharp part key, and a flat concert key a flat part key. A Bb clarinet in a score in concert B reads in C#, and an alto saxophone part whose concert key is flat reads in a flat key.

**Why this priority**: This is the default that every score gets, with the setting off. Today the part key for one pair is C#, except that it becomes Db when the concert key's name contains the letter b (every flat key, and B by accident). The other pair is always F#. So concert B gives a flat part, and a flat score gives F#.

**Independent Test**: Make a score in concert B with a Bb clarinet staff, and check that the clarinet part reads in C# with its notes spelled in sharps. Make a score in concert Ab with an instrument whose part sounds 2 half steps higher than written, and check that its part reads in Gb.

**Acceptance Scenarios**:

1. **Given** concert key B and an instrument with a transposition of 2 (Bb clarinet), **When** the part is shown, **Then** its key is C# (7 sharps).
2. **Given** concert key Ab and a transposition of -2, **When** the part is shown, **Then** its key is Gb (6 flats).
3. **Given** concert key E and a transposition of 2, **When** the part is shown, **Then** its key is F#, as it is today.
4. **Given** concert key C and a transposition that lands on an enharmonic pair (for example 1 or 6 half steps), **When** the part is shown, **Then** its key is C# or F#, as it is today.
5. **Given** a part key from an enharmonic pair, **When** the part is shown, **Then** its notes are spelled for that key: sharps in C# and F#, flats in Db and Gb.
6. **Given** concert key Gb on a staff that isn't transposed, **When** the key is chosen in the key signature dialog, **Then** the staff shows Gb. Today it shows F#.

---

### User Story 2 - The user picks the other spelling for an instrument (Priority: P1)

A user turns on the enharmonic key setting for an instrument, for example because the players read Db more easily than C#. Every measure that instrument plays in, whose part key falls on an enharmonic pair, uses the other name of the key, with its notes spelled to match. Part keys that aren't on an enharmonic pair don't change.

**Why this priority**: This is what was asked for: a way to choose the enharmonic equivalent for a transposed part. The choice belongs to the instrument because the part key depends on the concert key and on the instrument's transposition, and both can change during a score.

**Independent Test**: Make a score in concert B with a Bb clarinet staff, turn on the setting for the clarinet in the Instrument dialog, and check that the part reads in Db, with its notes spelled in flats.

**Acceptance Scenarios**:

1. **Given** concert key B, a transposition of 2 and the setting on, **When** the part is shown, **Then** its key is Db (5 flats).
2. **Given** concert key Ab, a transposition of -2 and the setting on, **When** the part is shown, **Then** its key is F# (6 sharps).
3. **Given** the setting on and a concert key that gives a part key with one fixed name (for example concert Eb on a Bb clarinet, part key F), **When** the part is shown, **Then** the part key is unchanged.
4. **Given** the setting on and a key change during the score from one enharmonic pair to the other (for example part keys C# then F#), **When** the part is shown, **Then** both use the other name (Db then Gb).
5. **Given** a staff that changes instrument partway through, with the setting on for one instrument and off for the other, **When** the staff is shown, **Then** each instrument's measures use its own choice.
6. **Given** the setting is turned off again, **When** the part is shown, **Then** the part key and note spellings go back to the default of story 1.
7. **Given** an instrument with no transposition, **When** the setting is on, **Then** nothing changes: the staff shows its key as written.
8. **Given** the setting is changed in the Instrument dialog, **When** the user undoes the change, **Then** the part key and note spellings go back to what they were.

---

### User Story 3 - The choice lasts (Priority: P1)

The setting, and the part keys it gives, stay as chosen through everything a user does to the score: saving and loading it, undo, copy and paste, adding measures, changing key signatures, changing instruments, switching between concert pitch and transposed display, and showing a part on its own.

**Why this priority**: The score is rebuilt in many of these steps. A setting that is lost after an undo or a reload would be worse than none.

**Independent Test**: With the setting on for a clarinet in concert B, do each of those operations in turn and check after each one that the part still reads in Db with its notes in flats.

**Acceptance Scenarios**:

1. **Given** a score with the setting on, **When** it is saved and loaded again, **Then** the setting is still on and the part key is unchanged.
2. **Given** the setting on, **When** the user edits a note in the part and undoes the edit, **Then** the part key and note spellings are unchanged.
3. **Given** the setting on, **When** notes are pasted into the part, **Then** the part key is unchanged and the pasted notes are spelled for it.
4. **Given** the setting on, **When** a measure is added, **Then** the new measure has the same part key.
5. **Given** the setting on, **When** the key signature is changed to another concert key that lands on an enharmonic pair, **Then** the part uses the chosen name for the new key.
6. **Given** a score switched between concert pitch and transposed display, **When** it is switched back, **Then** the part keys are as before.
7. **Given** the setting on, **When** the part is shown on its own, **Then** it reads in the chosen key.
8. **Given** a score saved before this feature, **When** it is loaded, **Then** the setting is off.

---

### User Story 4 - MusicXML keeps the key a part is written in (Priority: P2)

A user imports a MusicXML file whose clarinet part is written in Db over a concert key of B. The imported part reads in Db, as in the file, and the instrument's setting is on. When a score is exported to MusicXML, each part's key is written as Smoosic shows it.

**Why this priority**: MusicXML is the main way scores come into and go out of Smoosic. Without this, an imported part could change key on import.

**Independent Test**: Import a MusicXML file with a Bb part written in Db, check the part key and the setting, export the score, and check the key in the exported file.

**Acceptance Scenarios**:

1. **Given** a MusicXML part with a transposition of 2 written in Db, **When** it is imported, **Then** the part reads in Db and the instrument's setting is on.
2. **Given** the same part written in C#, **When** it is imported, **Then** the part reads in C# and the setting is off.
3. **Given** a part in Db with the setting on, **When** the score is exported to MusicXML, **Then** the part's key in the file is Db (5 flats).

---

### Edge Cases

- The setting matters only where the part key falls on an enharmonic pair. In every other key it is kept but has no effect.
- An instrument that changes transposition partway through a staff applies its setting to the measures it covers.
- A transposition of a whole number of octaves keeps the concert key's letter. With the setting on, a part in an octave transposition whose concert key is on an enharmonic pair uses the other name of the key.
- The concert key itself is never changed by the setting. Working out the concert key from a part key gives the same concert key whichever name the part key has.
- Undoing an instrument change or a setting change puts back both the setting and the part keys.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: An instrument MUST have an enharmonic key setting, off by default.
- **FR-002**: With the setting off, a part key on an enharmonic pair MUST use the sharp name when the concert key is a sharp key, and the flat name when it is a flat key. With a concert key of C, the part key MUST be C# or F#, as today.
- **FR-003**: With the setting on, a part key on an enharmonic pair MUST use the other name from FR-002.
- **FR-004**: The setting MUST NOT change part keys that are not on an enharmonic pair, or the key of a staff that isn't transposed. A staff that isn't transposed MUST show its key as written (Gb stays Gb).
- **FR-005**: The setting MUST apply to every measure the instrument covers, and different instruments on one staff MUST be able to choose differently.
- **FR-006**: The notes in a measure MUST be spelled for its part key, and MUST be spelled again when the part key changes name.
- **FR-007**: The setting and the part keys it gives MUST be kept through:
  - saving and loading;
  - undo;
  - copy and paste;
  - adding measures;
  - key signature changes;
  - instrument changes;
  - switching between concert pitch and transposed display;
  - showing a part on its own.
- **FR-008**: The setting MUST be saved only when on. A score saved without it MUST load with the setting off.
- **FR-009**: The Instrument dialog MUST let the user turn the setting on and off, and the change MUST be undoable.
- **FR-010**: MusicXML import MUST turn the setting on when a transposed part's key in the file is the other name from the FR-002 default, so the part keeps its key.
- **FR-011**: MusicXML export MUST write each part's key as shown.
- **FR-012**: The SMO schema MUST describe the new setting (on or off, off by default).
- **FR-013**: Scores saved before this feature MUST load and draw as before, except for part keys that today come out against the direction of their concert key. No score in the Smoosic library has one.

### Key Entities

- **Instrument**: an instrument a staff plays from a given measure to another, with its name, sound, clef and transposition. It gains the enharmonic key setting.
- **Measure key**: the key a measure shows. For a transposed part, it is the concert key moved by the instrument's transposition, named by FR-002 and FR-003.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every concert key and every transposition from -12 to 24 half steps, the part key matches FR-002 with the setting off and FR-003 with it on.
- **SC-002**: With the setting on, the part key and note spellings are unchanged after each operation listed in FR-007.
- **SC-003**: All library scores load, and draw the same as before: the existing Demos pictures don't change.
- **SC-004**: A score with the setting on, and the library scores, pass the strict schema check.
- **SC-005**: A MusicXML part written in either name of an enharmonic key imports in that name, and exports in it again.

## Assumptions

- "Sharp key" and "flat key" are counted by the concert key signature: G, D, A, E, B, F# and C# are sharp, and F, Bb, Eb, Ab, Db and Gb are flat.
- The setting is shown in the Instrument dialog for every instrument, with a label that says it applies only to transposed parts in C#/Db or F#/Gb.
- Other programs don't share this setting. MusicXML only carries the key each part is written in, which is how FR-010 recovers it.
- MIDI export plays sounding pitch, so the setting doesn't change it.
- The schema change goes in SmoSchema first, then Smoosic, then Demos.
