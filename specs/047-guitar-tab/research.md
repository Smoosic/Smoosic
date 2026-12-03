# Research: Finish the guitar tab feature

The settled decisions are on issue #64 and recorded in the spec's Clarifications. This file records how they are carried out, what the code already does, and choices #64 left open.

## What exists today

- `SmoTabStave` (`src/smo/data/staffModifiers.ts`): a tab stave for a range of measures, saved in `SmoSystemStaff.tabStaves`. The formatter (`src/render/sui/formatter.ts`, `estimateColumns`) reserves a `tabStaveBox` below each measure's box; `VxMeasure` creates the VexFlow `TabStave`, a `TabNote` per note (`createVexNote`) and a separate tab voice formatted with the same formatter.
- `SmoTabNote` (`noteModifiers.ts`): fixed string/fret positions on a note (`note.tabNote`), with `noteHead` (`number`/`x`) and flag settings. Without one, `SmoTabStave.getTabNoteFromNote` works the positions out from the pitches, position *i* for pitch *i*. `VexTabNotePositions` (`smoAdapter.ts`) passes only string and fret, so the saved `x` note head is never drawn. `ScoreViewOperations.updateTabNote` exists but nothing in the interface calls it.
- `SmoTabTie` (`staffModifiers.ts`): saved in `staff.modifiers` with `hammerType`, `slideType`, `isTap`, `text`, and described in the schema, but `VxSystem.renderModifier` has no case for it and no menu adds it.
- `VxNote.addModifiers` adds articulations, annotations, lyrics, ornaments and grace notes to the music note only; only dots are copied to the tab note.
- VexFlow (`vexflow_smoosic` 4.2.17) exports everything needed: `TabTie.createHammeron/createPulloff`, `TabSlide.createSlideUp/createSlideDown`, `VibratoBracket` (`setHarsh`), `Bend(text, release, phrase)` with `Bend.UP/DOWN`, a string `fret` in `TabNotePosition` (`'X'`), and `TabNote.drawModifiers`, which draws any modifier (articulations, annotations).
- Tapping in VexFlow's own test is a "T" annotation on the first note plus a tab tie (`tabtie_tests.ts`, `tap`).
- Smoosic has no SVG or PDF export of its own. PDF comes from the browser's print, through `renderForPrintPromise`, which renders with the `print-render` body class; `VxMeasure.printing` is true for that render.

## Decisions

