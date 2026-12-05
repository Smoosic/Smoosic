# Implementation Plan: Playing grace notes and ornaments

**Branch**: `ornament-playback` (Smoosic, Demos) | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/050-ornament-playback/spec.md`; decisions in the 2026-12-05 comment on #1.

## Summary

The notes a written note plays (its played notes) are worked out in `PopulateAudioData` (`src/smo/xform/updateAudio.ts`). Both the score player and MIDI export read them.

Today's `updateForOrnaments` is replaced by a single step, run once a note's whole sounding length is known (at the end of a tie, or at once for an untied note). The step:

1. Takes the grace notes' time from the start of the note: half the note's value, or a quarter when every grace note is slashed.
2. Plays the ornament over the rest of the note:
   - neighbour notes take the ornament's accidentals;
   - on a chord, only the top pitch is ornamented;
   - Delayed is applied;
   - every compound ornament is written out.
3. Puts the grace notes in front.

A played note can carry `holdPitches`. These are chord pitches that start with that played note and hold until the note ends. The player gives each one its own oscillator, without moving the start of the next played note. MIDI export sends a note-on before the ornament and a note-off after it.

Nothing is saved, so there is no schema change. See [research.md](research.md) for decisions D1 to D10.

## Technical Context

**Language/Version**: TypeScript 5 (Smoosic); TypeScript with QUnit and Playwright (Demos)

**Primary Dependencies**:
- midi-writer-js 3.2.1 (`NoteEvent`, `NoteOnEvent`, `NoteOffEvent`)
- midi-parser-js, for reading MIDI back in tests
- Web Audio, through `SuiSampler`, in the player

**Storage**: none. Played notes are worked out when the score plays or is exported.

**Testing**:
- a new ts-node suite, `test:ornament-playback`, that builds played notes and exports MIDI;
- a one-off comparison of library and reference scores against `main`;
- a Demos QUnit logic check that runs only against the local Smoosic.

**Target Platform**: Web browsers (application and library builds)

**Project Type**: Web application and music notation library

**Performance Goals**: played notes stay a single pass over the notes, as now. No rendering changes (Principle #3 is not affected).

**Constraints**:
- Scores without grace notes and without the affected ornaments produce the same played notes as before.
- Saved scores, drawing and MusicXML do not change.
- Demos still compiles against the published Smoosic 2.0.5, and the new logic check is skipped there.

**Scale/Scope**:
- 1 rewritten module section (`updateAudio.ts`)
- 1 interface field (`PlayedNote.holdPitches`)
- 2 consumers (`player.ts`, `smoToMidi.ts`)
- 1 library export
- 1 issue (#1)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| #1 Serialization | Nothing new is saved. `audioData` is not serialized, so no schema change is needed. Old scores load as before. | Pass |
| #2 Editing logic tested | The new `test:ornament-playback` suite checks the played notes of every spec example. It also checks the MIDI file written for them, and that no played note runs past its note. | Pass |
| #3 Rendering performance | No rendering change. | Pass |
| #4 Logical dependencies | The ornament and grace note logic lives in `src/smo/xform`. The player (`src/render/audio`) and MIDI export (`src/smo/midi`) only read played notes. | Pass |

Re-check after design: still Pass. No violations to track.

## Project Structure

### Documentation (this feature)

```text
specs/050-ornament-playback/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/played-notes.md
├── checklists/requirements.md
└── tasks.md            (from /speckit-tasks)
```

### Source Code

```text
Smoosic/
├── src/smo/data/note.ts             PlayedNote.holdPitches (optional)
├── src/smo/xform/updateAudio.ts     grace notes on the beat; neighbours with accidentals; ornament figures,
│                                    Delayed, chords (top pitch), compound ornaments; one realize step per note
├── src/render/audio/player.ts       an oscillator for each held pitch, lasting to the end of the note
├── src/smo/midi/smoToMidi.ts        note-on for held pitches before the ornament, note-off after it
├── src/application/exports.ts       export PopulateAudioData
├── tests/ornamentPlayback.ts        new suite (package.json test:ornament-playback)
└── changes.md, types/               entry, regenerated declarations

Demos/
└── src/checks/logicChecks.ts        'ornament playback' check on the ornament demo score (local Smoosic only)
```

**Structure Decision**: the existing layout. No new modules beyond the test suite.

## Complexity Tracking

None.
