# Tasks: Move to VexFlow 5

**Input**: Design documents from `specs/053-vexflow-5/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/vex-adapter.md, quickstart.md

**Tests**: requested by the spec:
- a new unit suite, `test:vex5-names`;
- every existing unit suite, unchanged;
- new Demos checks: selection in each font, and opening the library scores;
- the picture review.

**Branches**: Smoosic `vex5`. Demos and `../vex5_smoosic` each get a branch `vex5`.

## Phase 1: Setup

- [X] T001 In package.json:
  - add `vexflow` 5.12.0 to dependencies;
  - add `@vexflow-fonts/bravura`, `gonville`, `petaluma`, `leland` and `academico` to devDependencies;
  - remove `vexflow_smoosic`;
  - run `npm install`.
- [X] T002 [P] In tsconfig.json and tests/tsconfig.json, add `baseUrl` (if missing) and `paths: { "vexflow/core": ["node_modules/vexflow/build/types/entry/vexflow-core.d.ts"] }` (research D1).
- [X] T003 [P] In build/build.js, copy the `.woff2` file of each `@vexflow-fonts` package, and Gonville's licence, to `release/styles/fonts/vexflow/` (research D2).
- [X] T004 [P] Create tests/vex5Names.ts, the `test:vex5-names` suite, and add it to package.json. It fails if:
  - any file in src/common/vex.ts, src/render/vex or src/render/sui uses a VexFlow 4 name from the research D6 list;
  - any file other than src/common/vex.ts imports from `vexflow` or `vexflow_smoosic`.

## Phase 2: Foundational (blocks every story)

- [X] T005 In src/common/vex.ts, import from `vexflow/core` (`VexFlow` as the namespace), and export `VexFlow` from it. Remove `TextFormatter as VexTextFormatter` and the `VexTextMetrics` export (research D4).
- [X] T006 In src/smo/data/tuplet.ts, delete the unused import from VexFlow's test build. In src/smo/data/note.ts and src/smo/data/noteModifiers.ts:
  - remove the VexFlow imports;
  - give `vexNote` and `vexGraceNote` a type from a small display-only interface in src/smo/data/common.ts, or `unknown` (research D10).
- [X] T007 In src/render/sui/NoteEntryCaret.ts and src/render/sui/scoreRender.ts, get the VexFlow note types from src/common/vex.ts, and cast `vexNote`/`vexGraceNote` where they're read.
- [X] T008 Rename the VexFlow 4 identifiers to VexFlow 5 camelCase (research D6) in:
  - src/common/vex.ts;
  - src/render/vex/vxMeasure.ts, vxNote.ts, vxSystem.ts.

  This includes `render_options`, `stem_direction`, `auto_stem`, `num_notes`, `notes_occupied`, `num_beats`, `beat_value`, `first_note`/`last_note`/`first_indices`/`last_indices`, `spacing_between_lines_px`, `space_above_staff_ln`, `num_lines`, `y_shift`, `x_shift`, `line_shift`, `left_shift_px`, `right_shift_px`, `glyph_font_scale`, `number_of_measures`, `canonical_notes`, `draw_stem`, `draw_stem_through_stave`, `mordent_inverted` and `turn_inverted` (`cps` keeps its name). Leave Smoosic's own `bracketed`, `ratioed`, `position_end` and `resolution` alone.
- [X] T009 Fix the remaining type errors (`npx tsc --noEmit -p .`) without `any` casts where a VexFlow 5 type exists. Stub the calls that later phases replace (Glyph, setMusicFont, ChordSymbol metrics, renderVibrato, setReportWidth, StaveSection.TEXT_FONT, Bend, Volta), each with a `// vex5: T0nn` comment naming the task that finishes it.
- [X] T010 Run every unit suite and `test:vex5-names`. All of them must pass with no change to expected numbers. The layout estimates may use the old widths until T013. Commit "(#91)".

**Checkpoint**: Smoosic type-checks and its unit suites pass against VexFlow 5.

## Phase 3: User Story 1 - Scores draw with VexFlow 5 (P1)

