# Implementation Plan: MIDI import with several voices

**Branch**: `midi-voices` (Smoosic, Demos) | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/051-midi-voices/spec.md`; decisions in the 2026-12-06 comment on #4.

## Summary

`MidiToSmo` converts each track in 3 steps:

1. collapse the MIDI events into one-voice note events;
2. split them at bar lines;
3. quantize them into notes.

Step 1 is replaced. Each track is walked once, matching note-ons with their releases (first in, first out, per channel and pitch). The notes are grouped into chords within a tolerance of half the quantize value, and each chord is placed in one of up to 4 voices, in entry order. Each voice then becomes its own list of note and rest events, and steps 2 and 3 run on it unchanged, except that ties and triplets record their voice. The voices are then put together into the staff's measures. A voice appears only where it plays, or where a higher voice needs it below, and every voice fills its measure.

A separate first commit fixes the metadata the import reads:
- time signatures were never matched;
- a later time, tempo or key change was applied one change late.

Nothing is saved, so there is no schema change. See [research.md](research.md), D1 to D8.

## Technical Context

**Language/Version**: TypeScript 5 (Smoosic); TypeScript with QUnit and Playwright (Demos)

**Primary Dependencies**: midi-parser-js (`src/common/midi-parser`), which already parses the file. No new dependencies.

**Storage**: none

**Testing**:
- a new ts-node suite, `test:midi-voices`, that builds MIDI files byte by byte and imports them;
- a scratch comparison of library scores exported to MIDI and imported before and after the change;
- a Demos QUnit logic check, skipped for the published Smoosic.

**Target Platform**: Web browsers (application and library builds)

**Project Type**: Web application and music notation library

**Performance Goals**: import stays linear in the number of events, plus a small search over at most 4 voices for each chord. No rendering change.

**Constraints**:
- A track with one part at a time imports as before. The exceptions are the time signature fix and the rests that fill a short last measure.
- MIDI export, saved scores and drawing don't change.
- Demos still compiles against the published Smoosic 2.0.5.

**Scale/Scope**:
- 1 module (`src/smo/midi/midiToSmo.ts`)
- 1 new test suite
- 1 Demos check
- 1 issue (#4)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Status |
|---|---|---|
| #1 Serialization | MIDI import is a conversion into SMO. Nothing new is saved, so no schema change is needed, and old scores load as before. | Pass |
| #2 Editing logic tested | `test:midi-voices` checks every acceptance scenario: voices, lengths, ties, triplets and measure totals. The sample files and exported library scores are compared before and after. | Pass |
| #3 Rendering performance | No rendering change. | Pass |
| #4 Logical dependencies | The change stays in `src/smo/midi`, with no UI or rendering dependencies. | Pass |

Re-check after design: still Pass. No violations to track.

## Project Structure

### Documentation (this feature)

```text
specs/051-midi-voices/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/midi-import.md
├── checklists/requirements.md
└── tasks.md            (from /speckit-tasks)
```

### Source Code

```text
Smoosic/
├── src/smo/midi/midiToSmo.ts   timeSignature event and getValueForTick fix; note matching, chords, voice
│                               choice, per-voice events; createNotesFromEvents per voice; measure
│                               assembly; ties and triplets with their voice; clef from all voices
├── tests/midiVoices.ts         new suite (package.json test:midi-voices), with a small MIDI file builder
└── changes.md, types/          entry, regenerated declarations

Demos/
└── src/checks/logicChecks.ts   'midi voices' check: a two-voice file built in the page (local Smoosic only)
```

**Structure Decision**: the existing layout. No new modules beyond the test suite.

## Complexity Tracking

None.