### D1. Articulations and annotations on the tab note
- **Decision**: `VxNote.addArticulations` and `createLyric` add a second VexFlow `Articulation`/`Annotation` to `noteData.tabNote` when it is a `TabNote` (not a rest). Annotations keep their font.
- **Changed during implementation**: the plan was to draw tab articulations above the tab stave. The Demos picture showed that with tab stems up, marks above the tab run into the music stave. So the copies go on the side of the tab note away from its stem (below when stems are up, above otherwise). VexFlow places text below a note as if the stave had five lines 10 pixels apart, which puts it inside a tab stave, so `VxMeasure.placeTabBottomText` moves it below the last line.
- **Rationale**: Drawing only (#64 decision); nothing new is saved.

### D2. Fret text is a note modifier keyed by pitch position
- **Decision**: New `SmoFretText` (`noteModifiers.ts`), held as `note.fretText`, with `texts: { pitchIndex, text }[]`. `VexTabNotePositions` uses the text as the VexFlow `fret` for position *pitchIndex*; a pitch position the note doesn't have is ignored when drawing and kept in the file. An empty list means no fret text, and the modifier is removed.
- **Also**: the saved `SmoTabNote.noteHead === x` is now drawn as `X` on every position (it was saved but ignored). Fret text, when present, wins.
- **Rationale**: Keeps the computed frets (#64 decision), and VexFlow already accepts a string fret.
- **Alternatives**: A string fret inside `SmoTabNote` would freeze the positions (an assigned tab note doesn't follow the pitches).

### D3. Bends are a note modifier with a phrase
- **Decision**: New `SmoBend` (`noteModifiers.ts`), held as `note.bend`, with `phrase: { type, text }[]`. `type` is a number in memory (`SmoBend.bendTypes = { UP: 0, DOWN: 1 }`) and a name in the file, converted per step in the constructor and `serialize()`. Drawn as `new VF.Bend('', false, phrase)` on the tab note only; a bend with no steps draws nothing.

### D4. Tab ties use the existing SmoTabTie; tap is a pull-off with "T"
- **Decision**: The saved form doesn't change. The dialog shows one "kind": Hammer-on (`hammerType Hammeron`), Pull-off (`Pulloff`), Slide up (`slideType SlideUp`), Slide down (`SlideDown`) and Tap (`isTap`, `hammerType Pulloff`). Drawing: slides use `TabSlide.createSlideUp/Down`; hammer-ons and pull-offs use `TabTie` with the saved text, or VexFlow's default ("H", "P") when it's empty; tap adds a "T" annotation above the first tab note, as VexFlow's example does. The tie joins position indices `0..n-1`, where `n` is the smaller of the two notes' position counts.
- **Adding**: a new `ScoreViewOperations.addTabTies(kind)` walks the selected notes of each staff and voice in order and adds one tie per adjacent pair (`SmoSelection.nextNoteSelection`), replacing a tab tie already on the same pair. One undo step covers them.
- **Drawing across a line break**: `TabTie` takes a null first or last note, like other ties; `renderModifiers` already finds the partial notes.

### D5. Vibrato is a new staff modifier
- **Decision**: New `SmoVibrato` (`staffModifiers.ts`) in `staff.modifiers`, with `startSelector`, `endSelector` and `harsh`. Drawn with `VF.VibratoBracket({ start, stop })`, `setHarsh`, once with the music notes and once with the tab notes when the measures have a tab stave. A one-note vibrato is a bracket from that note to itself.
- **Rationale**: #64 decision; it follows `SmoPedalMarking` and `SmoStaffTextBracket`.

### D6. Tab notes are found by note id
- **Decision**: `VxMeasure` keeps `noteToTabMap` (note id → VexFlow tab note), like `noteToVexMap`, and `VxSystem.getVxTabNote(smoNote)` reads it. `renderModifier` uses it for tab ties and the tab copy of a vibrato.

### D7. "Needs a tab stave" is one shared check
- **Decision**: `SmoSelection.hasTabStave(selections)` (in `src/smo/xform/selections.ts`, no UI dependency) is true when any selected note's staff has a tab stave for its measure. The menu entries for tab ties, fret text and bends use it in their `display` function, and the unit suite tests it directly.

### D8. Hiding the music stave
- **Saved**: `SmoTabStave.hideMusicStave`, default `false`.
- **On screen**: `VxMeasure.render` draws the music stave's group, and staff modifiers that start in those measures (other than tab ties and vibrato), with a low opacity, so they stay selectable. The mapper still boxes them.
- **Printing**: when `printing`, the music stave, its notes and its staff modifiers are not drawn for those measures, and the formatter puts the tab stave where the music stave was: `tabStaveBox.y` is the measure box's top and the system advances by the tab height only. The formatter is told whether it is printing. Vibrato draws its tab copy only.
- **Not changed**: MusicXML (`smoToXml.ts` writes the music, not the drawing) and MIDI.
- **Note**: "exported SVG and PDF" in #64 means the print render, since Smoosic has no separate SVG or PDF export.

### D9. Dialogs and menus
- **Tab tie** and **vibrato**: Vue dialogs like `textBracketVue.ts`/`textBracket.vue` (edits applied as made, Cancel restores the backup, Remove deletes), opened by clicking the line (`ModifiersWithDialogNames` in `dialogs/factory.ts`).
- **Lines menu** (`menus/staffModifier.ts`): "Tab tie" (submenu of the five kinds, hidden without a tab stave, D7) and "Vibrato" (always shown).
- **Note menu** (`menus/note.ts`): "Fret text" and "Bend", hidden without a tab stave. Their dialogs edit the selected notes through new view operations (`setFretText`, `setBend`) that take undo snapshots of the measures, like `updateTabNote`.
- **Guitar Tablature dialog** (`dialogs/tabStave.ts`, `components/dialogs/guitarTab.vue`): a "Hide music stave" checkbox.

### D10. Saving, copy, paste and undo
- New objects register in `SmoDynamicCtor` (`noteModifierDynamicCtorInit`, the staff modifier init), save non-default values with `serializedMergeNonDefault`, and enumerations by name.
- `SmoNote.serialize`/`deserialize` write and read `fretText` and `bend`, so `SmoNote.clone`, paste and the measure undo buffers keep them. Staff modifiers that start on copied notes are already copied by `PasteBuffer`; vibrato and tab ties go through the same path. Staff modifier undo uses `undoStaffModifier`.

### D11. Schema
- Add to `smoosic-schema.json`: `SmoFretText`, `SmoBend`, `SmoVibrato` in `$defs`; `fretText` and `bend` on `SmoNote`; `SmoVibrato` in the `StaffModifier` dispatch; `hideMusicStave` on `SmoTabStave`. Version 2.1.0.

### D12. Demos
- A new scripted demo, `guitarTabDemo`, builds a score in code with a tab stave and every new feature. Demos type-checks against the published Smoosic (2.0.6), which doesn't have the new classes, so the demo builds the score with the published API, then adds the new objects to its saved form and loads it again (`SmoScore.deserialize`). That code compiles against either version.
- Its picture check and the dialog checks for the new dialogs are `localOnly`; the visual checks gain the same `localOnly` flag the dialog checks have.

## Decisions made during implementation

- **Tap mark**: a tap's 'T' is an annotation on its first tab note (`VxNote.addTapMark`), so VexFlow places it like the 'T' in its own example, rather than text drawn by the tie.
- **Vibrato on the tab stave** is drawn above the tab stems when they point up. VexFlow's `VibratoBracket` stops before its last note, so the wave is drawn with `Vibrato.renderVibrato` and covers the last note; a vibrato on one note works.
- **Fret text and bend dialogs apply on OK**, as one undo step for all selected notes, instead of applying each keystroke.
- **Undo of tab stave changes**: the view recorded measure undo buffers, which don't hold tab staves, so undoing an added, edited or removed tab stave did nothing. `updateTabStave` and `removeTabStave` now record a score undo.
- **Exports**: `SmoTabTie`, `SmoVibrato`, `SmoTabNote`, `SmoFretText` and `SmoBend` are added to the `Smo` export object for library users.
- **Existing `x` note head**: `SmoTabNote.noteHead === x` was saved but never drawn; it now draws X on every string unless fret text replaces it.
