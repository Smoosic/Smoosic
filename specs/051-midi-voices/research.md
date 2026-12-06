# Research: MIDI import with several voices

All decisions below come from reading `src/smo/midi/midiToSmo.ts`, probing it with small MIDI files built in a scratch script, and the three choices made with the user (comment on #4).

## D1. What the import does today

- **Decision**: replace step 1 of the 3-step import (`collapseMidiEvents` with `pushPopMidiEvent`); keep steps 2 and 3 (`expandMidiEvents`, `createNotesFromEvents`), run once per voice.
- **Findings**:
  - Step 1 makes one event for each moment a note starts or stops. Each event lasts until the next one, of any pitch. A note-on adds its pitch to the event where it started. So a note still sounding when another starts is cut at that start, and its pitch merges into a chord. Probe: a whole-note C4 under quarters E5 F5 G5 A5 imports as `c4+e5/4096 f5 g5 a5`.
  - `pushPopMidiEvent` removes the matched note-on with `splice(ix)`, which also removes every later note-on of that pitch.
  - For a track with one part at a time, each event's length is the note's length or the gap before the next note. That is the same as working from each note's start and end.
- **Rationale**: steps 2 and 3 already quantize, split at bar lines, mark ties and find triplets. Feeding them one voice at a time keeps that behaviour (FR-010, FR-014).
- **Alternatives considered**: a new quantizer working from absolute times for all voices at once. Rejected: more change, and old files would import differently.

## D2. Matching note-on and note-off

- **Decision**: walk each track once, keeping absolute time. For each channel and pitch, keep a queue of note-ons not yet released. A note-off, or a note-on with velocity 0, ends the oldest. A note left at the end of the track ends at the end-of-track event. A release with nothing in the queue is ignored.
- **Rationale**: FR-001, FR-002. First in, first out is what players and sequencers do.
- **Same pass**: the metadata events (tempo, time signature, key) fill the maps as now. All of a track's metadata is then known before its voices are built.

## D3. Tolerance, chords and legato

- **Decision**: `tolerance = quantizeTicks / 2` in Smoosic ticks (512 for the default 1024).
- **Chords**: notes are taken in order of start, highest first. A note joins an earlier chord if its start is within the tolerance of the chord's start and its end is within the tolerance of the chord's end. The chord keeps the first note's start and end.
- **Legato**: when a voice's next chord starts within the tolerance before the previous chord ends, the previous chord ends where the next one starts (FR-007).
- **Rationale**: decided with the user. Files from notation programs are exact, so nothing changes for them.

## D4. Choosing a voice

- **Decision**: chords in order of start, then top pitch, highest first. Each voice remembers the end and top pitch of its last chord. For each chord:
  1. Free voices are those whose last chord ends no later than `start + tolerance`.
  2. Free voices whose last chord ends within the tolerance of `start` continue: the one closest in top pitch wins, ties to the lower voice.
  3. Otherwise the lowest free voice.
  4. Otherwise a new voice, if there are fewer than 4.
  5. Otherwise the chord is dropped. It is never placed, so it changes no other voice (FR-006).
- **Rationale**: entry order, as decided with the user and described in the issue. Rule 2 keeps a melody and a bass line from swapping when both move at the same moment (US2 scenario 5).
- **Alternatives considered**: renumbering voices by average pitch after import. Rejected by the user.

## D5. Building each voice's events

- **Decision**: for each voice, walk its chords in order:
  - a gap before a chord becomes a rest event;
  - each chord becomes an event with its pitches;
  - each event takes the metadata for its start time (`getMetadata`).
  The pitches are spelled as today: `getEnharmonicInKey(smoIntToPitch(note - 12), key)`.
- Voice 1's events for a one-part track are then the same as today's events: the same rests and notes with the same lengths, so steps 2 and 3 give the same result.

## D6. Putting the voices into measures

- **Decision**: `createNotesFromEvents` takes the voice number. It builds that voice's notes per measure, sets `voice` on the triplets it finds, and records ties as (measure, voice). The measures for a staff are then assembled:
  - The staff has as many measures as its longest voice.
  - A measure's settings (key, time signature, tempo) come from voice 1's measure, or from the first voice that reaches that measure.
  - A voice joins a measure if it has a note there (not only rests), or if a higher voice does (FR-011). A voice missing from a measure it must fill gets one rest per beat, the same notes Smoosic uses for a new empty measure (`SmoMeasure.timeSignatureNotes`).
  - Voice 1 is always present, as rests if it plays nothing there.
  - A voice that ends partway through a measure is filled to the end of the measure with rests: the largest standard rest that fits, repeated (FR-012).
- **Ties**: for each recorded tie, the last note of that voice in one measure and the first note in the next are joined if both are notes with the same pitches, as today for voice 1.
- **Clef**: `guessClefForNotes` looks at every voice and centres the rests of every voice (FR-013).

## D7. Time signature and metadata fix

- **Findings**:
  - midi-parser-js names the event `timeSignature`, but `handleMetadata` checks for `'SmoTimeSignature'`, so time signatures are never read. The sample keytime.mid is 6/8 and imports as a short 4/4 measure.
  - Once matched, the handler pushes onto the default `times`, which would make a compound 4/4+6/8 signature.
  - `getValueForTick` returns the value of the change before the latest one at or before the tick.
- **Decision**: match `timeSignature`, set `times` to the one signature, and make `getValueForTick` return the latest change at or before the tick. It is its own commit, ahead of the voice work.
- **Rationale**: a trivial fix (fixed directly, no issue). It changes the import of every MIDI file that isn't in 4/4, so it is kept separate and named in the PR.

## D8. Checks

- **Unit tests**: a new `test:midi-voices` suite builds small MIDI files byte by byte (a few lines of helper), imports them and checks each measure's voices, notes, lengths, ties and triplets. It covers every acceptance scenario.
- **Old imports**:
  - The three sample files are compared before and after.
  - Every library score is exported to MIDI on `main`, and each file is imported with the code after the D7 commit and with the finished branch.
  - Export writes each voice as its own track, so most tracks have one part at a time and must import the same. Tracks with overlapping notes, for example chord pitches held under an ornament, may differ, and those differences are examined.
- **Demos**: a logic check builds a small two-voice MIDI file in the page, imports it and checks the voices. It is skipped for the published Smoosic 2.0.5, which doesn't have this.
- **Pictures**: no MIDI import is drawn in the Demos pictures. All 15 must stay unchanged.
