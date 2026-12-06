# Feature Specification: MIDI import with several voices

**Feature Branch**: `midi-voices`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "MIDI import with several voices in one track (issue #4). Today MidiToSmo cuts a track into one voice ... Unit tests build small MIDI files and check the imported voices; a Demos logic check imports a small two-voice MIDI file."

In this document, a **part** is a line of music within one MIDI track (for example the melody, or a held bass note under it). A **chord** is a group of notes in one track that start together and end together. The **tolerance** is half the quantize value chosen when the file is imported: a 32nd note with the default 16th quantize.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Notes that overlap go in separate voices (Priority: P1)

A user imports a MIDI file in which one track has two parts at once, such as a melody over held bass notes. Each part keeps its own rhythm: the held note stays as long as it was played, in a second voice of the same staff, instead of being cut short and merged into a chord with the melody.

**Why this priority**: This is what issue #4 asks for. Today a held note under moving notes is cut to the length of the first moving note, so piano music and most files from other programs import wrongly.

**Independent Test**: Build a one-track MIDI file with a whole note held under four quarter notes, import it, and check that the staff has two voices with the right notes and lengths.

**Acceptance Scenarios**:

1. **Given** a track with a whole-note C4 held under four quarter notes E5 F5 G5 A5, **When** the file is imported, **Then** the measure has the four quarter notes in voice 1 and the whole-note C4 in voice 2.
2. **Given** a track where a half-note melody starts first and a quarter-note bass line starts a quarter later under it, **When** the file is imported, **Then** the melody is in voice 1 and the bass line in voice 2, and voice 2 begins with a quarter rest.
3. **Given** a track with a three-note chord whose notes start and end together, **When** the file is imported, **Then** the chord is one note with three pitches in one voice.
4. **Given** a track where two notes start together but end at different times, **When** the file is imported, **Then** each note keeps its own length, in separate voices, the higher note in the lower-numbered voice.
5. **Given** a track with five parts sounding at once, **When** the file is imported, **Then** four voices are made, the fifth part is left out, and the notes and lengths of the other four are unchanged.
6. **Given** the same pitch is struck again on the same channel before the first one is released, **When** the file is imported, **Then** each release ends the earliest unreleased note of that pitch, and no other sounding note is lost.

---

### User Story 2 - Voices continue across bar lines (Priority: P1)

A user imports a file where a second part plays for several measures, with notes tied over bar lines. The part stays in the same voice from measure to measure, notes held over a bar line are tied within their own voice, and measures where the part plays nothing have no extra voice.

**Why this priority**: Without it, the voices of story 1 would swap from one measure to the next and ties would join notes of different parts. The issue calls this the tricky part.

**Independent Test**: Build a file whose second part spans several measures, with a note held over a bar line and a measure where the part rests, import it, and check each measure's voices and the ties.

**Acceptance Scenarios**:

1. **Given** a bass part in voice 2 that keeps playing under the melody for three measures, **When** the file is imported, **Then** the bass is in voice 2 in all three measures.
2. **Given** a voice-2 note held over a bar line, **When** the file is imported, **Then** it is split at the bar line and the two parts are tied in voice 2.
3. **Given** a part that plays in measures 1 and 3 but not in measure 2, **When** the file is imported, **Then** measure 2 has only the voices that play in it.
4. **Given** voice 3 plays in a measure where voice 2 does not, **When** the file is imported, **Then** voice 2 is present in that measure, filled with rests.
5. **Given** a melody and a bass line that both end at the same moment, each continuing with a new note, **When** the file is imported, **Then** each new note goes in the voice of the line whose last note is closest in pitch, so the lines don't swap voices.
6. **Given** three even notes in voice 2 that take the time of two (a triplet), **When** the file is imported, **Then** they become a triplet in voice 2.

---

### User Story 3 - Played MIDI imports without stray voices (Priority: P2)

A user imports a MIDI file recorded from a keyboard, where a legato line overlaps a little from note to note and the notes of a chord don't start exactly together. The line stays in one voice and the chord stays one chord.

**Why this priority**: Without a tolerance, every legato overlap would make a new voice, and recorded files would fill with voices and rests. Files made in notation programs are exact and work without it.

**Independent Test**: Build a file with a legato line whose notes overlap by less than a 32nd and a chord whose notes start a few ticks apart, import it with the default quantize, and check there is one voice.

**Acceptance Scenarios**:

1. **Given** a line where each note is released a 64th after the next one starts, imported with the default 16th quantize, **When** the file is imported, **Then** the line is in one voice and each note ends where the next starts.
2. **Given** a chord whose notes start within a 64th of each other and end within a 64th of each other, **When** the file is imported, **Then** it is one chord.
3. **Given** an overlap of an 8th note, **When** the file is imported, **Then** the overlapping note goes in a second voice.
4. **Given** the same file imported with an 8th quantize, **When** the file is imported, **Then** overlaps shorter than a 16th count as legato.

---

### Edge Cases

