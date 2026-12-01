# Feature Specification: Finish the guitar tab feature

**Feature Branch**: `guitar-tab` (in Smoosic, SmoSchema and Demos)

**Created**: 2026-12-01

**Status**: Draft

**Input**: Issue #64 and its sub-issues #66 (articulations and annotations on tab notes), #67 (fret text), #68 (tab ties), #69 (vibrato lines), #70 (bends) and #71 (hiding the music stave). User description: "Finish the guitar tab feature. There are some guitar tab features supported in vexflow_smoosic that aren't supported in Smoosic."

## Clarifications

### Session 2026-12-01

Questions Spec Kit would raise are answered from the decisions comment on #64, which is settled.

- Q: Is a slide a line between two notes or a modifier on one note? → A: A line between two notes. Hammer-on, pull-off, slide up, slide down and tap are all kinds of tab tie, using the tab tie Smoosic can already save.
- Q: Which notes can a tab tie join? → A: Two adjacent notes. Selecting more than two adjacent notes creates a tie for each adjacent pair.
- Q: Where is a tab tie added? → A: From the Lines menu. The entry is hidden when the selection has no tab stave.
- Q: Is vibrato an ornament on one note or a line over several? → A: A line over a range of notes, with a "harsh" option, in the Lines menu, for any stave. A vibrato on one note is a line over that note. There is no separate vibrato ornament.
- Q: Where is vibrato drawn? → A: Above the music stave, and above the tab stave as well when the measures have one.
- Q: How is text shown in place of a fret number? → A: A new note modifier holds the text for each pitch, by pitch position. Frets are still worked out from the pitches; the text only changes what is drawn for that pitch. It is edited from a dialog opened from the note, not by clicking the tab stave. The entry is hidden without a tab stave.
- Q: What is a bend? → A: A new note modifier holding a phrase: a list of steps, each up or down, with text such as "Full" or "1/2". It is drawn on the tab note only. It is edited from a dialog opened from the note. The entry is hidden without a tab stave.
- Q: Are articulations and annotations saved again for the tab note? → A: No. The articulations and text annotations already on a note are drawn on its tab note too. Nothing new is saved.
- Q: How is the music stave hidden, and how does someone get it back? → A: A checkbox in the Guitar Tablature dialog, saved on the tab stave, hides the music stave for the measures the tab stave covers. On screen the hidden stave is drawn faint, so it can still be selected and edited. It is left out when printing and in exported SVG and PDF. MusicXML and MIDI are unchanged.
- Q: What about the schema? → A: Anything new that is saved is added to the SMO schema in SmoSchema, and the strict schema tests cover it.
- Q: What is out of scope? → A: MusicXML import and export of the new features, and playback of bends and vibrato.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Articulations and annotations appear on the tab (Priority: P1)

A guitarist writes a melody with staccato dots, accents and text annotations ("let ring", "palm mute") and shows a tab stave under it. The tab shows the same articulations and annotations as the music, so a player reading only the tab sees them.

**Why this priority**: It's the smallest change, it saves nothing new, and it makes every existing tab score more complete.

**Independent Test**: Draw a measure with a tab stave whose notes have articulations and annotations; each one appears on the tab note as well as the music note.

**Acceptance Scenarios**:

1. **Given** a note with an accent and a tab stave under it, **When** the score is drawn, **Then** the accent appears on the note and on its tab note.
2. **Given** a note with a text annotation and a tab stave, **When** the score is drawn, **Then** the annotation appears on the tab note too.
3. **Given** a score saved before this feature, **When** it is opened, **Then** it loads with nothing added to the file.

---

### User Story 2 - Hammer-ons, pull-offs, slides and taps (Priority: P1)

A guitarist selects two adjacent notes and adds a hammer-on, pull-off, slide up, slide down or tap from the Lines menu. The tab draws the matching curve or slide line with its text ("H", "P", "sl.", "T"). Selecting a run of notes adds one between each pair.

**Why this priority**: These are the most common guitar techniques, and Smoosic can already save them; only drawing and editing are missing.

**Independent Test**: Add each kind of tab tie to two notes, save, load, and check that it is still there and drawn; undo removes it.

**Acceptance Scenarios**:

1. **Given** two adjacent notes on a staff with a tab stave, **When** the user adds a hammer-on, **Then** a hammer-on curve with "H" joins their tab notes.
2. **Given** four adjacent notes selected, **When** the user adds a pull-off, **Then** three pull-offs are added, one per adjacent pair.
3. **Given** a selection with no tab stave, **When** the user opens the Lines menu, **Then** the tab tie entry is not shown.
4. **Given** a tab tie, **When** the user edits it, **Then** a dialog lets them change its kind and text.

---

