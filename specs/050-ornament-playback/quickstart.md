# Quickstart: checking ornament and grace note playback

## Unit checks (Smoosic)

```sh
npm run test:ornament-playback
```

**Expected**: every check passes. The suite builds small scores and checks the played notes of each example in [spec.md](spec.md):

- grace notes, plain and slashed;
- each mordent and turn, with and without accidentals, and Delayed;
- trills on single notes and chords;
- each compound ornament.

It also exports the scores to MIDI and reads them back, checking the held chord pitches and the note order. Finally, it works out the played notes of every library score and checks that none runs past its note.

The other suites must still pass, and `npx tsc --noEmit` must be clean.

## Old scores (one-off)

1. Run the comparison script on `main` and on `ornament-playback`. It writes the played notes of every library and reference score.
2. Compare the two outputs. Scores with no grace notes and no affected ornaments must be identical.

## In the application

1. `npm run build`, then open the editor.
2. Add a turn to a note, set Accidental below to Sharp, and play it. The lower note is raised.
3. Add a grace note before a quarter note and play it. The grace note is heard on the beat.
4. Add a trill to a chord and play it. The top note trills while the others hold.

## Demos

Run `npm run test:demos` in Demos after `npm run build` in Smoosic.

**Expected**:
- The logic page includes 'ornament playback', which passes.
- All other checks pass as before, and no picture changes.
- Restore `Demos/build` afterwards.
