# Contract: the VexFlow adapter (`src/common/vex.ts`)

`vex.ts` is the only Smoosic module that imports VexFlow (FR-016). The render code (`src/render/vex`, `src/render/sui`) uses VexFlow through it. These are the parts that are new or that change for VexFlow 5.

## Import

```ts
import { VexFlow as VF5, ... } from 'vexflow/core';
export const VexFlow = VF5;
```

- `tsconfig.json` and `tests/tsconfig.json` map `vexflow/core` to `node_modules/vexflow/build/types/entry/vexflow-core.d.ts` through `paths` (research D1).
- No file outside `vex.ts` imports from `vexflow`. The unit suite `test:vex5-names` also checks this.

## Fonts

```ts
/** Load a music font and Academico from Smoosic's own files, then make them VexFlow's fonts.
 *  Resolves when they're ready to draw with.  A font that fails to load, or that isn't one
 *  of the four, falls back to Bravura and calls onFallback once. */
export async function loadMusicFont(name: string, onFallback?: (name: string) => void): Promise<string>;
```

- **Replaces** `setFontStack(font)`.
- **Font URL:** `${fontBase}vexflow/<file>.woff2`, where `fontBase` is the styles path the application already uses for its fonts.
- **Return value:** the font actually used.
- **Calls in a row:** the latest call wins (data-model: font load state).
- **Callers:** `renderState.ts` (before the first render, and when the score's font changes) and `scoreViewOperations.setEngravingFontFamily`.

## Boxes

```ts
/** The box VexFlow gives for an element it drew, in Smoosic's absolute coordinates
 *  (the page offset added, as SvgPageMap.offsetBbox does).  null if VexFlow has no box. */
export function vexBox(element: unknown, context: SvgPage): SvgBox | null;

/** A note's box: noteheads, stem, flag, and every modifier except Annotation and ChordSymbol. */
export function vexNoteBox(note: Note, context: SvgPage): SvgBox | null;
```

- `vexBox` never throws. Any error from `getBoundingBox` returns `null`.
- If the result is `null`, the callers measure the SVG instead and add an entry to `boxFallbacks`.

## Glyphs and text

| Function | VexFlow 4 behaviour kept | VexFlow 5 implementation |
|---|---|---|
| `getGlyphWidth(glyph)` | the same width for the same glyph and font | the `glyphWidths` table for the current music font (research D3) |
| `getChordSymbolMetricsForGlyph(code)` | the same metrics shape (`width`, `height`, `yShift`) | the `glyphWidths` table and stored chord glyph heights |
| `renderDynamics(ctx, text, size, x, y)` | draws the dynamic, and returns `{ width, height }` | a VexFlow 5 `Element` with the music-font text (research D5) |
| `getSlashGlyph()`, `getRepeatBar()` | a whole-measure `GlyphNote` | `VF.Glyphs.repeatBarSlash`, `VF.Glyphs.repeat1Bar` |
| `renderVibratoLine(ctx, x, y, opts)` | the wavy line from vexflow_smoosic `Vibrato.renderVibrato` | copied into `vex.ts` (research D7) |
| `createAnnotation(text, font, reportWidth)` | an annotation whose width can be left out of spacing | `SmoVexAnnotation` until upstream has `setReportWidth`, then `VF.Annotation` (research D7) |

## Exports for library users

`src/application/exports.ts` keeps exporting `VexFlow` (now VexFlow 5) and `TextFormatter` (Smoosic's own). Library users who used VexFlow 4 names directly have to move to VexFlow 5 names. The change notes say so.