### User Story 3 - Text in place of a fret number (Priority: P2)

A guitarist marks a muted string with "x", or any other text, in place of the fret number for one pitch of a note or chord. The rest of the tab still follows the pitches.

**Why this priority**: Muted strings are common in guitar parts and cannot be written today.

**Independent Test**: Set "x" for one pitch of a chord, save, load, and check that the tab shows "x" for that pitch and fret numbers for the others.

**Acceptance Scenarios**:

1. **Given** a chord on a staff with a tab stave, **When** the user sets "x" for its lowest pitch, **Then** the tab shows "x" on that string and numbers on the others.
2. **Given** fret text on a note, **When** the user transposes the note, **Then** the other frets follow the new pitches and the text stays on the same pitch position.
3. **Given** a note on a staff with no tab stave, **When** the user opens the note menus, **Then** the fret text entry is not shown.

---

### User Story 4 - Vibrato lines (Priority: P2)

A player of any instrument selects a range of notes and adds a vibrato line from the Lines menu, normal or harsh. On a staff with a tab stave the line appears over the tab too.

**Why this priority**: Vibrato is used by guitar, strings and voice, so it's useful beyond tab.

**Independent Test**: Add a vibrato over three notes, save, load, and check that it is drawn above the stave (and above the tab stave when there is one); toggle "harsh" in its dialog.

**Acceptance Scenarios**:

1. **Given** three notes on any staff, **When** the user adds a vibrato, **Then** a wavy line is drawn above them.
2. **Given** a vibrato on a staff with a tab stave, **When** the score is drawn, **Then** the line appears above the tab stave as well.
3. **Given** a vibrato, **When** the user sets "harsh" in its dialog, **Then** the line is drawn in the harsh style and the setting is saved.

---

### User Story 5 - Bends (Priority: P2)

A guitarist adds a bend to a note: one or more steps, each up or down, labelled "Full", "1/2" and so on. The tab shows the bend arrows and labels.

**Why this priority**: Bends are a defining guitar technique, but need their own editor.

**Independent Test**: Add a bend up "Full" then down, save, load, and check the tab note shows both steps.

**Acceptance Scenarios**:

1. **Given** a note on a staff with a tab stave, **When** the user adds a bend with one step up labelled "Full", **Then** the tab note shows an upward bend labelled "Full".
2. **Given** a bend with an up step and a down step, **When** the score is drawn, **Then** both steps appear in order.
3. **Given** a staff with no tab stave, **When** the user opens the note menus, **Then** the bend entry is not shown.

---

### User Story 6 - Print the tab without the music stave (Priority: P3)

A guitarist who reads only tab hides the music stave above it for printing. On screen the music stave stays visible but faint, so it can still be edited and is never lost. Printing and SVG or PDF export leave it out.

**Why this priority**: Useful for printing, but the riskiest change, since it touches layout and export.

**Independent Test**: Turn on "hide music stave" for a tab stave; the music stave is drawn faint on screen; exported SVG has no music stave for those measures; turning the setting off restores it; the setting survives save and load.

**Acceptance Scenarios**:

1. **Given** a tab stave, **When** the user checks "hide music stave" in the Guitar Tablature dialog, **Then** the music stave above it is drawn faint on screen and can still be selected.
2. **Given** a hidden music stave, **When** the score is printed or exported as SVG or PDF, **Then** the music stave is left out for the measures the tab stave covers.
3. **Given** a hidden music stave, **When** the user unchecks the setting or undoes it, **Then** the music stave is drawn normally again.

### Edge Cases

- A tab tie whose two notes end up in different systems is drawn as two halves, like other ties that cross a line break.
- A tab tie or fret text whose notes lose their tab stave (the tab stave is removed) stays in the score and is drawn again if a tab stave comes back.
- A tab tie between notes that are no longer adjacent, after notes are inserted between them, is still drawn between its two notes.
- Fret text for a pitch position the note no longer has (pitches were removed) is ignored when drawing and kept in the file.
- A rest has no tab note, so articulations, annotations, fret text and bends on rests draw nothing on the tab.
- A vibrato or tab tie over a range the user deletes is removed with it, as other staff lines are.
- A bend with no steps draws nothing.
- Copy and paste, and undo, keep fret text, bends, tab ties and vibrato.
- Scores saved before this feature load and draw exactly as before.

## Requirements *(mandatory)*

### Functional Requirements

