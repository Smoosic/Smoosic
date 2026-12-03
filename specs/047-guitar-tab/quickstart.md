# Quickstart: checking the guitar tab feature

Prerequisites: Smoosic, SmoSchema and Demos checked out side by side, each on `guitar-tab`, with `npm install` run in each.

## Unit and schema checks (Smoosic)

```sh
npx tsc --noEmit
npm run test:guitar-tab        # new: save/load, undo, copy/paste, menu visibility
npm run test:schema-features   # the every-feature score, now with fret text, bends, vibrato, hidden stave
npm run test:schema-default
npm run test:schema-library    # existing library scores are unchanged
```

Expected: every check passes.

## Schema (SmoSchema)

```sh
npm test   # the sample, lenient and strict
```

## Drawing (Demos, against this checkout)

```sh
npm run test:demos   # in Smoosic; runs Demos check:local
```

Expected: all existing pictures unchanged; the new `guitarTabDemo` picture matches its new baseline; the new dialogs open and close in the dialog checks.

## By hand

1. Open the app and add a Guitar Tablature stave (Parts menu).
2. Select two adjacent notes, then Lines → Tab tie → Hammer-on: an "H" curve joins the tab notes.
3. Select a chord, then Notes → Fret text, and set "x" for the first pitch: the tab shows "x".
4. Notes → Bend, add Up "Full": the tab note shows the bend.
5. Lines → Vibrato: a wavy line above the stave and above the tab.
6. Parts → Guitar Tablature → Hide music stave: the music stave turns faint; File → Print shows only the tab.
