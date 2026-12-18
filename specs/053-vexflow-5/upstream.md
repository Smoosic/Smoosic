# Bridges waiting for VexFlow

Smoosic installs the released `vexflow` package (5.12.0). Where Smoosic needs behaviour that VexFlow 5 doesn't have, a bridge in `src/common/vex.ts` provides it. Each bridge is listed here, with the VexFlow change that would replace it and what to remove once a release has that change (FR-018, SC-007).

| Bridge | What it does | VexFlow change | Status | When the release has it |
|---|---|---|---|---|
| `SmoVexAnnotation`, `setAnnotationReportWidth` | Leaves an annotation's width out of note spacing (Smoosic's annotations, which are off by default; lyrics keep their width), as vexflow_smoosic's `Annotation.setReportWidth` did. | `Annotation.setReportWidth` / `getReportWidth`, honored by `Annotation.format`: branch [annotation-report-width](https://github.com/Smoosic/vex5_smoosic/tree/annotation-report-width) | PR [vexflow/vexflow#492](https://github.com/vexflow/vexflow/pull/492), opened 2026-12-18. | Call `setReportWidth(false)` directly, and remove `SmoVexAnnotation` and `createAnnotation`. |
| `SmoVexPedalMarking` | Draws a pedal whose depress text is wider than the gap to the next note, instead of throwing. | `drawBracketed` checks note order against note positions only: branch [pedal-text-overlap](https://github.com/Smoosic/vex5_smoosic/tree/pedal-text-overlap) | PR [vexflow/vexflow#493](https://github.com/vexflow/vexflow/pull/493), opened 2026-12-18. | Use `VF.PedalMarking`, and remove `SmoVexPedalMarking`. |
| `SmoVexVolta` | Draws an ending with Smoosic's offset from the end of the stave (`-xOffsetEnd`), which vexflow_smoosic's `Volta.draw(stave, x)` took. | None proposed: the offset is Smoosic's own convention. | Stays in Smoosic. | |
| `noPointerRect` in `createStaveNote` and `getVexTuplets` | Turns off the transparent mouse rectangles VexFlow 5 draws over notes and tuplets. Smoosic does its own hit-testing, and the rectangles cover grace notes. | A public way to turn pointer rectangles off globally (`Metrics` isn't exported). Not proposed yet. | Stays in Smoosic. | |
| `renderVibratoLine` | The wavy vibrato line vexflow_smoosic drew with `Vibrato.renderVibrato`. VexFlow 5 draws vibrato with glyphs. | None: Smoosic owns this small helper. | Stays in Smoosic. | |
| `glyphWidths.ts` | Glyph widths for layout estimates in Node, from vexflow_smoosic 4.2.17's outline data. | None: VexFlow 5 measures glyphs with a canvas. | Stays in Smoosic. | |
| `SmoVexChordSymbol`, `createChordSymbol` | Draws chord symbols in the score's chord font (Roboto Slab), with glyphs and superscripts sized as VexFlow 4 drew them. VexFlow 5 draws chord glyphs at the text size and shrinks superscripts more. | None proposed: this matches the look of VexFlow 4 pictures, a Smoosic preference. | Stays in Smoosic. | |
| `SmoVexOrnament` | Keeps VexFlow 4's 8px clearance above an up stem, where VexFlow 5 sets the ornament on the beam. | Possibly: VexFlow 5 leaves no clearance above a beamed stem. Not proposed yet. | Stays in Smoosic. | |
| `SmoVexStaveTie`, `createTie` | Gives every tie the box of the curves it draws, so a selected tie is outlined where it is. VexFlow 5's `StaveTie.getBoundingBox` works one out only for a laissez vibrer tie; other ties get an empty box at (0, 0). | `StaveTie.getBoundingBox` returns the route parts for every tie: branch [stavetie-bounding-box](https://github.com/Smoosic/vex5_smoosic/tree/stavetie-bounding-box) | PR [vexflow/vexflow#494](https://github.com/vexflow/vexflow/pull/494), opened 2026-12-18. | Use `VF.StaveTie`, and remove `SmoVexStaveTie`. |

## Checks on the branches

The three branches were tested with the fork's QUnit suite (`grunt clean:build webpack:debug build:esm qunit`, in Chromium):
- 2045 tests ran (2044 on `upstream/main`), and each branch's new test passed: `Annotation > reportWidth`, `PedalMarking > textWiderThanNoteGap`, `StaveTie > Bounding box follows the drawn curves`.
- `TabNote > Fret size and string clearance` failed twice on each branch, and in the same way on unchanged `upstream/main`. It measures text ink in this machine's browser, so it's environmental.
- `tsc` and `eslint` are clean on the changed files.
