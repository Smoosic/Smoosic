# Data Model: Move to VexFlow 5

Nothing that is saved changes (FR-017). The SMO schema is untouched. Everything below is display or runtime state.

## Saved data (unchanged)

| Entity | Field | Note |
|---|---|---|
| `SmoScore` | `engravingFont` | Still one of `Bravura`, `Gonville`, `Petaluma` or `Leland`. A value VexFlow 5 can't load is drawn in Bravura but kept as saved (FR-004). |
| `SmoSlur` and others | `position_end`, `bracketed`, `ratioed` | Smoosic's own names, not VexFlow's. They stay snake_case (research D6). |

## Display and runtime state

### Music font load state (`vex.ts`)

- `loadedFonts: Map<string, Promise<void>>`: one promise per font that has started loading, so each font is loaded once.
- `requestedFont: string`: the font asked for most recently. Drawing waits for this font only, so an earlier load that finishes late can't override it.
- **Transitions:**
  1. not loaded;
  2. loading;
  3. loaded, or failed;
  4. on failure, Bravura is loaded, and a message is shown once for each font that failed.

### Glyph width table (`src/common/glyphWidths.ts`, generated)

- `glyphTables[font]`: for each music font:
  - `resolution`: font units per em (1000 for all four);
  - `glyphs[name]`: `{ xMin, xMax, ha }`, in font units;
  - `chordSymbol`: VexFlow 4's chord symbol metrics, `global` and, for each glyph, `{ leftSideBearing, advanceWidth, yOffset, scale }`.
- **Fonts:** the 4 music fonts.
- **Glyphs:** the layout glyphs from `glyphDimensions.ts` (clefs, accidentals, flag, notehead, dot, `repeat1Bar`, `repeatBarSlash`, `timeSig4`), plus the chord symbol glyphs (`csym*` and the accidentals).
- **Gaps:** a glyph a font lacks comes from Bravura, as VexFlow 4's font stacks did. Gonville has no `repeat1Bar` or `csym*`, and Leland has only some `csym*`. No font has `tab`, so its hard-coded width in `glyphDimensions.ts` is used.
- **Use:** `vex.ts` turns `xMax - xMin` into pixels with VexFlow 4's formula, `96 * 30 / (resolution * 72)` per font unit. So today's estimates are unchanged (research D3).
- **Source:** vexflow_smoosic 4.2.17's `*_glyphs.ts` and `*_metrics.ts`, read by `tools/glyphWidths.js`.

### Links from SMO objects to the VexFlow objects that drew them

These are kept so the boxes can be asked for after drawing (research D8). They are never saved. They are cleared when the measure or system is drawn again.

| SMO object | Existing display field | New |
|---|---|---|
| `SmoNote` | `renderId`, `vexNote` (its type becomes a Smoosic interface, research D10) | none |
| `SmoGraceNote` | `renderId`, `vexGraceNote` (same) | none |
| lyrics, annotations, chord symbols (`SmoLyric`) | `element`, `logicalBox` | `VxNote` keeps a map from the modifier's attrs id to the VexFlow `Annotation` or `ChordSymbol` |
| staff modifiers (`StaffModifierBase`) | `element`, `logicalBox` | `VxSystem` keeps a map from the modifier's attrs id to its VexFlow objects (2 when the modifier is split over two systems) |
| `SmoMeasure` | `svg.element`, `svg.logicalBox` | from `vxMeasure.stave` and its voice, already kept |

### Box fallbacks (layout debug)

- `boxFallbacks: { kind: string, id: string }[]`: elements whose box had to be measured from the SVG because VexFlow gave none.
- Cleared at each full render.
- Shown with the layout debug output.
- The Demos selection check expects it to be empty for its test scores (SC-004).

## Validation rules

- An element box is either from `vexBox`, with the page offset added, or from the fallback. It is never left unset for a drawn element.
- A note box excludes `Annotation` and `ChordSymbol` modifiers (research D9).
- A measure box includes `padLeft`, as today.