**Goal**: any score draws in its music font, which is loaded first (FR-001 to FR-004).
**Independent test**: Demos `check:pages` passes. The quickstart font steps behave as listed.

- [ ] T011 [US1] In src/common/vex.ts, add `loadMusicFont(name, onFallback)` as specified in contracts/vex-adapter.md:
  - the font load state from data-model.md;
  - `VexFlow.Font.load` from `styles/fonts/vexflow/`;
  - `VexFlow.setFonts(name, 'Academico')`;
  - the Bravura fallback.

  Remove `setFontStack`.
- [ ] T012 [US1] Await `loadMusicFont(score.engravingFont)` before drawing:
  - before the first render in src/render/sui/renderState.ts;
  - in `setEngravingFontFamily` in src/render/sui/scoreViewOperations.ts.

  Show the fallback message through the existing message channel. Calls in a row are handled by the latest-wins rule.
- [X] T013 [P] [US1] Write tools/glyphWidths.js. It reads vexflow_smoosic 4.2.17's `*_glyphs.ts` data for Bravura, Gonville, Petaluma and Leland, from a temporary `npm pack vexflow_smoosic@4.2.17`. It writes src/common/glyphWidths.ts with `(x_max - x_min) * glyphPixels()` for:
  - the layout glyphs in glyphDimensions.ts;
  - the chord symbol glyphs, with the height and y shift chord symbols need.

  Add a header naming the source. Run it.
- [X] T014 [US1] In src/common/vex.ts, make `getGlyphWidth` and `glyphPixels` read the table for the current music font, and remove the `VF.Glyph` use. Rerun the unit suites, which must show the same numbers as before (research D3).
- [ ] T015 [US1] (written in Phase 2; check in the browser) In src/common/vex.ts:
  - `getSlashGlyph` and `getRepeatBar` use `VF.Glyphs.repeatBarSlash` and `VF.Glyphs.repeat1Bar`;
  - `renderDynamics` draws with a VexFlow 5 `Element` in the music font and returns its measured width and height (research D5).
- [ ] T016 [US1] Build and run Demos `check:pages` against the local Smoosic. Fix any runtime errors in the drawing, such as untyped VexFlow 4 names that T004 missed. Add them to the test:vex5-names list. Commit.

**Checkpoint**: every Demos page draws without errors.

## Phase 4: User Story 2 - Selecting, cursor tracking and editing (P1)