**Articulations and annotations (#66)**
- **FR-001**: Each articulation on a note MUST also be drawn on the note's tab note when the measure has a tab stave.
- **FR-002**: Each text annotation on a note MUST also be drawn on the note's tab note when the measure has a tab stave.
- **FR-003**: Drawing them on the tab MUST NOT change what is saved.

**Fret text (#67)**
- **FR-004**: Users MUST be able to set text for any pitch position of a note that replaces the fret number drawn for that pitch.
- **FR-005**: Frets for pitches without text MUST still be worked out from the pitches.
- **FR-006**: The fret text MUST be edited from a dialog opened from the note; its menu entry MUST be hidden when the selection has no tab stave.
- **FR-007**: Fret text MUST be saved, loaded, copied, pasted and undone with the note.

**Tab ties (#68)**
- **FR-008**: Users MUST be able to add a hammer-on, pull-off, slide up, slide down or tap between two adjacent notes from the Lines menu.
- **FR-009**: Adding a tab tie to more than two adjacent notes MUST add one tie per adjacent pair.
- **FR-010**: The Lines menu entry MUST be hidden when the selection has no tab stave.
- **FR-011**: A dialog MUST let the user change a tab tie's kind and text, and remove it.
- **FR-012**: Tab ties MUST be drawn on the tab stave in the style of each kind.
- **FR-013**: Tab ties MUST be saved, loaded, copied, pasted and undone. Scores that already contain tab ties MUST load them.

**Vibrato (#69)**
- **FR-014**: Users MUST be able to add a vibrato line over a range of notes on any staff from the Lines menu.
- **FR-015**: A vibrato MUST have a "harsh" option, set in its dialog.
- **FR-016**: A vibrato MUST be drawn above the music stave, and above the tab stave as well when its measures have one.
- **FR-017**: Vibrato MUST be saved, loaded, copied, pasted and undone.

**Bends (#70)**
- **FR-018**: Users MUST be able to add a bend to a note: an ordered list of steps, each up or down, with a text label.
- **FR-019**: Bends MUST be drawn on the tab note only.
- **FR-020**: The bend dialog MUST be opened from the note; its menu entry MUST be hidden when the selection has no tab stave.
- **FR-021**: Bends MUST be saved, loaded, copied, pasted and undone with the note.

**Hiding the music stave (#71)**
- **FR-022**: The Guitar Tablature dialog MUST have a setting that hides the music stave for the measures the tab stave covers. It MUST be saved on the tab stave.
- **FR-023**: On screen, a hidden music stave MUST be drawn faint and MUST remain selectable and editable.
- **FR-024**: Printing and exported SVG and PDF MUST leave out a hidden music stave.
- **FR-025**: MusicXML and MIDI output MUST NOT change when the music stave is hidden.

**Saving and compatibility**
- **FR-026**: Every new saved object and property MUST be described in the SMO schema, with enumerations saved as names and coordinates as whole numbers, and saved scores using them MUST pass the strict schema check.
- **FR-027**: Defaults MUST NOT be saved; a score that uses none of the new features MUST save exactly as before.
- **FR-028**: Scores saved before this feature MUST load and draw as before.

### Key Entities

- **Tab stave**: the tablature stave under a music stave, for a range of measures. Gains a setting that hides the music stave above it.
- **Tab tie**: a line joining two adjacent tab notes: hammer-on, pull-off, slide up, slide down or tap, with optional text. Already saved; now drawn and edited.
- **Fret text**: a note modifier that holds, for some of a note's pitch positions, text drawn in place of the fret number.
- **Bend**: a note modifier holding an ordered list of steps, each up or down, with a label.
- **Vibrato**: a staff line over a range of notes, with a harsh option.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All seven guitar tab techniques VexFlow's tab tests show (articulations, annotations, fret text, hammer-on/pull-off/tap, slides, vibrato, bends) can be written in Smoosic from the menus.
- **SC-002**: A score using every new feature saves, loads and saves again with identical results, and passes the strict schema check.
- **SC-003**: All existing scores in the library load and save unchanged, and all existing Demos pictures are unchanged.
- **SC-004**: A guitarist can print a tab-only part in one setting change, and get the music stave back in one setting change.
- **SC-005**: Every new menu entry that needs a tab stave is hidden in 100% of selections without one.

## Assumptions

- The tab stave already exists and works (adding, removing and editing it from the Parts menu); this feature builds on it.
- VexFlow (Smoosic's fork) already draws everything needed: tab ties, slides, vibrato brackets, bends, and articulations and annotations on tab notes.
- Default texts for tab ties follow VexFlow's: "H" for hammer-on, "P" for pull-off, "sl." for slides and "T" for tap.
- A vibrato line can be added on any staff, with or without a tab stave.
- Editing in the tab stave itself (clicking a fret to change it) is not needed.
- MusicXML import and export of the new features, and playback of bends and vibrato, are out of scope.
- The Demos visual checks gain a new tab reference demo; its checks run against the local checkout only until a Smoosic release includes this feature.
