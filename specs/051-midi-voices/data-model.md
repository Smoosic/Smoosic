# Data model: MIDI import with several voices

Nothing here is saved. These are working objects inside `MidiToSmo` while one track is converted. Times are in Smoosic ticks (4096 to a quarter note), converted from MIDI ticks with `getSmoTicks`.

## ImportedNote

One played note, from a note-on to its matching release (research D2).

| Field | Meaning |
|---|---|
| `start` | when the note-on came |
| `end` | when the matching release came, or the end of the track |
| `noteNumber` | MIDI note number |
| `channel` | MIDI channel |

Rules: `end >= start`. A release ends the oldest unreleased note with the same channel and note number.

## ImportedChord

Notes that start and end together, within the tolerance (D3).

| Field | Meaning |
|---|---|
| `start`, `end` | the first note's start and end; `end` may be cut to the next chord's start in the same voice (legato, FR-007) |
| `notes` | the note numbers, each once |
| `top` | the highest note number, used for voice order and pitch closeness |

## VoiceTrack

One voice of the staff being built (D4).

| Field | Meaning |
|---|---|
| `chords` | the chords placed in this voice, in order |
| `end` | the end of its last chord (0 before the first) |
| `top` | the top note of its last chord |

Rules:
- At most 4 per staff. Voice numbers are fixed for the whole staff.
- A chord that would need a fifth voice is not placed anywhere.

## Changes to existing types

- `EventSmoData`: unchanged. Each voice's chords and gaps become a list of these (D5).
- Tie map: entries become `{ measure, voice }` rather than a measure index for voice 1 only.
- `SmoTuplet` built for a triplet: `voice` is set to the voice it was found in.
- `MidiNoteOn` and `midiOnNotes` are replaced by the per-channel, per-pitch queues of D2.
  - `pushPopMidiEvent` and `collapseMidiEvents` are removed.
  - `MidiNoteOn` stays exported, for compatibility, but nothing uses it.
