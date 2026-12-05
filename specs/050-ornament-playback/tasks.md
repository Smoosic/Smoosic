# Tasks: Playing grace notes and ornaments

**Input**: Design documents from `specs/050-ornament-playback/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/played-notes.md, quickstart.md

**Tests**: Requested by the spec (unit tests of the played notes; a Demos logic check).

## Phase 1: Setup

- [X] T001 Write the one-off comparison script in the scratchpad. It loads every library and reference score, runs `PopulateAudioData` and writes each note's played notes, flagging notes with grace notes or affected ornaments. Then run it on the `main` code (git stash or worktree) and save the output.

## Phase 2: Foundational

- [X] T002 Add the optional `holdPitches?: Pitch[]` to `PlayedNote` in src/smo/data/note.ts, with a doc comment (data-model.md).
- [X] T003 Add a test suite skeleton in tests/ornamentPlayback.ts, with helpers: build a one-staff score from pitches and durations, add grace notes and ornaments, run `PopulateAudioData`, and describe played notes as pitch names and lengths. Add `test:ornament-playback` to package.json.

## Phase 3: User Story 1 - Grace notes sound on the beat (P1)

**Goal**: Grace notes take their time from their own note (FR-001 to FR-005).
**Independent test**: The grace note checks in tests/ornamentPlayback.ts pass.

- [X] T004 [US1] Write the grace note checks for spec US1 scenarios 1 to 7 in tests/ornamentPlayback.ts: a tied main note, a rest with grace notes, and a grace note before an ornamented note.
- [X] T005 [US1] In src/smo/xform/updateAudio.ts, replace `updateForOrnaments` with `realizeNote(note, key)`, and write `graceNotePlayed(note)` (research D2). Grace notes come first and the main part is shortened. Run `realizeNote` for articulated notes too, with only the grace notes applied. Remove the `previousNote` tracking.

## Phase 4: User Story 2 - Trills, mordents and turns as drawn (P1)

**Goal**: Correct neighbours, accidentals, Delayed and chord handling (FR-006 to FR-010, FR-012).
**Independent test**: The ornament checks pass.

- [X] T006 [US2] Write checks for spec US2 scenarios 1 to 9 in tests/ornamentPlayback.ts, plus checks that no played note runs past its note.
- [X] T007 [US2] In src/smo/xform/updateAudio.ts, write `neighbour(pitch, key, direction, accidental)` (research D3). Then rewrite the mordent, turn and trill figures as figure builders: quick-note lengths and the fit guard (D4), Delayed (D5), and on a chord the top pitch only, with `holdPitches` (D6).
- [X] T008 [US2] In src/render/audio/player.ts `getNoteSoundData`, give the held pitches their own oscillator data. It shares the delay and lasts to the end of the note (D7).
- [X] T009 [US2] In src/smo/midi/smoToMidi.ts, send a note-on for each held pitch before its played note, and a note-off with no delay after the note's last played note (D8).
- [X] T010 [US2] In tests/ornamentPlayback.ts, export a score with a trill on a chord and a turn with accidentals to MIDI, read it back with midi-parser-js, and check the note-on and note-off order and the pitches.

## Phase 5: User Story 3 - Compound ornaments (P2)

**Goal**: Each compound ornament plays its figure (FR-011).
**Independent test**: The compound ornament checks pass.

- [X] T011 [US3] Write checks for spec US3 scenarios 1 to 8 in tests/ornamentPlayback.ts, including Delayed upprall and Delayed upmordent.
- [X] T012 [US3] Add the compound figures (prallprall, lineprall, upprall, upmordent, downmordent, prallup, pralldown) and the ornament priority order (D4) in src/smo/xform/updateAudio.ts.

## Phase 6: Polish and cross-cutting

- [X] T013 In tests/ornamentPlayback.ts, run `PopulateAudioData` on every library score (when SmoScores is checked out beside Smoosic) and check that no played note runs past its note.
- [X] T014 Run the comparison script from T001 on the branch. For scores with no grace notes and no affected ornaments, the played notes must match `main`. Investigate any difference.
- [X] T015 [P] Export `PopulateAudioData` in src/application/exports.ts.
- [X] T016 [P] Add an entry to changes.md, and regenerate types/ (`npm run types`, then `npm run build`).
- [X] T017 Run tsc, all unit suites and `npm run build`.
- [ ] T018 In Demos, add an 'ornament playback' QUnit check in src/checks/logicChecks.ts, skipped for the published Smoosic. Run `npm run test:demos`, check that no picture changed, and restore `Demos/build`. Check Demos against the published Smoosic too.
- [ ] T019 Commit, push and open PRs (Smoosic, then Demos), with the merge order noted.

## Dependencies

- T001 comes before any change to updateAudio.ts.
- T002 and T003 come before all story phases.
- US1 (T004, T005) comes before US2, because both change `realizeNote`.
- US3 builds on the US2 figure builders.
- The polish tasks come after the stories.

## Parallel opportunities

- T015 and T016 can run together.
- The test-writing tasks (T004, T006, T011) are in one file, so they run in sequence.

## Implementation strategy

US1 alone already delivers issue #1's grace note request. US2 fixes the drawn-but-not-played ornament options. US3 completes the ornament list.
