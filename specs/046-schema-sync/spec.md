# Feature Specification: SMO schema sync and library update

**Feature Branch**: `schema-sync` (in SmoSchema, Smoosic, SmoScores and Demos)

**Created**: 2026-11-29

**Status**: Draft

**Input**: Issue #59 and its child issues #60 (schema), #61 (Smoosic), #62 (library). User description: "Sync Smoosic serialization with the SMO JSON schema and update the score library."

## Clarifications

### Session 2026-11-29

Questions Spec Kit would raise are answered from the decisions comment on #59, which is settled.

- Q: Where does the schema live? → A: Only in SmoSchema. The copy in `Smoosic/tools` is removed. Smoosic uses SmoSchema as a dev dependency for its tests.
- Q: What is the schema's `$id`? → A: `https://smoosic.github.io/SmoSchema/smoosic-schema.json`. Turning on GitHub Pages can come later.
- Q: Should the schema reject unknown properties? → A: Not by default. The schema stays lenient so partial implementations validate. A separate strict mode rejects unknown properties, and Smoosic's tests use it.
- Q: When the code and schema disagree, which wins? → A: The code, usually. The exception is anything that is just an artifact of how one language serializes.
- Q: How are enumerations saved? → A: As strings. Scores saved with numbers must still load.
- Q: Number types? → A: Font sizes are decimals. XY coordinates and offsets (lyric and annotation offsets, for example) are integers.
- Q: Are defaults saved? → A: No.
- Q: Which features are saved and documented? → A: `beamState` (replaces `endBeam`), `stemTicks` (kept for now), recursive tuplet trees, page layouts (an array of margins per page; the global layout holds sizes and page dimensions), full part information (layout and measure formatting), tabs, pedal markings, arpeggios, annotations, clef changes on notes, and the measure number structure.
- Q: Is display mode saved? → A: No; a score always opens in page mode. The schema may still describe it.
- Q: What is not saved? → A: `fillStyle`, `logicalBox` and `activeVoice`. They are display state. Copying a note or measure can restore them separately.
- Q: Which format do library scores use? → A: Compressed `.smz`, and the link files point at them. Old `.json` files move to `legacy/` until a later PR removes them.
- Q: Which files are linked? → A: Unlinked scores are added. `shows/` gets its own link file. MusicXML samples stay in the library. MIDI test files stay out. `samples.json` is removed.
- Q: How do future features keep the schema current? → A: The constitution says a feature that changes what is saved updates the schema with it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The schema describes a saved score (Priority: P1)

A developer, or another program that reads SMO, checks a score Smoosic saved against the SMO schema. The schema names every object and property Smoosic writes, with the types Smoosic writes, so the check gives a real answer: valid, or a list of exactly what is wrong.

**Why this priority**: Every other part of this feature depends on a schema that is correct and complete.

**Independent Test**: Run the schema's validator on its own sample score in lenient and strict mode; both pass. Introduce a misspelled property; strict mode reports it and lenient mode does not.

**Acceptance Scenarios**:

1. **Given** the SMO schema, **When** a score that uses tuplet trees, tabs, pedal markings, arpeggios, annotations, page layouts and full part information is checked, **Then** each of those objects is described and checked rather than passed through unchecked.
2. **Given** a score with a property the schema doesn't define, **When** it is checked in the default mode, **Then** it passes; **When** checked in strict mode, **Then** it fails and names the property.
3. **Given** the validator, **When** another project calls it as a library with the strict option, **Then** it returns the same result as the command line.

---

### User Story 2 - Smoosic saves scores that match the schema (Priority: P1)

A user saves a score in Smoosic. The file contains only what the schema describes: enumerations as names, coordinates as whole numbers, and no display state. When the user opens an older score, saved with numeric enumerations or values of the wrong type, it opens as before, and the next save is in the new form.

**Why this priority**: The schema is only useful if the app's own files follow it; existing scores must keep working.

**Independent Test**: Unit suites save the default score and a score built in code with every saveable feature, and validate both in strict mode. A score saved with numeric enumerations loads and saves again with string enumerations.

**Acceptance Scenarios**:

1. **Given** a new default score, **When** it is saved, **Then** the result validates in strict mode.
2. **Given** a score that uses every saveable feature, **When** it is saved and loaded again, **Then** the result validates in strict mode and the features are preserved.
3. **Given** an old score with numeric enumerations (from the library, a file, browser storage or autosave), **When** it is loaded and saved, **Then** it loads correctly and the saved enumerations are strings.
4. **Given** an old score with numbers stored as strings, **When** it is loaded, **Then** the values are corrected to numbers.
5. **Given** the user copies notes or a measure and pastes, or undoes an edit, **When** the operation completes, **Then** the music is the same as before this feature, even though display state is no longer saved.

---

### User Story 3 - The library is current, complete and valid (Priority: P2)

A user opens the Smoosic library. Every score opens, in the current compressed form. Scores that existed but weren't listed — the shows, the MusicXML samples, unlinked hymns and trumpet music — now appear, and no link is dead.

**Why this priority**: The library is the first thing new users see, and it serves as a large real-world test set for the schema.

**Independent Test**: A check walks every link from the library root, confirms each target exists, and validates each linked Smoosic score in strict mode.

**Acceptance Scenarios**:

1. **Given** the library root, **When** every link is followed, **Then** every target exists.
2. **Given** every linked Smoosic score, **When** it is validated in strict mode, **Then** it passes.
3. **Given** the shows folder, **When** the library is opened, **Then** a Shows list is reachable with sections for LOTR and Peter Pan, titled from each score's own information.
4. **Given** the old `.json` scores, **When** the library is updated, **Then** they are in `legacy/` at their original relative paths, and nothing links to them.

---

### User Story 4 - Demos and checks use the new library files (Priority: P2)

A developer runs the Demos checks. They load the converted scores and the picture comparisons are unchanged.

**Why this priority**: Demos is the visual regression net; switching files must not hide a rendering change.

**Independent Test**: Run the Demos build and check against the published package; all checks pass with the existing baselines.

**Acceptance Scenarios**:

1. **Given** the Demos manifest, runner and local score copies, **When** they are updated, **Then** they reference the converted files.
2. **Given** the existing picture baselines, **When** the checks run, **Then** no comparison differs. If one does, the cause is found and reported instead of the baseline being replaced.

---

### User Story 5 - Future features keep the schema current (Priority: P3)

A contributor adds a feature that changes what is saved. The constitution tells them to update the schema in SmoSchema, and the strict schema test fails until they do.

**Why this priority**: Prevents the drift found in #59 from happening again.

**Independent Test**: Read Principle #1 in the constitution; add an undefined property to a serialized object and see the strict schema suite fail.

**Acceptance Scenarios**:

1. **Given** the constitution, **When** Principle #1 is read, **Then** it contains the schema rule.

### Edge Cases

- SmoScores is not checked out beside Smoosic: the library suite is skipped, not failed.
- SmoSchema is not checked out beside Smoosic: tests use the installed dev dependency.
- An enumeration value is a number that no longer maps to a name: loading falls back to the default for that property instead of failing.
- A value saved as a string where a number is expected (for example `"4"`): corrected on load; non-numeric strings fall back to the default.
- Old scores saved with fractional coordinates: rounded when saved again.
- An old score in browser storage or autosave from before this change: still loads.
- Root-level duplicate scores, `BeethovenOp21-old` and `miditest/`: remain unlinked; their `.json` files still move to `legacy/`.

## Requirements *(mandatory)*

### Functional Requirements

