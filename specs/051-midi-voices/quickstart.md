# Quickstart: checking MIDI import with several voices

## Unit checks

```sh
npm run test:midi-voices
```

The suite builds small MIDI files in memory and imports them with the default 16th quantize, unless a check says otherwise. It covers:

- A whole note under four quarter notes: two voices, each with its own rhythm (US1).
- Five parts at once: four voices, and the other four are unchanged (US1).
- A bass line over three measures, a note tied over a bar line, a measure where a voice rests, and a triplet in voice 2 (US2).
- A legato line with 64th overlaps and a rolled chord: one voice (US3). The same file with an 8th quantize.
- The three sample files in `../SmoScores/miditest`, when SmoScores is checked out beside Smoosic: the same notes as before, with keytime in 6/8.

Every check also tests that each voice in each measure adds up to the measure.

## All unit suites and the build

```sh
npx tsc --noEmit -p .
npm run build
```

Run every `test:*` script in package.json except `test:demos`.

## Old imports

Use the scratch comparison: library scores exported to MIDI on `main`, imported with the code before and after the voice change. Every track whose notes never overlap must import the same.

## Demos

```sh
npm run test:demos
```

- logic.html has a new 'midi voices' check, which passes.
- No picture changes.
- Restore `Demos/build` afterwards.

## By hand

1. In the application, choose File, Import, and load a MIDI file of piano music.
2. A held bass note under moving notes shows as a second voice (stems down), not as a short chord.
