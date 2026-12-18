# Research: Move to VexFlow 5

Findings from VexFlow 5.12.0 (the fork `Smoosic/vex5_smoosic` at tag 5.12.0, cloned at `../vex5_smoosic`) compared with vexflow_smoosic 4.2.17 and Smoosic `main`.

## D1. Package and entry point

- **Decision:** install `vexflow@5.12.0` and import `vexflow/core`, the entry with no fonts built in. Remove `vexflow_smoosic` from the `vex5` branch's dependencies.
- **Rationale:**
  - The default `vexflow` entry has Bravura, Gonville, Petaluma, Petaluma Script and Academico built in as base64. That adds about 0.8 MB to every Smoosic bundle, and it still doesn't include Leland, which it fetches from a CDN.
  - `vexflow/core` lets Smoosic load only the score's font, from its own files (D2).
- **Type resolution:** Smoosic's `tsconfig.json` and `tests/tsconfig.json` use `moduleResolution: node`, which ignores the `exports` map. So `vexflow/core` gets a `paths` entry pointing at `vexflow/build/types/entry/vexflow-core.d.ts`. At runtime, webpack 5 and Node's `require` both honor `exports`. Switching to `moduleResolution: bundler` was rejected, because it changes how every other import resolves.
- **Alternatives:**
  - the default `vexflow` entry: rejected because of its size and the CDN fetch for Leland;
  - `vexflow/bravura`: only one font.

## D2. Music fonts are served by Smoosic and loaded before drawing

- **Decision:**
  - Add `@vexflow-fonts/bravura`, `gonville`, `petaluma`, `leland` and `academico` as dev dependencies.
  - The build copies their `.woff2` files to `release/styles/fonts/vexflow/`.
  - Before a score is drawn, and when its music font changes, Smoosic loads that font and Academico with `VexFlow.Font.load(name, url)` and waits for both. Then it calls `VexFlow.setFonts(musicFont, 'Academico')`.
  - A new `loadMusicFont(name)` in `vex.ts` replaces `setFontStack`. It returns a promise and remembers which fonts are already loaded.
- **Failure:**
  - If a load fails, or the font name isn't one of the 4, Smoosic loads Bravura and shows a message through the existing message channel.
  - `score.engravingFont` isn't changed.
- **Rationale:**
  - The spec requires the fonts to come from Smoosic's own files, so Smoosic works offline.
  - The fonts are on npm under OFL-1.1. Gonville has its own licence, kept next to the files.
  - Loading on demand downloads only the font the score uses.
- **Font changes in a row:** each change waits for its own load. Drawing starts only when the font that was asked for last has loaded, so a late-finishing earlier load can't win. This follows the render queue in `renderState.ts`.
- **Alternatives:**
  - the CDN, which is VexFlow's default: rejected by the spec;
  - CSS `@font-face` only: VexFlow 5 also needs `setFonts`, and CSS gives no promise to wait on.

## D3. Glyph widths for layout estimates come from a fixed table

- **What's used today:** `getGlyphWidth` in `vex.ts` (used by `glyphDimensions.ts`, and through it by `formatter.ts`, `vxMeasure.ts` and `vxSystem.ts`) reads `VF.Glyph.MUSIC_FONT_STACK` outline data. VexFlow 5 has no outline data; it measures glyphs as text with a canvas, which Node doesn't have.
- **Decision:**
  - A generated file, `src/common/glyphWidths.ts`, holds the width of each glyph Smoosic estimates with, for each of the 4 fonts. That's about 14 layout glyphs plus the chord symbol glyphs (D5).
  - The widths are worked out from vexflow_smoosic 4.2.17's `*_glyphs.ts` data with today's formula, `(x_max - x_min) * glyphPixels()`.
  - A script in `tools/` regenerates the file. The file's header says where the numbers come from.
- **Rationale:**
  - Layout estimates keep exactly today's numbers, so the `layoutSnapshot` and other unit suites don't change, and they still run in Node with no canvas.
  - The fonts are the same SMuFL fonts, so the widths still describe what is drawn.
- **Alternative:** measuring with the canvas at run time. Rejected, because Node tests have no canvas and estimates would differ between Node and the browser.

## D4. Text measuring stays in Smoosic's TextFormatter

- **Finding:**
  - `src/common/textformatter.ts` already does all text measuring from Smoosic's own metrics files in `src/styles/font_metrics`.
  - It uses only `VF.Font.isBold`, `isItalic`, `convertSizeToPointValue`, `scaleToPxFrom`, `FontWeight` and `FontStyle`. All of these still exist in VexFlow 5's `Font`.
