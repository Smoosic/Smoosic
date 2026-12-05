# Research: Playing grace notes and ornaments

## D1. Where the sound of an ornament is worked out

- **Decision**: In `src/smo/xform/updateAudio.ts`, in one function, `realizeNote(note, keySignature)`. It is called where today's code calls `updateForOrnaments`: at the end of a tie, or at once for an untied note.
- **Rationale**: Both the player and MIDI export read `audioData.playedNotes`, so one change reaches both (FR-013). It keeps the logic in `src/smo` (Principle #4).
- **Alternatives**: Working ornaments out in the player. MIDI export would then differ from the player.

## D2. Grace notes on the beat

- **Decision**:
  - The grace notes' time comes from the start of their own note.
  - When not every grace note is slashed, the grace notes together take `note.tickCount / 2`, shared in proportion to each grace note's `tickCount()`.
  - When every grace note is slashed, each takes `tickCount() / 4`; when that total is more than `note.tickCount / 4`, they share `note.tickCount / 4` in proportion to their values.
  - `note.tickCount` is the written value of the note that carries the grace notes; for a tied note, that is the first note.
  - Grace notes keep today's `durationPct` of 0.9.
  - The tracking of the previous note, used only for borrowing time, is removed.
  - Rests ignore their grace notes.
- **Rationale**: Issue #1 and the 2026-12-05 decision. Shares in proportion to written value meet "a 16th is shorter than an 8th".
- **Alternatives**: Borrowing time from the note before. This is today's behaviour, and the issue rules it out.

## D3. Neighbour notes and accidentals

- **Decision**:
  - Without an ornament accidental, the neighbour is `SmoMusic.getIntervalInKey(pitch, key, ±1)`, as today.
  - With one, the neighbour is the next letter up or down (octave adjusted), carrying that accidental. `n` gives a natural.
- **Rationale**: `getIntervalInKey` can return an enharmonic spelling, so adding an accidental to its result could change the wrong letter. Stepping the letter directly is exact. Keeping today's helper when there is no accidental leaves today's sound unchanged.
- **Alternatives**: Applying the accidental after `getIntervalInKey`. This is wrong when that call respells the note.
- **Known limit**: accidentals written earlier in the measure are not considered, as today.

## D4. Ornament figures and quick-note lengths

- **Decision**: figures follow FR-007 and FR-011. `D` is the time left after the grace notes. The quick-note length is:
  - mordents: `min(D/4, 2048)`, as today;
  - turns and compound ornaments: `min(D/8, 2048)`, as today's turn.
  - The trill keeps today's speeding-up alternation, cut off at the time it is given.
  - The last M of a figure gets what is left.
  - A figure that ends in a trill (prallup, pralldown) gives the trill `D` minus its ending.
- **Rationale**: These lengths always fit: at most four quick notes of `D/8` each.
- **Guard (FR-012)**: The quick-note length is still capped at `D / (number of quick notes)`.
- **Two ornaments on one note**: the first found in this order plays: mordents, turns, trill, then prallprall and lineprall.

## D5. Delayed

- **Decision**: For `offset === 'after'` on an ornament:
  - **mordents, turns, upmordent and downmordent**: M holds for `D` minus the quick notes, which keep the length D4 gives them. The quick notes come at the end, and the figure's last M is a quick note too.
  - **trill, upprall, prallup and pralldown**: M holds for `D/2`. The figure is played over the other `D/2`, with quick notes at the length worked out from the full `D`.
  - **prallprall and lineprall**: these have no Delayed in the dialog. If one is set in a file, it acts as for mordents.
- **Rationale**: The 2026-12-05 decision ("ornament at the end").

## D6. Chords

- **Decision**:
  - Only the highest pitch (by `smoPitchToInt`) is ornamented.
  - The first played note of the ornament (after the grace notes) carries `holdPitches`, holding the other pitches.
  - Grace notes are not affected.
- **Rationale**: The 2026-12-05 decision. It also fixes chord trills, which today play one pitch after another.

## D7. Holding pitches in the player

- **Decision**: In `getNoteSoundData`, a played note with `holdPitches` adds a second `OscAudioData`. It has those pitches, the same `delay`, and a duration that runs to the end of the note. `delay` advances only by the played note's own duration.
- **Rationale**: The oscillators already take a `delay` and a `duration`. Nothing else in the player changes.

## D8. Holding pitches in MIDI export

- **Decision**: Before the played note that carries `holdPitches`, send a `NoteOnEvent` with no delay for each held pitch. After the note's last played note, send a `NoteOffEvent` with `delta: 0` for each held pitch.
- **Rationale**: Notes with an explicit start tick are merged into the track at the end of the build, which is fragile and only adds work. Note-on and note-off events in order are exact.
- **Alternatives**: `NoteEvent` with `startTick`. Rejected for the reasons above.

## D9. Checking that old scores play the same

- **Decision**: a one-off script, not committed, writes the played notes of every library and reference score: once on `main` and once on the branch. For scores with no grace notes and no affected ornaments, the two must match.
  - The committed suite checks that every library score works out its played notes without errors.
  - It also checks that no played note, or held pitch, runs past its note's length.
- **Rationale**: SC-003. The old code is not kept, so the comparison has to be with `main`.

## D10. Demos

- **Decision**:
  - Export `PopulateAudioData` from the library.
  - Add a QUnit check named 'ornament playback'. It builds the ornament demo score and checks the played notes of its turn and trill, including their accidentals.
  - The check is skipped when the library is the published 2.0.5, which has neither the export nor the behaviour.
  - No new pictures, since playback draws nothing.
- **Rationale**: Run conventions: a Demos check that runs only locally.
