# Quickstart: validating grace note editing

## Unit checks (Smoosic)

```sh
npx tsc --noEmit
npm run test:grace-notes        # new suite: grace note operations, beams, slurs, undo, copy/paste
npm run test:schema-features    # strict schema on the feature score (grace chord, dots, beam break, grace slurs)
npm run test:schema-library     # every library score still validates
npm run test:enum-migration     # enumerations still load from numbers and save as names
```

Expected: all pass.

## Schema (SmoSchema)

```sh
npm test
```

Expected: the sample validates, lenient and strict.

## In the application

1. Open a score, select a note, press Shift+G twice. The Grace Notes dialog opens with the second grace note selected.
2. Press `>` (dot), then `,` (halve): only the grace note's length changes.
3. Press Shift+3 (`#`): the grace note becomes a chord.
4. Press the left arrow: the first grace note is selected; the dialog's left arrow is disabled.
5. Press `x`: the beam breaks after the first grace note.
6. Press **Slur to note**: a slur runs from the first grace note to the note.
7. Press Escape: the dialog closes and the main note is selected.
8. Save and reload: everything above is kept; undo steps back through each change.

## Demos

```sh
npm run test:demos     # from Smoosic: Demos checks against the local build
```

Expected: existing pictures unchanged; the new grace note demo picture matches its baseline; the new grace note dialog check passes.
