# Quickstart: checking the move to VexFlow 5

Run these on the `vex5` branch of Smoosic, with Demos and the fork cloned next to it (`../Demos`, `../vex5_smoosic`).

## 1. Build and unit tests

```sh
npm install
npx tsc --noEmit -p .
npm run build
# every unit suite, including the new one:
npm run test:vex5-names
```

**Expected:**
- No type errors, and the build compiles.
- Every unit suite passes with no change to its expected numbers. The layout estimates use the glyph width table (research D3).
- `test:vex5-names` finds no VexFlow 4 names, and no `vexflow` import outside `vex.ts`.

## 2. Fonts

Open `release/html/smoosic.html` from the local server.

| Step | Expected |
|---|---|
| Open a library score | It draws in Bravura. The network tab shows `bravura.woff2` and `academico.woff2` served from `styles/fonts/vexflow/`, and nothing from a CDN. |
| Change the music font to Leland | It draws again in Leland after `leland.woff2` loads. |
| Change the font to Gonville, then quickly to Petaluma | It ends drawn in Petaluma. |
| Block `petaluma.woff2` in dev tools and choose Petaluma | It draws in Bravura and a message is shown. Saving keeps `engravingFont: "Petaluma"`. |

## 3. Selection and cursor

In a score with lyrics, chord symbols, grace notes, a slur, a hairpin and tab:

| Step | Expected |
|---|---|
| Click each note | That note is selected. The outline is within a staff space of the notehead, stem and accidentals, and doesn't reach the lyrics. |
| Click a lyric, then a chord symbol | Each one is selected and its editor opens over it. |
| Drag an annotation, then click it | It is outlined where it was dropped. |
| Arrow through the score, and play it | The outline and the playback cursor follow the notes. |
| Turn on layout debug | `boxFallbacks` is empty. |

## 4. Demos

```sh
npm run test:demos    # against this local Smoosic
```

**Expected:**
- The pages, logic (including the new selection and library checks) and dialog checks pass.
- Changed pictures are listed. Each one is reviewed on its side-by-side page before its baseline is replaced (FR-020).
- Restore `Demos/build` afterwards.

## 5. Timing

Open `BachCantataBMV68` 5 times on `main` and 5 times on `vex5`, and note the time until it can be edited. The median on `vex5` is within 10% of `main` (SC-006).

## 6. Upstream

`specs/053-vexflow-5/upstream.md` lists every bridge that is waiting for an upstream VexFlow release, with its PR link. `package.json` depends on a released `vexflow`, not on the fork (SC-007).