**Goal**: boxes from VexFlow, so selection works with font-drawn music (FR-005 to FR-009, issue #58).
**Independent test**: the Demos selection check (T022) passes in each font.

- [ ] T017 [US2] In src/common/vex.ts, add `vexBox(element, context)` and `vexNoteBox(note, context)` per contracts/vex-adapter.md:
  - add the page offset;
  - return `null` on a missing box or an error;
  - a note's box leaves out `Annotation` and `ChordSymbol` (research D9).
- [ ] T018 [US2] Keep the VexFlow objects so they can be asked for their boxes later (data-model.md):
  - in src/render/vex/vxNote.ts, a map from lyric, annotation and chord symbol modifier id to the VexFlow object;
  - in src/render/vex/vxSystem.ts, a map from staff modifier id to the VexFlow objects it drew;
  - clear both when the measure or system is drawn again.
- [ ] T019 [US2] In src/render/sui/svgHelpers.ts `updateArtifactBox` and src/render/sui/mapper.ts `_setModifierBoxes`:
  - use `vexNoteBox` for notes and grace notes, and `vexBox` for lyrics and other note text;
  - fall back to `offsetBbox` and record an entry in `boxFallbacks`;
  - keep the annotation translate shift.
- [ ] T020 [US2] In src/render/sui/scoreRender.ts `measureRenderedElements`:
  - the measure box is the stave box, widened by `padLeft` and merged with its notes' and modifiers' boxes;
  - staff modifier boxes come from `vexBox` of their VexFlow objects, with the `slurOffset` shift;
  - fall back to SVG measuring as in T019 (research D8).
- [ ] T021 [US2] Add `boxFallbacks` to the layout debug output (src/render/sui/layoutDebug or where `layoutDebug` lives). Clear it at each full render.
- [ ] T022 [US2] In ../Demos, on branch `vex5`, add a logic check, 'selection in each music font', for each of the 4 fonts:
  - draw a test score with notes, chords, grace notes, lyrics, a chord symbol, a dragged annotation, a slur, a hairpin and a tab staff;
  - click the middle of each element's box and check that it's selected;
  - check that each note's outline covers its notehead and stem and is within one staff space of them (SC-003, SC-004);
  - check that `boxFallbacks` is empty.

  Mark it local only.
- [ ] T023 [US2] Run the selection check and fix what fails. Commit both repos.

**Checkpoint**: selection, the caret and the playback cursor follow the notes in each font.

## Phase 5: User Story 3 - Text placed and spaced correctly (P2)

**Goal**: lyrics, chord symbols, dynamics and score text are placed and spaced without collisions (FR-010, FR-011).
**Independent test**: the text pictures in the review (T034) have no collisions, and the lyric spacing checks pass.

- [ ] T024 [US3] In src/common/vex.ts and src/render/sui/textRender.ts:
  - `getChordSymbolMetricsForGlyph` and the three `engravingFontResolution` uses read the glyph table (T013);
  - map `ChordSymbolGlyphs` to `VF.Glyphs` code points (research D5).
- [ ] T025 [US3] In src/common/textformatter.ts, check that the `VF.Font` helpers it uses behave the same in VexFlow 5. Add a unit check to tests/vex5Names.ts that `TextFormatter` gives the same width for a fixed string and font as a value recorded on main.
- [ ] T026 [US3] Draw the lyric, chord and dynamics Demos scores. Fix placement where VexFlow 5's `Annotation`, `ChordSymbol` or text drawing differs, in src/render/vex/vxNote.ts. Commit.

## Phase 6: User Story 4 - Features from vexflow_smoosic keep working (P2)

**Goal**: each vexflow_smoosic-only behaviour works through a bridge (FR-012, FR-013).
**Independent test**: the ornament and fingering, guitar tab and rehearsal mark Demos pictures show each feature as before.

- [ ] T027 [P] [US4] In src/render/vex/vxNote.ts or src/common/vex.ts, add `SmoVexAnnotation` extends `VF.Annotation` (research D7):
  - `setReportWidth(false)` makes `getWidth()` return 0;
  - `computeX()` centres with the measured text width.

  Use it through `createAnnotation` for the two `setReportWidth` calls.
- [X] T028 [P] [US4] In src/common/vex.ts, copy vexflow_smoosic's `Vibrato.renderVibrato` as `renderVibratoLine`, with camelCase options. Use it in src/render/vex/vxSystem.ts `renderVibrato`.
- [ ] T029 [P] [US4] (Bend, TabTie and the rehearsal mark box done in Phase 2; the volta x offset is left) In src/render/vex/vxSystem.ts and src/render/vex/vxNote.ts:
  - `new VF.Bend(phrase)`;
  - the volta with `setStave`, x, then `draw()`;
  - the rehearsal mark box from the drawn `StaveSection.getBoundingBox()` with the page offset, replacing `StaveSection.TEXT_FONT`;
  - `TabTie` notes as `{ firstNote, lastNote, firstIndexes, lastIndexes }` (VexFlow 5 spells them `Indexes`).
- [ ] T030 [US4] In src/render/vex/vxNote.ts `createDots`, drop the `dot_shiftY` use. Check the guitar tab Demos page. If the tab dot is out of place, set the shift with `setDotShiftY` from a value worked out locally, and note it in upstream.md.
- [ ] T031 [US4] Check `SmoVexOrnament` draws ornaments with accidentals above and below, and delayed turns, on the ornament and fingering Demos page. Fix any VexFlow 5 differences in the subclass. Commit.

## Phase 7: User Story 5 - Library users and exported VexFlow code (P3)

**Goal**: the library still exports VexFlow and TextFormatter, and exported VexFlow code is VexFlow 5 code (FR-014, FR-015).
**Independent test**: the library build exposes both, and exported code for a test score runs with VexFlow 5.

- [ ] T032 [US5] In src/render/vex/toVex.ts, write VexFlow 5 names: `stemDirection`, `autoStem`, `numNotes`, and the `Glyphs` codes. Check that src/application/exports.ts still exports `VexFlow` and `TextFormatter`.
- [ ] T033 [US5] In ../Demos, add a logic check:
  - export VexFlow code for a score with tuplets, ties, both stem directions and a chord symbol;
  - run it with the page's VexFlow 5;
  - check that it draws without errors.

  Commit both repos.

## Phase 8: User Story 6 - Changes to VexFlow go upstream (P3)

**Goal**: VexFlow changes are offered to vexflow/vexflow, and Smoosic installs a released VexFlow (FR-018, SC-007).
**Independent test**: upstream.md lists each bridge with its PR, and package.json depends on a released `vexflow`.

- [ ] T034 [US6] In ../vex5_smoosic, on branch `annotation-report-width` from `upstream/main`, add `Annotation.setReportWidth(value)` / `getReportWidth()`, with `Annotation.format` leaving the width out when it's off. Follow AGENTS.md: a file header, comments, and a test in `tests/annotation_tests.ts`. Run the fork's tests and push the branch.
- [ ] T035 [US6] Ask the maintainer before opening the PR to vexflow/vexflow. Once they agree, open it, with comments starting "Beep Boop. I'm a bot.".
- [ ] T036 [US6] Write specs/053-vexflow-5/upstream.md. List each bridge waiting for an upstream release (`SmoVexAnnotation`, and the tab dot shift if T030 needed it), with its PR link and what to remove once it's released.

## Phase 9: Polish and cross-cutting

- [ ] T037 In ../Demos, add a local-only logic check that opens each library score from ../SmoScores in each of the 4 fonts, and fails on any error (SC-001).
- [ ] T038 Run `test:demos` against the branch. For each changed picture, write a side-by-side review page (old, new, differences marked) in the scratchpad, and give it to the maintainer. Replace each baseline only after it's approved (FR-020). Add the per-font pictures as new baselines after review. Restore Demos/build.
- [ ] T039 Time BachCantataBMV68 from load to editable, 5 runs on main and 5 on `vex5`, and record the medians in research.md (SC-006).
- [ ] T040 [P] Add the changes.md entry. Say that library users who used VexFlow 4 names directly must move to VexFlow 5. Regenerate types/ for the changed files, keeping only real changes.
- [ ] T041 Run everything:
  - tsc and the build;
  - every unit suite;
  - `test:vex5-names`;
  - `test:demos`.

  Mark the tasks done. Open PRs for Smoosic `vex5` and Demos `vex5`, with "Part of #91" and "Fixes #58".

## Dependencies

- Phase 1, then Phase 2, then everything else. Nothing draws until Smoosic type-checks against VexFlow 5.
- **US1** (Phase 3) comes before US2, US3 and US4, because they need scores that draw.
- **US2 and US4** are independent of each other. **US3** needs T013 from US1.
- **US5** needs Phase 2 only. **US6** needs T027, which shows the bridge works.
- **Phase 9** comes last. T038, the picture review, waits for the maintainer.

## Parallel opportunities

- **Phase 1:** T002, T003 and T004 (different files).
- **Phase 3:** T013 (the generator) while T011 and T012 are written.
- **Phase 6:** T027, T028 and T029 (different functions, no shared state).
- **US5** (T032 and T033) can run beside US2 to US4.

## Implementation strategy

- **MVP:** Phases 1 to 4. Smoosic draws with VexFlow 5 in the score's font, and selection works.
- **Next:** text (US3) and the vexflow_smoosic features (US4), which most Demos pictures need.
- **Then:** export, upstream, and the review and merge (US5, US6, Phase 9).
- **Waiting on the maintainer:** T035 (opening the upstream PR) and T038 (approving pictures). Report and wait at those points rather than guessing.
