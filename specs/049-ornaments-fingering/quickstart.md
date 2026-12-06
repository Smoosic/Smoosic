# Quickstart: checking the feature

## Unit and schema suites (Smoosic)

```sh
npx tsc --noEmit -p .
npm run test:ornaments-fingering     # new suite
npm run test:schema-features         # strict feature score with the new markings
npm run test:schema-default
npm run test:schema-library          # every library score still validates and round-trips
```

Expected: all checks pass.

## Schema (SmoSchema)

```sh
npm test
```

Expected: the samples validate, and the version is 2.3.0.

## Demos

```sh
npm run types && npm run build       # in Smoosic
npm run test:demos                   # in Smoosic; restore Demos/build afterwards
```

Expected: every page loads, the new ornament and fingering demo matches its picture, the existing pictures are unchanged, and the Fingering and Ornaments dialog checks pass.

## By hand

1. Add a trill to a note; in Notes > Ornaments choose a sharp above. A small sharp appears above the trill. Tick Delayed: the trill moves after the note. Cancel: both are undone.
2. Make a C-E-G chord; open Notes > Fingering; set 1, 3, 5; OK. The numbers are stacked above the chord. Add a pitch below with the interval keys: the numbers stay on C, E and G.
3. Set string 3, position below, on one pitch: a circled 3 below the note.
4. Save, reload: everything is as it was. Undo each step: gone.
