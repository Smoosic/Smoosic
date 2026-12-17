# Feature Specification: Move to VexFlow 5

**Feature Branch**: `vex5`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Move Smoosic to VexFlow 5 (GitHub issue #91; includes #58). Move from vexflow_smoosic 4.2.17 to the upstream VexFlow 5 package (5.12.0), on one vex5 branch that merges when it works. Changes VexFlow needs go to vexflow/vexflow first, through our fork Smoosic/vex5_smoosic. The main differences: renamed identifiers, music drawn with fonts, no TextFormatter, wrong SVG heights for font-drawn music (so selection uses VexFlow bounding boxes), and calls that exist only in vexflow_smoosic. Saved scores don't change. Pictures change, and each one is reviewed before its baseline is replaced."

## Background

Smoosic draws music with VexFlow. It uses vexflow_smoosic 4.2.17, our own copy of VexFlow 4, which has a few changes that upstream VexFlow doesn't have. VexFlow 5 (5.12.0) is the current upstream release. Moving to it keeps Smoosic on a maintained engraving library, and lets fixes flow both ways.

**What VexFlow 5 changes for Smoosic**

| Area | VexFlow 4 (today) | VexFlow 5 |
|---|---|---|
| Names | snake_case options and properties (`stem_direction`, `render_options`, `num_notes`) | camelCase (`stemDirection`, `renderOptions`, `numNotes`) |
| Music symbols | drawn as outlines, from font data built into VexFlow | drawn as text in a music font (SMuFL), which has to be loaded first |
| Choosing the music font | `setMusicFont` | `setFonts` |
| Text measuring | a `TextFormatter` with built-in font metrics | measured in the browser with a canvas; no `TextFormatter` |
| Bounding boxes | on 5 kinds of element | on 34 kinds, including accidentals, ornaments, slurs, ties, hairpins, clefs, and key and time signatures |
| Smoosic additions | in vexflow_smoosic | not there: annotation width left out of spacing, the vibrato helper, the rehearsal mark font, and the dot position on tab notes |

A trial type-check found 51 errors in 6 files. Smoosic also reaches into VexFlow without type checking in places, so some differences will only show when the code runs.

**Why selection needs bounding boxes.** Today, Smoosic finds where each note, lyric or slur is by measuring the drawn picture. Measuring an outline gives the right box. Measuring music-font text gives roughly the right width but the wrong height. So once music is drawn as text, selection outlines, mouse hit-testing, the note entry caret and the playback cursor would all be in the wrong place. VexFlow 5 can report the box of each element it draws, so Smoosic uses those boxes instead (issue #58).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Scores draw with VexFlow 5 (Priority: P1)

A user opens any score, old or new, and sees it drawn with VexFlow 5 in the music font chosen for that score. They can change the music font and the score is drawn again in the new font.

**Why this priority**: nothing else works until scores draw. This is the core of the move.

**Independent Test**: open every library score and every Demos score, in each music font, and check that each one draws without errors and without missing symbols.

**Acceptance Scenarios**:

1. **Given** a score saved before this change, **When** the user opens it, **Then** it draws, with every note, rest, clef, key and time signature, accidental, articulation, dynamic and line shown.
2. **Given** a score set to Petaluma, **When** it opens, **Then** the music is drawn in Petaluma.
3. **Given** an open score, **When** the user changes the music font to Leland, **Then** the score is drawn again in Leland.
4. **Given** the app has just started, **When** the first score is drawn, **Then** the music font has finished loading first, so no symbol is drawn in a fallback font or left out.

---

### User Story 2 - Selecting, cursor tracking and editing (Priority: P1)

A user clicks notes, moves the selection with the arrow keys, enters notes with the caret, selects slurs and hairpins, and plays the score back. Outlines, the caret and the playback cursor sit on the right elements, as they do today.

**Why this priority**: font-drawn music breaks today's way of finding element positions. Without this, the editor can't be used.

**Independent Test**: in the browser, click the middle of each note, grace note, lyric, chord symbol and staff modifier in a test score, and check that each one is selected. Then step through with the arrow keys and play back.

**Acceptance Scenarios**:

1. **Given** a drawn score, **When** the user clicks a note, **Then** that note is selected and its outline covers the note, including its stem and accidentals, but no more than a staff space beyond what is drawn.
2. **Given** a selected note, **When** the user presses the right arrow, **Then** the outline moves to the next note.
3. **Given** note entry mode, **When** the user moves the caret, **Then** the caret is on the staff line or space for the pitch.
4. **Given** a score playing back, **When** the cursor moves, **Then** it lines up with each note.
5. **Given** a slur, a hairpin and a dragged annotation, **When** the user clicks each one, **Then** it is selected and outlined where it is drawn.
6. **Given** a selected measure, **When** it is outlined, **Then** the outline covers the measure's staff and music.

---

### User Story 3 - Text placed and spaced correctly (Priority: P2)

Lyrics, chord symbols, dynamics, score titles and other text are placed and spaced as well as today. Lyrics don't collide, notes leave room for wide syllables, chord symbols sit above the staff, and text boxes fit their text.

**Why this priority**: VexFlow 5 has no text measuring of its own outside the browser canvas, so Smoosic has to work out text sizes itself. Wrong sizes would cause collisions and bad spacing, but music without text still works.

**Independent Test**: draw scores with two verses of lyrics, chord symbols with superscripts, dynamics and multi-line score text. Check for collisions and compare the spacing with today's.

**Acceptance Scenarios**:

1. **Given** a measure with long lyric syllables, **When** it is drawn, **Then** the notes are spaced so the syllables don't overlap.
2. **Given** a chord symbol such as C7(♭9), **When** it is drawn, **Then** the superscript sits in the right place and nothing overlaps it.
3. **Given** a dynamic marking, **When** it is drawn, **Then** it uses the music font and doesn't overlap the staff or notes.
4. **Given** a score title and composer, **When** they are drawn, **Then** their selection boxes fit the text.

---

### User Story 4 - Features from vexflow_smoosic keep working (Priority: P2)

A user keeps every feature that relied on our changes to VexFlow 4:
- annotations whose width doesn't push notes apart;
- vibrato lines;
- rehearsal marks in their font;
- dots in the right place on tab notes;
- ornaments with accidentals above and below.

**Why this priority**: these features are used in existing scores and Demos. Losing them would be a regression, but each affects only some scores.

**Independent Test**: open the Demos scores that use each feature (ornament and fingering, guitar tab, rehearsal mark scores) and check that each feature draws as before.

**Acceptance Scenarios**:

1. **Given** an annotation marked not to affect spacing, **When** the measure is drawn, **Then** the notes are spaced as if it weren't there.
2. **Given** a vibrato on a tab staff, **When** it is drawn, **Then** the wavy line spans the right notes.
3. **Given** a dotted note on a tab staff, **When** it is drawn, **Then** the dot sits next to the fret number.
4. **Given** a turn with a flat above and a sharp below, **When** it is drawn, **Then** both accidentals are centred on the turn.

---

### User Story 5 - Library users and exported VexFlow code (Priority: P3)

A developer using Smoosic as a library still has VexFlow and the text formatter in the library's exports. A user who exports a measure as VexFlow code gets code that runs with VexFlow 5.

**Why this priority**: few people use these, but they're part of what Smoosic offers.

**Independent Test**: build the library and check its exports. Export VexFlow code for a test score, run it with VexFlow 5, and check that it draws.

**Acceptance Scenarios**:

1. **Given** the library build, **When** a developer imports it, **Then** VexFlow and the text formatter are available.
2. **Given** a score with tuplets, ties and stems in both directions, **When** the user exports VexFlow code, **Then** the code uses VexFlow 5 names and draws the same music.

---

### User Story 6 - Changes to VexFlow go upstream (Priority: P3)

When Smoosic needs a change in VexFlow, the maintainer opens it against vexflow/vexflow from our fork. Smoosic uses the fork only until an upstream release includes the change.

**Why this priority**: this keeps Smoosic off a private copy of VexFlow, the problem vexflow_smoosic has today. It affects how the work is done more than what users see.

**Independent Test**: when the branch is ready to merge, check which VexFlow Smoosic installs, and that each use of the fork is listed with its upstream pull request.

**Acceptance Scenarios**:

1. **Given** a change Smoosic needs in VexFlow, **When** it is made, **Then** it is on a branch of the fork with a pull request to vexflow/vexflow.
2. **Given** the branch is ready to merge, **When** its dependencies are checked, **Then** Smoosic installs a released upstream VexFlow. Any exception is listed with the upstream pull request it waits for.

---

### Edge Cases

- **A font that doesn't load**: if a music font fails to load, for example because the network is down, the score is drawn in Bravura and the user sees a message. Drawing doesn't stop.
- **A font VexFlow 5 doesn't support**: a score saved with a music font name VexFlow 5 doesn't have is drawn in Bravura, and its saved choice is not changed.
- **Changing fonts quickly**: changing the music font several times in a row ends with the last choice drawn, and the score isn't left half-drawn.
- **Text in Node tests**: unit tests run without a browser, where VexFlow 5 can't measure text with a canvas. Tests that depend on text size use Smoosic's own measuring, or a canvas package is added for tests only.
- **Several pages, zoom and part views**: boxes are right on every page, at every zoom level, and when a single part is shown.
- **Hidden things**: hidden notes, invisible rests and music staves hidden behind tab staves draw and select as today.
- **No box from VexFlow**: if VexFlow 5 gives no box for some element, Smoosic measures the drawn picture for it, and the gap is listed for an upstream fix.
- **Printing**: printed scores show the music symbols, because the fonts are already loaded in the page.

## Requirements *(mandatory)*

### Functional Requirements

**Drawing**

- **FR-001**: Smoosic MUST draw scores with the upstream VexFlow 5 package. Version 5.12.0, or a later 5.x release current when the work merges.
- **FR-002**: Every library score, every Demos score, and every score saved before this change MUST load and draw without errors.
- **FR-003**: The music font chosen for a score (Bravura, Gonville, Petaluma or Leland) MUST be loaded before the score is drawn, and MUST be used to draw it. Changing the font MUST draw the score again in the new font.
- **FR-004**: If a music font can't be loaded, or isn't supported, Smoosic MUST draw in Bravura and tell the user. The score's saved choice MUST NOT change.

**Selection and geometry**

- **FR-005**: The positions Smoosic uses for selection, hit-testing, outlines, the note entry caret, the playback cursor and drag tools MUST come from VexFlow's own geometry for each music element it draws, not from measuring the drawn picture. This covers notes, rests, chords, grace notes, tab notes, lyrics and other note text, chord symbols, slurs, ties, hairpins, text brackets, pedal markings, voltas, and measures.
- **FR-006**: A measure's box MUST cover its staff and the music drawn in it, so that layout and measure selection work.
- **FR-007**: An element moved after VexFlow places it, such as a dragged annotation or a slur with an offset, MUST have its box where it is drawn.
- **FR-008**: Where VexFlow 5 gives no box for an element, Smoosic MUST fall back to measuring that element, and the gap MUST be recorded for an upstream fix.
- **FR-009**: Text that Smoosic draws itself in text fonts (score text, text groups, measure text) MAY keep today's measuring, since text fonts measure correctly.

**Text**

- **FR-010**: Smoosic MUST work out the size of lyrics, chord symbols, dynamics and score text itself, without VexFlow's removed text formatter, so that text is placed and spaced without collisions.
- **FR-011**: Note spacing MUST leave room for lyrics as it does today.

**Features from vexflow_smoosic**

- **FR-012**: Each feature that depends on a vexflow_smoosic change MUST keep working, through an upstream VexFlow change, a Smoosic subclass or helper, or the fork. These are:
  - annotations whose width is left out of spacing;
  - the vibrato line;
  - the rehearsal mark font;
  - the dot position on tab notes;
  - the calls whose arguments changed.
- **FR-013**: Smoosic's own extensions of VexFlow classes, such as the ornament with accidentals, MUST keep working.

**Library, export and code structure**

- **FR-014**: The library build MUST keep exporting VexFlow and the text formatter.
- **FR-015**: Exported VexFlow code MUST use VexFlow 5 names and run with VexFlow 5.
- **FR-016**: The score data classes MUST NOT depend on VexFlow. The direct imports in the note, note modifier and tuplet classes MUST go, including the tuplet class's import from VexFlow's test build.

**Data, dependencies and process**

- **FR-017**: Saved scores MUST NOT change, and the SMO schema MUST NOT change.
- **FR-018**: Changes VexFlow needs MUST be made on branches of Smoosic/vex5_smoosic and offered to vexflow/vexflow. Smoosic MAY install the fork only until an upstream release includes the change, and each such use MUST be listed with its pull request.
- **FR-019**: The work MUST happen on the `vex5` branch. main stays on vexflow_smoosic 4.2.17 until the branch merges, and there is no build that supports both versions.

**Pictures and regressions**

- **FR-020**: Each Demos picture that changes MUST be reviewed side by side with the old one before its baseline is replaced. A new picture MUST have no missing symbols, and no collisions or overlaps that the old one didn't have.
- **FR-021**: Editing, playback, MusicXML and MIDI import and export, parts, and undo MUST keep working. All unit suites and the Demos logic, page and dialog checks MUST pass.

### Key Entities

- **Music font**: the SMuFL font the score's music is drawn in. It is chosen per score, saved as today, and must be loaded before drawing.
- **Element box**: the rectangle for a drawn music element, used for selection and the cursor. From now on it comes from VexFlow's geometry. It is display state and never saved.
- **Measure box**: the rectangle for a drawn measure, used for measure selection and layout.
- **Text measurement**: the width and height Smoosic works out for a piece of text in a given font and size, used for placement and spacing.
- **Fork exception**: a VexFlow change Smoosic uses from the fork before an upstream release has it, with its upstream pull request.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 107 library scores and all Demos scores open and draw with no errors, in each of the 4 music fonts.
- **SC-002**: Every changed Demos picture has been reviewed and accepted before its baseline was replaced, and none has missing symbols or new collisions.
- **SC-003**: In the browser checks, clicking the middle of each note, grace note, lyric, chord symbol and staff modifier in a test score selects it, in each music font.
- **SC-004**: Each note's selection outline is no more than one staff space larger than the note as drawn on any side, and covers all of it.
- **SC-005**: All unit suites, and the Demos logic, page and dialog checks, pass.
- **SC-006**: The largest library score opens and becomes editable within 10% of the time it takes before the change, measured over 5 runs each way.
- **SC-007**: When the branch merges, Smoosic installs a released upstream VexFlow 5, or each exception is listed with its upstream pull request.
- **SC-008**: Saved files from before and after the change are the same for the same score.

## Assumptions

- **Fonts are served with Smoosic.** The music fonts and VexFlow's text font are served from Smoosic's own files, not loaded from a third-party site at run time, so Smoosic works offline and doesn't depend on another service.
- **Supported music fonts:** Bravura, Gonville, Petaluma and Leland, the four Smoosic offers today. Offering other fonts that VexFlow 5 has is a separate feature.
- **Pictures will change.** VexFlow 5 draws symbols from fonts and spaces some things differently. "Pictures don't change" doesn't apply to this feature. The rule is the side-by-side review in FR-020.
- **vexflow_smoosic stays as it is.** It is not changed and not removed by this feature, and main keeps using it until the branch merges.
- **The earlier attempt is for reference only.** The 2023 `vex5-merge` branch and the commented-out VexFlow 5 calls in the music font setup are references, not a starting point.
- **Unit tests run in Node.** Where a test needs text measuring, it uses Smoosic's own measuring, or a canvas package added for tests only.
- **Merge order:** any vexflow/vexflow pull requests and the release that includes them come first, then Smoosic, then Demos with the new baselines and checks.