- **Decision:**
  - `TextFormatter` is unchanged apart from its imports.
  - `VexTextMetrics` (the alias of VexFlow 4's `TextFormatter`) goes from `vex.ts`. Its users switch to Smoosic's `TextFormatter`. The only one is the rehearsal mark box in `vxSystem.ts`, which switches to `StaveSection.getBoundingBox()` instead (D7).
  - The library keeps exporting `TextFormatter` (FR-014).
- **Rationale:** it already works without VexFlow's formatter, and it doesn't need a canvas, so Node tests keep working.

## D5. Chord symbols, dynamics and glyph notes

- **Chord symbols:** `ChordSymbol.metrics` and `engravingFontResolution` are gone.
  - `getChordSymbolMetricsForGlyph` (`vex.ts`) and the three uses in `textRender.ts` read chord glyph sizes from the D3 table instead, which has entries for the `csym*` glyphs and the accidentals.
  - `ChordSymbolGlyphs` maps to VexFlow 5 glyph code points through `VF.Glyphs`, as the comments in `vex.ts` already describe ("Vex5 expects the unicode identifier").
- **Dynamics:**
  - `renderDynamics` draws with a VexFlow 5 `Element`: `setText(VF.Glyphs[...])`, the music font at the given size, then `renderText(ctx, x, y)`.
  - The width and height come from that element's measured text. This follows the commented-out VexFlow 5 version already in `vex.ts`.
  - It only runs in the browser.
- **Glyph notes:** `getSlashGlyph` and `getRepeatBar` become `new VF.GlyphNote(VF.Glyphs.repeatBarSlash, ...)` and `new VF.GlyphNote(VF.Glyphs.repeat1Bar, ...)`.

## D6. Renamed identifiers

- **Finding:** the trial type-check (51 errors) found the typed renames. A search of `src` for VexFlow 4 option and property names found the untyped ones.
- **Names to rename:**
  - `render_options`, `stem_direction`, `auto_stem`, `num_notes`, `notes_occupied`, `num_beats`, `beat_value`;
  - `first_note`, `last_note`, `first_indices`, `last_indices` (VexFlow 5: `firstIndexes`, `lastIndexes`);
  - `spacing_between_lines_px`, `space_above_staff_ln`, `num_lines`, `y_shift`, `x_shift`, `line_shift`, `left_shift_px`, `right_shift_px`;
  - `glyph_font_scale`, `number_of_measures`, `canonical_notes`, `draw_stem`, `draw_stem_through_stave` (`cps` keeps its name);
  - `mordent_inverted`, `turn_inverted`;
  - the vibrato options, which stay Smoosic's own (D7).
- **Not VexFlow names, so left alone:** `bracketed`, `ratioed`, `position_end` and `resolution` are Smoosic's own properties. Some of them are saved (FR-017).
- **Decision:**
  - Rename each one to VexFlow 5's camelCase.
  - Add a unit suite, `test:vex5-names`, that scans `src/common/vex.ts`, `src/render/vex` and `src/render/sui` for the VexFlow 4 names, and fails if one comes back.
- **Rationale:** the type-checker can't see names used through `any`, and those fail silently at run time (an option that is ignored).

## D7. Calls that exist only in vexflow_smoosic

| Call | VexFlow 5 | Decision |
|---|---|---|
| `Annotation.setReportWidth(false)`: the width is left out of note spacing | `Annotation.format` always uses `getWidth()`, and `computeX()` also uses `getWidth()` to centre the text | **Upstream PR** to vexflow/vexflow adding `setReportWidth`, which `format` honors. Until it's released, Smoosic's subclass `SmoVexAnnotation` overrides `getWidth()` to return 0 when the width is off, and `computeX()` to centre with the measured width. Remove the subclass once a release has the PR. |
| `Vibrato.renderVibrato(ctx, x, y, opts)`, a static wavy-line helper | gone; `Vibrato` draws glyphs | Copy the helper into `vex.ts` as `renderVibratoLine`. It only draws a path, so Smoosic owns it. |
| `StaveSection.TEXT_FONT` with `VexTextMetrics`, for the rehearsal mark box | gone; `StaveSection.getBoundingBox()` exists | Use the drawn `StaveSection`'s `getBoundingBox()`, plus the page offset (D8). |
| `tabNote.glyphProps.dot_shiftY` | dots on tab notes are placed by `Dot.format` | Drop the explicit shift. If the tab dot lands in the wrong place, make an upstream PR, with a local `setDotShiftY` call meanwhile. Checked with the guitar tab Demos picture. |
| `new VF.Bend('', false, phrase)` | `new VF.Bend(phrase)` | Change the call. |
| `volta.draw(stave, x)` | `draw()`, using `setStave` and `setX` | `volta.setStave(stave)`, then set the x, then `draw()`. |
| `SmoVexOrnament` uses `checkAttachedNote`, `getPosition`, `checkIndex`, `getXShift`, `setDelayed` and the accidental setters | all still exist | The errors in the trial came from the failed `Vex` import. Recheck once imports are fixed. Keep the subclass. |

## D8. Bounding boxes from VexFlow (#58)

- **Decision:**
  - A new `vexBox(element, context)` in `vex.ts` turns `element.getBoundingBox()` into Smoosic's absolute `SvgBox`, adding the page offset the way `SvgPageMap.offsetBbox` does. It returns `null` if the element has no box or throws.
  - Smoosic keeps the VexFlow objects it draws, so it can ask them later:
    - notes: `vxMeasure.noteToVexMap`, as today;
    - grace notes: by id;
    - lyrics, annotations and chord symbols: the VexFlow modifier, kept on the `VxNote` by the SMO modifier id;
    - staff modifiers: the VexFlow objects, kept next to `modifier.element` when `renderModifier` draws them;
    - measures: `vxMeasure.stave` and its voice.
- **Where the boxes are used:**
  - `SvgHelpers.updateArtifactBox` (mapper) and `ScoreRender.measureRenderedElements` ask for `vexBox` first.
  - If it gives `null`, they fall back to `offsetBbox` and add an entry to a `boxFallbacks` list in the layout debug output (FR-008).
- **Things drawn and then moved:** after `vexBox`, the existing adjustments still apply:
  - the annotation `translateX` and `translateY` shift in the mapper;
  - the `slurOffset` shift for slurs, now applied to the box as well as the drawn element.
- **The measure box:**
  - It is the stave's box (`stave.getBoundingBox()`, widened left by `padLeft`, as the invisible padding rectangle does today).
  - It's merged with each note's full box and the boxes of the measure's drawn modifiers, which matches today's measured group.
  - This box feeds layout, so its numbers change, and that is part of what the picture review accepts.
- **Smoosic-drawn text** keeps SVG measuring (FR-009): score text, text groups and measure text, in `textRender.ts` and `vxMeasure.ts`.

## D9. What a note's box covers

- **Finding:**
  - VexFlow 5's `StaveNote.getBoundingBox(includeModifiers = true)` merges the noteheads, stem, flag and every modifier, lyrics and chord symbols included.
  - Today's measured box covers everything in the note's SVG group, which also includes the modifiers.
- **Decision:**
  - A note's box is `getBoundingBox(false)`, merged with each modifier's box except `Annotation` and `ChordSymbol`. These have their own boxes and editors.
  - Grace notes and tab notes work the same way.
- **Rationale:**
  - SC-004 limits the outline to one staff space beyond the note.
  - A lyric two lines below would break that and make clicking a lyric select the note.
  - This is a small, intended change to the outline. It's checked in the Demos selection check.

## D10. SMO classes stop importing VexFlow

- **`src/smo/data/tuplet.ts`:** imports `tuplets` from VexFlow's test build. The import is unused, so delete it.
- **`src/smo/data/note.ts` and `noteModifiers.ts`:** import `Note` and `GraceNote` only for types of display-only fields. Change those fields to a small Smoosic interface in `src/smo/data/common.ts`, holding only the members the render code reads, or to `unknown` where nothing reads them. Then cast in the render layer.
- **`src/render/sui/NoteEntryCaret.ts`:** this is render code, so it imports VexFlow types through `common/vex.ts`.
- **Rationale:** constitution principle 4, and FR-016.

## D11. Upstream and fork process

- **Changes go upstream first.** VexFlow changes go on branches of `Smoosic/vex5_smoosic`, made from `upstream/main`, with PRs to vexflow/vexflow.
- **Follow upstream's AGENTS.md:**
  - comments start with "Beep Boop. I'm a bot.";
  - file headers and comments on declarations;
  - screenshots on the issue, not in the commit.
- **Before opening an upstream PR,** confirm with the maintainer, because it is posted to a third-party project.
- **While a change is waiting,** Smoosic uses a local bridge (D7) rather than installing the fork. So the branch installs a released upstream VexFlow at all times (SC-007).
- **Recording waiting changes:** each bridge waiting for an upstream release is listed in `specs/053-vexflow-5/upstream.md` with its PR link.

## D12. Pictures, checks and timing

- **Picture review:**
  - Run `test:demos` against the branch.
  - For each changed picture, make a side-by-side page, old picture beside new, with the differences marked.
  - The maintainer reviews each one, and its baseline is replaced only after approval (FR-020).
  - Pictures are checked in all 4 fonts by drawing the picture scores in each font. The new font baselines are extra pictures.
- **Selection check:** a new Demos logic check draws a test score in each font, then:
  - clicks the middle of each note, grace note, lyric, chord symbol and staff modifier, and checks what is selected (SC-003);
  - checks each note's outline against its drawn notehead and stem (SC-004).
- **Library scores:** a Demos check opens each of the 107 library scores in each font with no errors (SC-001). It runs locally only, because it is slow.
- **Timing:**
  - Time BachCantataBMV68, the largest library score, from load until it can be edited.
  - 5 runs on main and 5 on `vex5`, in the same browser; report the medians (SC-006).
- **Node tests:** no unit test draws with VexFlow (checked: no `tests/*.ts` creates a VexFlow renderer). The `layoutSnapshot` and formatter tests use the D3 table and `TextFormatter`, so no canvas package is needed.

## Timing (SC-006)

BachCantataBMV68, the largest library score, opened in the editor (Demos `demo.html`, Chromium). Each run is the time from reading the `.smz` file until the view's update and render promises resolve, when the score can be edited. One warm-up run, then 5 runs each, on 2026-12-18:

| Build | Runs (ms) | Median |
|---|---|---|
| `main` (vexflow_smoosic 4.2.17) | 429, 426, 414, 420, 418 | 420 |
| `vex5` (VexFlow 5.12.0) | 434, 441, 421, 414, 462 | 434 |

The VexFlow 5 build is about 3% slower, within the 10% the spec allows.
