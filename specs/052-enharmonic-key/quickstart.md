# Quickstart: validating the enharmonic key choice

## Prerequisites

Sibling checkouts of `../SmoSchema` (on the matching branch), `../SmoScores` and `../Demos`. Run `npm install` in Smoosic.

## Unit checks (Smoosic)

```sh
npm run test:enharmonic-key     # new suite
npm run test:schema-features    # feature score with an instrument in enharmonic key, strict schema
npm run test:schema-library     # library scores still validate
npx tsc --noEmit -p .
npm run build
```

What `test:enharmonic-key` checks:
- **Naming:** the table in [contracts/key-naming.md](contracts/key-naming.md), and the round trip for every key, offsets −12 to 24, and both flags.
- **Default and flag** (spec US1 and US2):
  - a Bb clarinet staff in concert B reads in C# (sharps), and in Db (flats) with the flag;
  - concert Ab with −2 reads in Gb, and in F# with the flag;
  - concert Gb on an untransposed staff stays Gb.
- **Persistence** (US3), with the flag on: the part key and note spellings survive:
  - saving and loading;
  - undoing a note edit;
  - pasting;
  - adding a measure;
  - a key change to another key on a pair;
  - an instrument change and its undo;
  - the concert/transposed switch both ways;
  - a horn (+7) in concert Gb, whose concert key stays Gb after each step.
- **MusicXML** (US4):
  - a Bb part written in Db imports in Db with the flag on, and in C# with it off;
  - 5 and 6 flats import as Db and Gb;
  - export writes −5 for Db.

## Demos (against the local Smoosic)

```sh
npm run test:demos
```

Expected:
- every existing check passes, and no picture changes;
- the new dialog check sets the Instrument dialog's enharmonic key toggle, and reads `enharmonicKey === true`;
- the new logic check finds a Bb part in concert B reading in C#, then in Db after the setting is turned on, then in C# again after undo.

Both new checks are skipped against the published Smoosic. Restore `Demos/build` afterwards.

## Manual

1. In the app, make a score in concert B and add a Bb clarinet part: the part shows C#.
2. Open Instrument Properties, turn on "Enharmonic key": the part shows Db, with its notes in flats.
3. Undo: it shows C# again.
