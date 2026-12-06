# Feature Specification: Playing grace notes and ornaments

**Feature Branch**: `ornament-playback`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Playback of grace notes and ornaments (issue #1; decisions in the comment on #1). Grace notes play on the beat, taking time from their own main note ... Unit tests check the played notes; a Demos logic check plays nothing but inspects the played notes of a demo score."

In this document, **U** is the upper neighbour of a note, **M** the main note and **L** the lower neighbour. A **quick note** is one of the short notes an ornament is made of. In each figure, every note is a quick note except the last M, which holds until the note ends. When a figure ends in a trill, the trill runs to the end of the note instead.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Grace notes sound on the beat (Priority: P1)

A user writes grace notes before a note and plays the score, or exports it to MIDI. The grace notes sound on the beat, taking their time from the note they belong to, not from the note before.

**Why this priority**: Issue #1 asks for this first, and grace notes are more common than any single ornament. Today a grace note is only heard when there is a note before it, and it shortens that note.

**Independent Test**: Make a score with plain and slashed grace notes before quarter and half notes, build the played notes, and check their order, pitches and lengths.

**Acceptance Scenarios**:

1. **Given** a quarter note with one plain 8th grace note, **When** the score plays, **Then** the grace note sounds first for half the quarter note, and the main note sounds for the other half.
2. **Given** a half note with a plain 8th grace note followed by a plain 16th grace note, **When** the score plays, **Then** together they take a quarter note (half of the half note), the 8th lasting longer than the 16th, and the main note gets the remaining quarter.
3. **Given** a quarter note with one slashed 8th grace note, **When** the score plays, **Then** the grace note lasts a 32nd and the main note gets the rest.
4. **Given** a quarter note with four slashed 8th grace notes, **When** the score plays, **Then** together they take no more than a quarter of the main note (a 16th), sharing it equally.
5. **Given** the first note of the score has grace notes, **When** the score plays, **Then** the grace notes are heard; nothing before them is shortened.
6. **Given** a staccato note with a grace note, **When** the score plays, **Then** the grace note sounds, and the main note is short as staccato.
7. **Given** a grace note that is a chord, **When** the score plays, **Then** its pitches sound together.

---

### User Story 2 - Trills, mordents and turns sound the way they are drawn (Priority: P1)

A user adds a trill, mordent or turn, sets accidentals above or below it, perhaps marks it Delayed, and plays the score. The ornament plays the neighbour notes it shows, with the accidentals it shows, and starts when it should.

**Why this priority**: The ornament accidentals and the Delayed switch (#79) can be set and are drawn, but playback ignores them. The lower mordent and the inverted turn also play the wrong neighbour.

**Independent Test**: Make a score with each of the four mordent and turn types and a trill, with and without accidentals and Delayed, build the played notes, and check their pitches and lengths.

**Acceptance Scenarios**:

1. **Given** a C5 quarter in C major with an upper mordent (`mordent`), **When** it plays, **Then** it sounds C5 D5 C5.
2. **Given** the same note with a lower mordent (`mordent_inverted`), **When** it plays, **Then** it sounds C5 B4 C5.
3. **Given** the same note with a turn, **When** it plays, **Then** it sounds D5 C5 B4 C5, the last C5 holding; with an inverted turn it sounds B4 C5 D5 C5.
4. **Given** a turn on C5 with a sharp below, **When** it plays, **Then** the lower neighbour is B#4 (sounding C5) rather than B4; with a flat above, the upper neighbour is Db5.
5. **Given** a trill on E5 in C major with a sharp above, **When** it plays, **Then** it alternates E5 and F#5, starting on E5.
6. **Given** a delayed turn on a half note, **When** it plays, **Then** C5 holds first and the quick notes U M L M come at the end of the note, each as long as in an undelayed turn on the same note.
7. **Given** a delayed trill on a half note, **When** it plays, **Then** the main note holds for the first half and the trill fills the second half.
8. **Given** a mordent on a C major chord (C5 E5 G5), **When** it plays, **Then** only G5 is ornamented (G5 A5 G5), and C5 and E5 hold for the whole note.
9. **Given** a trill on a two-pitch chord, **When** it plays, **Then** the top pitch trills for the whole note while the lower pitch holds, and nothing plays after the note ends.

---

### User Story 3 - Compound ornaments are played out (Priority: P2)

A user adds one of the compound ornaments from the ornament dialog and plays the score. Each one plays its own figure of quick notes rather than an upper mordent, or nothing.

**Why this priority**: These ornaments are rarer. Today five of them play as an upper mordent, and lineprall and prallprall make no ornament sound.

**Independent Test**: Put each compound ornament on a C5 half note in C major, build the played notes, and check the pitch order.

**Acceptance Scenarios** (pitches on a C5 half note in C major; "trill" means M and U alternating to the end):

1. **prallprall**: C5 D5 C5 D5 C5.
2. **lineprall**: D5 (a leaning note, two quick notes long), C5 D5 C5.
3. **upprall**: B4 C5, then a trill to the end.
4. **upmordent**: B4 C5 D5 C5.
5. **downmordent**: D5 C5 B4 C5.
6. **prallup**: a trill, ending B4 C5 D5 C5.
7. **pralldown**: a trill, ending D5 C5 B4 C5.
8. **Given** upprall with a sharp below, **When** it plays, **Then** it starts on B#4.

---

### Edge Cases

- **Tied notes.** Grace notes on a tied note take half (or, when slashed, a quarter) of that first note's written value. The ornament on a tied note covers the whole tied length, less the grace notes, as today.
- **Grace notes before a rest.** These make no sound, and the rest stays silent.
- **Grace notes before an ornamented note.** The grace notes sound first; the ornament is played over what is left of the note.
- **A short note whose ornament does not fit.** When an ornament's quick notes are longer than the note, or than what the grace notes leave of it, they are shortened in proportion so the whole figure fits. A note never plays past its written length.
- **Grace notes on a very short main note.** The half or quarter rule applies just the same, so the grace notes become very short.
- **Microtones.** Microtones on the main note are not applied to the ornament's neighbour notes.
- **A trill or turn on a note that is also staccato, tenuto or marcato.** The articulation wins and the ornament is not played, as today. Grace notes still play.
- **Two ornaments on one note.** One plays, in this order: mordents (including the compound ornaments), then turns, then the trill, then lineprall and prallprall. This is the order today's code uses, with the two newly playable ornaments last.
- **An accidental that matches the key signature** (for example a sharp above E in G major) gives the same pitch as no accidental.
- **Old scores.** These play as before, except where this spec changes the sound: grace notes, the lower mordent, the inverted turn, chord trills and compound ornaments.
- **Transposing instruments.** Ornament accidentals are written pitches, so they are transposed along with the note.

## Requirements *(mandatory)*

### Functional Requirements

**Grace notes**

- **FR-001**: Grace notes MUST sound on the beat of their main note, taking their time from that note, and MUST NOT change the note before them.
- **FR-002**: Unless every grace note on a note is slashed, all its grace notes together MUST take half of the main note's written value. Each grace note's share MUST be in proportion to its written value.
- **FR-003**: When every grace note on a note is slashed, each MUST last a quarter of its written value. Together they MUST take at most a quarter of the main note's written value; when they would take more, they MUST share that quarter in proportion to their written values.
- **FR-004**: Grace notes MUST play whatever articulation the main note has. The articulation applies to the main note's remaining time.
- **FR-005**: The main note, and any ornament on it, MUST be played in the time the grace notes leave.

**Neighbour notes and accidentals**

- **FR-006**: An ornament's upper and lower neighbours MUST be the next scale step up or down in the key signature. When the ornament has an accidental above, the upper neighbour MUST take that accidental; when it has an accidental below, the lower neighbour MUST take it.

**Trills, mordents and turns**

- **FR-007**: These ornaments MUST play as follows:
  - `mordent`: M U M
  - `mordent_inverted`: M L M
  - `turn`: U M L M
  - `turn_inverted`: L M U M
  - `tr` (trill): M and U alternating to the end, starting on M and speeding up as today
- **FR-008**: The quick notes of mordents and turns MUST keep today's lengths: a mordent's quick notes are a quarter of the note, at most an 8th note long; a turn's quick notes are an eighth of the note, at most an 8th note long.

**Delayed ornaments**

- **FR-009**: When an ornament is marked Delayed:
  - **Mordents and turns.** The main note MUST sound first. The quick notes MUST come at the end of the note, at the length FR-008 gives them.
  - **A trill, and compound ornaments that contain a trill.** The main note MUST hold for the first half, and the ornament MUST fill the second half.
  - **Compound ornaments without a trill.** They MUST behave like mordents and turns.

**Chords**

- **FR-010**: On a chord, only the top pitch MUST be ornamented. The other pitches MUST sound at the start of the note's ornamented part and hold until the note ends.

**Compound ornaments**

- **FR-011**: These ornaments MUST play their figures:
  - `prallprall`: M U M U M
  - `lineprall`: U as a leaning note two quick notes long, then M U M
  - `upprall`: L M, then a trill to the end
  - `upmordent`: L M U M
  - `downmordent`: U M L M
  - `prallup`: a trill, ending L M U M
  - `pralldown`: a trill, ending U M L M

  Their quick notes MUST be as long as a turn's. Accidentals above and below, and Delayed, MUST apply to every compound ornament that the ornament dialog offers them for.

**Fitting, MIDI and saved scores**

- **FR-012**: When an ornament's figure does not fit in the time it has, its quick notes MUST shrink in proportion so that it fits.
- **FR-013**: MIDI export MUST play the same notes, with the same pitches and lengths, as the score player, including chord pitches that hold while the top pitch is ornamented.
- **FR-014**: Saved scores MUST NOT change. Played notes are worked out at play time and are never saved.
- **FR-015**: Scores without grace notes and without the ornaments named above MUST play exactly as before.

### Key Entities

- **Played note**: one sound within a written note: its pitches, length, how much of that length sounds, and when it starts. Today a played note always starts when the one before it ends. With this change it can also start at a given time from the start of its note, so held chord pitches can overlap the ornament's quick notes.
- **Grace note**: a short note written before a main note. It has pitches, a written value and a slash.
- **Ornament**: a sign on a note, with a type, an accidental above, an accidental below, and Delayed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every ornament and grace note example in the user stories, the notes played (pitch, order and length) match this spec exactly, in both the score player and MIDI export.
- **SC-002**: No played note, for any note with grace notes or an ornament, ends after the note's written end.
- **SC-003**: Every score in the Smoosic library and reference set loads, and plays to the end without errors. Scores with neither grace notes nor the ornaments named above produce the same played notes as before.
- **SC-004**: No existing Demos picture changes, and every existing automated check still passes.

## Assumptions

- The compound ornament figures are Smoosic's own choices. There is no settled realization for them; the SMuFL notes say there is "little agreement over the meaning, or indeed the naming" of these ornaments. Each figure follows the ornament's LilyPond name and the VexFlow glyph Smoosic draws for it.
- The quick notes of trills keep today's speed: they start as 16ths and speed up to about 32nds.
- Grace notes that borrow time from the note before (sounding before the beat) are not supported. The issue says this is not needed.
- How a note is drawn does not change, and neither does MusicXML import or export.
- Audio settings, volumes, dynamics and hairpins work as before.
- MIDI import with several voices (#4) is separate work.
