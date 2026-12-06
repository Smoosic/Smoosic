# Tasks: MIDI import with several voices

**Input**: Design documents from `specs/051-midi-voices/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/midi-import.md, quickstart.md

**Tests**: Requested by the spec (unit tests that build MIDI files; a Demos logic check).

## Phase 1: Setup

- [X] T001 In the scratchpad, write a comparison script:
  - export every library score in ../SmoScores to MIDI with `SmoToMidi`, using the `main` code, and save the bytes;
  - import each file, plus the three sample files in ../SmoScores/miditest, with `MidiToSmo` (quantize 1024);
  - write each staff's measures, voices, notes, ties and triplets as text, and flag tracks with overlapping notes.

## Phase 2: Foundational

- [X] T002 Fix the metadata in src/smo/midi/midiToSmo.ts (research D7):
  - `handleMetadata` matches `timeSignature` and sets `times` to the one signature;
  - `getValueForTick` returns the latest change at or before the tick.
  Run the T001 import on the three sample files: keytime is now one full 6/8 measure, and ties and triplet are unchanged. Commit separately, then save the T001 output from this commit as the baseline.
- [X] T002b Found by the T001 comparison once time signatures were read (research D7b). Rewrite `expandMidiEvents` in src/smo/midi/midiToSmo.ts so that:
  - each measure is as long as the time signature where it starts, allowing a change written up to half the quantize value late;
  - a note starting on a bar line isn't tied;
  - a note held over several bar lines is tied in each measure.
  Commit separately and save a new T001 baseline from that commit.
- [X] T003 Create tests/midiVoices.ts with:
  - a MIDI byte builder: notes as start, length, pitch and channel, in a format 1 file with a conductor track, plus a format 0 option and a velocity-0 note-off option;
  - an import helper;
  - a describer that writes each measure's voices as text;
  - a check that every voice in each measure adds up to the measure.
  Add `test:midi-voices` to package.json.

## Phase 3: User Story 1 - Notes that overlap go in separate voices (P1)

**Goal**: Note matching, chords and voice choice (FR-001 to FR-006, FR-012, FR-014).
**Independent test**: The US1 checks in tests/midiVoices.ts pass.

- [X] T004 [US1] Write checks in tests/midiVoices.ts for spec US1 scenarios 1 to 6, plus:
  - a note never released;
  - a release with no note;
  - two channels in one track;
  - a format 0 file split by channel.
- [X] T005 [US1] In src/smo/midi/midiToSmo.ts, replace `collapseMidiEvents` and `pushPopMidiEvent` (research D2 to D5):
  - `collectNotes(trackEvents)`: absolute time, per channel and pitch queues, and metadata;
  - `groupChords(notes)`;
  - `assignVoices(chords)`, with up to 4 voices and the fifth dropped;
  - `voiceEvents(voice)`: rests and chords as `EventSmoData`, with metadata at each start.
- [X] T006 [US1] In src/smo/midi/midiToSmo.ts:
  - give `createNotesFromEvents` a voice number;
  - assemble the staff measures from the voices (research D6), with voices only where they play or are needed below;
  - fill missing voices with one rest per beat (`SmoMeasure.timeSignatureNotes`) and short voices with the largest rests that fit;
  - make `guessClefForNotes` use all voices;
  - update `convert()`.

## Phase 4: User Story 2 - Voices continue across bar lines (P1)

**Goal**: Voices keep their numbers across measures, with ties and triplets in their voice (FR-009 to FR-011).
**Independent test**: The US2 checks pass.

- [X] T007 [US2] Write checks in tests/midiVoices.ts for spec US2 scenarios 1 to 6.
- [X] T008 [US2] In src/smo/midi/midiToSmo.ts:
  - record ties as (measure, voice) and build each `SmoTie` with that voice in both selectors;
  - set `voice` on each triplet's `SmoTuplet`;
  - in `assignVoices`, continue the voice that ended where the chord starts and is closest in pitch (D4 rule 2).

## Phase 5: User Story 3 - Played MIDI imports without stray voices (P2)

**Goal**: Tolerance for legato overlaps and rolled chords (FR-003, FR-007, FR-008).
**Independent test**: The US3 checks pass.

- [X] T009 [US3] Write checks in tests/midiVoices.ts for spec US3 scenarios 1 to 4, including the 8th-quantize import.
- [X] T010 [US3] In src/smo/midi/midiToSmo.ts, use `quantizeTicks / 2` as the tolerance:
  - when grouping chords;
  - when deciding whether a voice is free;
  - for continuing a voice;
  - for cutting the previous chord at the next one's start (legato).

## Phase 6: Polish and cross-cutting

- [X] T011 In tests/midiVoices.ts, import the three sample files when ../SmoScores is checked out. Check that they give the T002 baseline: ties keeps its tie, triplet its triplet, and keytime is 6/8.
- [X] T012 Run the T001 comparison on the branch against the T002 baseline. Tracks without overlapping notes must match exactly. Examine every difference in tracks with overlapping notes.
- [X] T013 [P] Add an entry to changes.md, and regenerate types/ (`npm run types`, then `npm run build`).
- [X] T014 Run tsc, all unit suites and `npm run build`.
- [X] T015 In Demos, add a 'midi voices' QUnit check in src/checks/logicChecks.ts:
  - build a small two-voice MIDI file in the page, import it and check both voices;
  - skip it for the published Smoosic 2.0.5 and earlier.
  Then:
  - run `npm run test:demos` and check that no picture changed;
  - restore `Demos/build`;
  - check that Demos still type-checks against the published Smoosic.
- [ ] T016 Commit, push and open PRs (Smoosic, then Demos), with the merge order noted.

## Dependencies

- T001 comes before any change to midiToSmo.ts. T002's commit gives the baseline for T012.
- T003 comes before all story phases.
- US1 (T004 to T006) comes before US2 and US3, which refine the same functions.
- The polish tasks come after the stories.

## Parallel opportunities

- T013 can run alongside T014's preparation.
- The test-writing tasks share one file, so they run in sequence.

## Implementation strategy

US1 alone fixes the reported bug: held notes keep their length in a second voice. US2 makes the result read correctly over many measures. US3 makes recorded files usable.