- A track with one part at a time (one note or chord sounding at any moment) imports exactly as it does today: the same notes, rests, ties and triplets in one voice. This covers the three sample files keytime, ties and triplet in SmoScores/miditest.
- A note that is never released ends at the end of the track.
- A release with no matching note is ignored.
- A note-on with velocity 0 is a release.
- Notes on different channels in one track are matched separately, so a release on one channel never ends a note on another.
- A format 0 file (one track) is still split into one staff per channel first; each staff then gets its own voices.
- A note shorter than the smallest note the import keeps (today, notes under a 128th are dropped) is left out as today, in whichever voice it would have gone.
- A part that is dropped as the fifth voice does not change the time of any later note.
- The clef of a measure is chosen from the notes of all its voices, not voice 1 alone. Rests in every voice are centred for that clef.
- A voice whose last note ends before the end of a measure is filled with rests to the end of the measure. If that note is tied into the next measure, it is lengthened to the bar line instead (when it was quantized a little short), or the measure is left short, so the tie stays.
- The sample file keytime is in 6/8. Today it imports as one short 4/4 measure; with FR-016 it imports as one full 6/8 measure. This is the only change to the three sample files.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each note-on MUST be matched with a later release of the same pitch on the same channel in the same track, earliest unreleased note first. A note-on with velocity 0 counts as a release.
- **FR-002**: A release MUST end only the note it is matched with. No other sounding note may be ended, shortened or lost.
- **FR-003**: Notes in one track whose starts are within the tolerance of each other and whose ends are within the tolerance of each other MUST form one chord.
- **FR-004**: When a chord starts while another chord in the same track is still sounding (beyond the tolerance), it MUST be placed in another voice of the same staff.
- **FR-005**: A chord MUST be given a voice as follows:
  - A voice is free when its last chord has ended by the time this one starts (within the tolerance).
  - If a free voice's last chord ends where this one starts, the chord continues that voice. If several do, it takes the one whose last chord's top note is closest in pitch to this chord's top note.
  - Otherwise it takes the lowest-numbered free voice.
  - If no voice is free and the staff has fewer than 4 voices, it takes a new voice.
  - Chords that start together are placed highest first.
- **FR-006**: A chord that would need a fifth voice MUST be left out, and the notes, rests and lengths of the other voices MUST be the same as if it were not in the file.
- **FR-007**: When the next chord in a voice starts within the tolerance before the previous one ends, the previous chord MUST end where the next one starts.
- **FR-008**: The tolerance MUST be half the quantize value chosen for the import.
- **FR-009**: A part MUST stay in the same voice across bar lines for as long as FR-005 keeps it there.
- **FR-010**: Each voice MUST be converted the way the single voice is today: lengths quantized to the chosen value, notes split at bar lines and tied, and triplets found. Ties and triplets MUST belong to the voice they were found in.
- **FR-011**: A voice other than voice 1 MUST appear in a measure only if it has a note in that measure, or if a higher-numbered voice has one. A voice with no notes in such a measure MUST be filled with rests.
- **FR-012**: Every voice that appears in a measure MUST fill the measure, with rests where it doesn't play.
- **FR-013**: The clef of a measure MUST be chosen from the notes of all its voices.
- **FR-014**: A track with one part at a time MUST import exactly as before this change, apart from FR-016 to FR-018 and the rests that FR-012 adds at the end of a track that stops before its last measure is full.
- **FR-015**: MIDI export, saving and loading of scores MUST NOT change. Nothing new is saved.
- **FR-016**: The time signatures in the file MUST be used. Today they are ignored and every file imports in 4/4 (the import looks for an event name the parser doesn't use). A 6/8 file imports in 6/8. A change of time signature, tempo or key partway through the file MUST apply from where it occurs; today a note that doesn't start exactly on the change gets the setting from before the previous change.
- **FR-017**: Each measure MUST be as long as the time signature where it starts. A note that starts on a bar line MUST NOT be tied to the note before it, and a note held over several bar lines MUST be tied in each measure.
- **FR-018**: In a format 0 file split by channel, each channel's notes MUST keep their times.

### Key Entities

- **Imported note**: one played note: pitch, channel, start and end time.
- **Chord**: imported notes that start and end together, within the tolerance; it is placed in a voice as a whole.
- **Voice**: one of up to four lines of chords and rests within a staff; it keeps its number across measures.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In every overlapping case in the user stories, each imported note has the length it was played with, after quantizing.
- **SC-002**: The three sample MIDI files import with the same notes, rests, ties and triplets as before the change, except that keytime is in 6/8 (FR-016).
- **SC-003**: In every measure of every imported test file, every voice adds up to the length of the measure.
- **SC-004**: A recorded-style line with overlaps shorter than the tolerance imports as one voice, with no added rests.
- **SC-005**: All existing unit checks and Demos checks pass, and no Demos picture changes.

## Assumptions

- Voice order, the tolerance and leaving out unused voices were decided with the user (choices recorded on issue #4).
- "Higher" for a chord means its top note.
- MIDI files written by Smoosic put each voice in its own track, so they import as separate staves, as today. Merging them back into one staff's voices is out of scope.
- Stem directions follow from the voice number as for any score; the import doesn't set them.
- Dropping a fifth part, rather than putting it in a chord with another voice, follows the issue.
- Drum tracks are imported like any other track.