**Schema (#60)**

- **FR-001**: The schema MUST describe every object and property Smoosic saves, using the names in the current code, including tuplet trees (recursive), tab staves, tab notes and tab ties, pedal markings, arpeggios, annotations (with named lyric parser values), clef changes on notes, page layouts (one entry per page), full part information, beam groups, autosave preferences and rehearsal-mark measure numbers.
- **FR-002**: Enumerations MUST be described as strings; font sizes as decimals; coordinates and offsets as integers.
- **FR-003**: Objects defined in the schema MUST be allowed where Smoosic uses them (voltas, rehearsal marks, text brackets), and misspelled or misplaced references and keywords MUST be corrected so every part is applied.
- **FR-004**: The schema `$id` MUST be `https://smoosic.github.io/SmoSchema/smoosic-schema.json`.
- **FR-005**: The default mode MUST stay lenient; a strict mode MUST reject properties the schema doesn't define.
- **FR-006**: The validator MUST support JSON Schema 2020-12, be usable from the command line and as a library, and accept a strict option in both.
- **FR-007**: The schema package MUST be installable as a dev dependency under the name `smoschema`; its README and sample score MUST be current, and the sample MUST validate in both modes.

**Smoosic (#61)**

- **FR-010**: Smoosic MUST take the schema from the SmoSchema package (a sibling checkout when present, else the installed dependency) and MUST no longer keep its own copy.
- **FR-011**: Smoosic MUST save enumerations as strings and MUST load scores whose enumerations are numbers, from any source (library, files, browser storage, autosave).
- **FR-012**: Smoosic MUST save coordinates and offsets as integers; font sizes remain decimals.
- **FR-013**: Smoosic MUST NOT save note fill style, part measure-format boxes or the active voice; copy/paste and undo MUST keep what they need.
- **FR-014**: Smoosic MUST correct wrongly typed values (such as numbers stored as strings) when a score loads.
- **FR-015**: Unit suites MUST validate, in strict mode, the default score, a score built in code that uses every saveable feature, and the linked library scores (skipped when the library is absent); a suite MUST check that old numeric enumerations load and save as strings.
- **FR-016**: A converter MUST read old library scores and write `.smz` files using the same save code as the app.
- **FR-017**: Principle #1 of the constitution MUST include: "When a feature adds or changes anything that is saved, update the SMO schema in SmoSchema to match, and keep the strict schema test passing."
- **FR-018**: `changes.md` MUST record the format and API changes, and the published type declarations MUST be regenerated.

**Library and Demos (#62)**

- **FR-020**: Every library score MUST be converted to `.smz` with the converter.
- **FR-021**: Old `.json` scores MUST move to `legacy/` at their original relative paths.
- **FR-022**: Link files MUST point at the converted files; every link MUST resolve; the dead Bach link and the two malformed entries MUST be fixed.
- **FR-023**: Unlinked scores MUST be added to the matching lists; MusicXML samples (including `xml/` and `MozartTrio.xml`) MUST be in the MusicXML list.
- **FR-024**: A Shows link file MUST be reachable from the library root, with LOTR and Peter Pan sections, names and composers taken from each score's own score information.
- **FR-025**: `samples.json` MUST be removed. `miditest/`, the root-level duplicates and `BeethovenOp21-old` MUST stay unlinked.
- **FR-026**: Every linked Smoosic score MUST validate in strict mode.
- **FR-027**: The Demos manifest, runner and local score copies (including the library copy used by the dialog checks) MUST use the converted files, and the picture comparisons MUST be unchanged.

### Key Entities

- **SMO schema**: The JSON Schema document describing a serialized score and its parts (score, staff, measure, note, modifiers, layouts, parts, preferences, maps). Has a lenient and a strict form.
- **Validator**: Checks a score against the schema in either mode; used from the command line and by other projects' tests.
- **Serialized score**: The uncompressed JSON form Smoosic writes; `.smz` is the same content compressed.
- **Library link file**: A JSON list of scores or other link files, each with a format, metadata and URL. `smoLibrary.json` is the root.
- **Converter**: A tool that loads a score with Smoosic's own loader and writes it with Smoosic's own save code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The default score, the every-feature score and 100% of linked library Smoosic scores validate in strict mode (today 0 pass against a corrected schema).
- **SC-002**: 100% of links reachable from the library root resolve to an existing file (today one is dead and one link file is unreachable).
- **SC-003**: All of the roughly 30 previously unlinked scores and MusicXML samples are reachable from the library, except the files deliberately left out (MIDI tests, root duplicates, the old Beethoven version).
- **SC-004**: Every existing unit suite, the type check, the build and the Demos checks pass, with zero picture-comparison changes.
- **SC-005**: Every score that loaded before the change still loads after it, including those saved with numeric enumerations.

## Assumptions

- All four repositories are checked out side by side under the same parent folder during development; CI may have only Smoosic.
- Until the SmoSchema PR is merged, Smoosic's lock file points at the published SmoSchema `main`; the lock is refreshed after merge.
- The Demos checks run against the published Smoosic package; the local-build checks use the sibling Smoosic checkout.
- Display mode may be described by the schema but is not saved.
- Removing `legacy/` and setting up GitHub Pages for SmoSchema are out of scope.
