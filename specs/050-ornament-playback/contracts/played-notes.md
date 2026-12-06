# Contract: played notes for grace notes and ornaments

`PopulateAudioData(score, roadmap)` fills `note.audioData.playedNotes` for every note. Library users can now import it (`Smo.PopulateAudioData`). This is the contract its consumers can rely on.

**Notation**
- Lengths are in SMO ticks. A quarter note is 4096.
- `D` is the note's sounding length, less its grace notes.
- `q` is the quick-note length.

## Grace notes (on a note that is not a rest)

| Case | Grace note lengths | Main note |
|---|---|---|
| Not all slashed | Together `tickCount / 2`, shared in proportion to each grace note's value | Gets the rest |
| All slashed | Each a quarter of its value; together at most `tickCount / 4` | Gets the rest |

- Grace notes come first, in written order, with `durationPct` 0.9.
- A grace chord is one played note.

## Ornament figures (on the top pitch; other pitches in `holdPitches` of the first ornament note)

| Ornament | Figure (the last M holds unless marked) | q |
|---|---|---|
| mordent | M U M | min(D/4, 2048) |
| mordent_inverted | M L M | min(D/4, 2048) |
| turn | U M L M | min(D/8, 2048) |
| turn_inverted | L M U M | min(D/8, 2048) |
| tr | M U M U ... to the end | 1024, speeding up to 512 |
| prallprall | M U M U M | min(D/8, 2048) |
| lineprall | U (2q) M U M | min(D/8, 2048) |
| upprall | L M, then trill to the end | min(D/8, 2048) |
| upmordent | L M U M | min(D/8, 2048) |
| downmordent | U M L M | min(D/8, 2048) |
| prallup | trill, then L M U M (the last M a quick note) | min(D/8, 2048) |
| pralldown | trill, then U M L M (the last M a quick note) | min(D/8, 2048) |

- **U and L**: the next scale step in the key. When the ornament has an accidental above or below, it is the next letter with that accidental instead.
- **Delayed** (offset `after`):
  - For trill, upprall, prallup and pralldown: M for D/2, then the figure in the other D/2.
  - For every other ornament: M, then the figure's quick notes at the end of the note, the last M among them.
- **Articulations**: a note with staccato, tenuto or marcato plays no ornament, as today. Its grace notes still play.

## Consumers

- **Score player.** Each `holdPitches` pitch gets an oscillator. It starts with its played note and lasts to the end of the note.
- **MIDI export.** Each `holdPitches` pitch gets a note-on just before its played note and a note-off just after the note's last played note.
