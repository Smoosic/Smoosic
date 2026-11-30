# Data model: what a saved score contains

This is the shape of the uncompressed score document (`score.json` inside a `.smz`, or a "Validation" `.json`). The schema in SmoSchema is the formal version; names here are the `$defs` names, which are the class names in `src/smo/data`.

Rules that apply everywhere:
- Properties with a default may be left out; Smoosic leaves them out where the class already does (see research D7).
- Enumerations are strings, the key names of the code's map (tables below).
- Coordinates and offsets are integers. Font sizes, scales, page sizes and margins are numbers (decimals allowed).
- `ctor` names the class of every object that is loaded by class.

## Score document (root)

| Property | Type | Notes |
|---|---|---|
| `metadata` | `ScoreMetadata` | `fonts` (`FontPurpose[]`), `preferences` (`SmoScorePreferences`), `renumberingMap` (map of measure index → number), `scoreInfo` (`SmoScoreInfo`) |
| `staves` | `SmoSystemStaff[]` | |
| `textGroups` | `SmoTextGroup[]` | score text: titles, headers, footers |
| `systemGroups` | `SmoSystemGroup[]` | |
| `audioSettings` | `SmoAudioPlayerSettings` | |
| `layoutManager` | `SmoLayoutManager` | `globalLayout` (`SmoGlobalLayout`: sizes, scales, page dimensions, `displayMode`) and `pageLayouts` (`SmoPageLayout[]`, margins per page) |
| `measureFormats` | `SmoMeasureFormat[]` | non-default formats, each with its `measureIndex` |
| `columnAttributeMap` | `ColumnParameters` | sparse maps by measure index: `keySignature` (string), `timeSignature` (`SmoTimeSignature`), `tempo` (`SmoTempo`), `renumberingMap` (integer) |

## Staff and part

- **`SmoSystemStaff`**: `ctor`, `measures` (`SmoMeasure[]`), `modifiers` (staff modifiers, below), `measureInstrumentMap` (map → `SmoInstrument`), `partInfo` (`SmoPartInfo`), `tabStaves` (`SmoTabStave[]`).
- **`SmoPartInfo`**: `partName`, `partAbbreviation`, `stavesAfter`, `stavesBefore`, `preserveTextGroups`, `cueInScore`, `expandMultimeasureRests`, `midiDevice`, `midiInstrument` (`channel`, `program`, `volume`, `pan`), `layoutManager` (`SmoLayoutManager`), `measureFormatting` (map of measure index → `SmoMeasureFormat`, non-default only), `textGroups`.
- **`SmoInstrument`**: selectors, `instrumentName`, `abbreviation`, `family`, `instrument`, `clef`, `keyOffset`, `midiInstrument`, `midichannel`, `midiport`, `lines`, `usePercussionNoteheads`.
- **Staff modifiers** (`modifiers[]`, by `ctor`): `SmoSlur`, `SmoTie` (with `lines`: `{from, to}`), `SmoStaffHairpin`, `SmoStaffTextBracket`, `SmoPedalMarking` (with `releases`: selectors), `SmoTabTie`. Each has `startSelector` and `endSelector` (`SmoSelector`: `staff`, `measure`, `voice`, `tick`, `pitches`).
- **`SmoTabStave`**: selectors, `spacing`, `numLines`, `showStems`, `allMeasures`, `stringPitches` (`Pitch[]`).

## Measure

- **`SmoMeasure`**: `ctor`, `measureNumber` (`measureIndex`, `displayMeasure`, `systemIndex`, `staffId`), `clef`, `lines`, `transposeIndex`, `repeatSymbol`, `repeatCount`, `voices` (`{ notes: SmoNote[] }[]`), `tupletTrees` (`SmoTupletTree[]`), `modifiers`. `keySignature`, `timeSignature` and `tempo` appear only in measure snippets (copy, undo); a full score keeps them in `columnAttributeMap`.
- **Measure modifiers** (`modifiers[]`, by `ctor`): `SmoBarline`, `SmoRepeatSymbol`, `SmoVolta`, `SmoMeasureText`, `SmoRehearsalMark`, `SmoBeamPreferences` (`groups`: integers 1–4).
- **`SmoTupletTree`**: `ctor`, `tuplet` (`SmoTuplet`). **`SmoTuplet`**: `attrs`, `numNotes`, `stemTicks`, `totalTicks`, `startIndex`, `endIndex`, `voice`, `ratioed`, `bracketed`, `childrenTuplets` (`SmoTuplet[]`, recursive).
- **`SmoMeasureFormat`**: `customStretch`, `proportionality`, `autoJustify`, `systemBreak`, `pageBreak`, `restBreak`, `forceRest`, `skipMeasureCount`, `padLeft`, `padAllInSystem`, `measureIndex`.

## Note

- **`SmoNote`**: `ctor`, `noteType` (`n`, `r`, `/`), `ticks` (`numerator`, `denominator`, `remainder`), `stemTicks`, `pitches` (`Pitch[]`), `clef`, `noteHead`, `isCue`, `hidden`, `beamBeats`, `beamState`, `flagState`, `tupletId`, `textModifiers` (`SmoLyric` | `SmoDynamicText`), `articulations`, `ornaments`, `graceNotes`, `tones` (`SmoMicrotone[]`), `arpeggio`, `clefNote` (`SmoClefChange`), `tabNote` (`SmoTabNote`).
- **`Pitch`**: `letter`, `accidental`, `octave`, `cautionary`, `forced`, `role`.
- **`SmoLyric`** covers lyrics, chord symbols and annotations (`parser`). Annotations use `verticalJustify`.
- **`SmoTabNote`**: `positions` (`{string, fret}[]`), `noteId`, `isAssigned`, `noteHead`, `flagState`, `flagThrough`.
- **`SmoMicrotone`**: `tone` (`flat75sz`, `flat25sz`, `flat25ar`, `flat125ar`, `sharp75`, `sharp125`, `sharp25`, `sori`, `koron`), `pitch` (index of the pitch).
- **`SmoArpeggio`**: `type` (`directionless`, `rasquedo_up`, `rasquedo_down`, `roll_up`, `roll_down`, `brush_up`, `brush_down`, `none`).

## Enumerations (saved as these strings)

| Object.property | Names (code map) |
|---|---|
| `SmoNote.flagState`, `SmoGraceNote.flagState` | `auto`, `up`, `down` |
| `SmoNote.beamState` | `auto`, `continue`, `end`, `secondary` |
| `SmoLyric.parser` | `lyric`, `annotation`, `chord` |
| `SmoLyric.verticalJustify` | `TOP`, `BOTTOM` |
| `SmoTabNote.flagState` | `None`, `Up`, `Down` |
| `SmoTabNote.noteHead` | `number`, `x` |
| `SmoBarline.position`, `SmoRepeatSymbol.position` | `start`, `end` |
| `SmoBarline.barline` | `singleBar`, `doubleBar`, `endBar`, `startRepeat`, `endRepeat`, `noBar` |
| `SmoBarline.repeatBracket` | `none`, `straight`, `curved` |
| `SmoRepeatSymbol.symbol` | `None`, `Coda`, `Segno`, `ToCoda`, `DcAlCoda`, `DcAlFine`, `DsAlCoda`, `DsAlFine`, `Fine` |
| `SmoMeasureText.position` | `above`, `below`, `left`, `right`, `none` |
| `SmoMeasureText.justification` | `left`, `right`, `center` |
| `SmoRehearsalMark.position` | `above`, `below`, `left`, `right` |
| `SmoRehearsalMark.cardinality` | `capitals`, `lowerCase`, `numbers`, `measureNumber` (already a string) |
| `SmoStaffHairpin.position` | `LEFT`, `RIGHT`, `ABOVE`, `BELOW` |
| `SmoStaffHairpin.hairpinType` | `CRESCENDO`, `DECRESCENDO` |
| `SmoStaffTextBracket.position` | `TOP`, `BOTTOM` |
| `SmoSlur.position`, `SmoSlur.position_end` | `HEAD`, `TOP`, `ABOVE`, `BELOW`, `AUTO` |
| `SmoSlur.orientation` | `AUTO`, `UP`, `DOWN` |
| `SmoTabTie.hammerType` | `None`, `Hammeron`, `Pulloff` |
| `SmoTabTie.slideType` | `None`, `SlideUp`, `SlideDown` |
| `SmoSystemGroup.leftConnector`, `rightConnector` | `brace`, `bracket`, `single`, `double` |
| `SmoSystemGroup.mapType` | `allMeasures`, `range` |
| `SmoTextGroup.justification` | `LEFT`, `RIGHT`, `CENTER` |
| `SmoTextGroup.relativePosition`, text block `position` | `ABOVE`, `BELOW`, `LEFT`, `RIGHT` |
| `SmoTextGroup.pagination` | `EVERY`, `EVEN`, `ODD`, `ONCE`, `SUBSEQUENT` |
| `SmoTextGroup.purpose` | `NONE`, `TITLE`, `SUBTITLE`, `COMPOSER`, `COPYRIGHT`, `PAGE`, `PART`, `DATE` |
| `FontPurpose.purpose` | `ENGRAVING`, `SCORE`, `CHORDS`, `LYRICS` |
| `SmoTempo.tempoMode` | `duration`, `text`, `custom` (already a string) |
| `SmoGlobalLayout.displayMode` | `vertical`, `horizontal` (already a string) |

## Integers (rounded on save)

`SmoLyric.translateX/Y`; `SmoDynamicText.xOffset/yOffsetLine/yOffsetPixels`; `SmoScoreText.x/y`; `SmoTextGroup.musicXOffset/musicYOffset`; `SmoMeasureText.adjustX/adjustY`; `SmoRepeatSymbol.xOffset/yOffset`; `SmoVolta.xOffsetStart/xOffsetEnd/yOffset`; `SmoTempo.yOffset`; `SmoStaffHairpin.xOffsetLeft/xOffsetRight/yOffset`; `SmoSlur.xOffset/yOffset/cp1x/cp1y/cp2x/cp2y`; `SmoTie.cp1/cp2/first_x_shift/last_x_shift/y_shift/tie_spacing`; `SmoMeasureFormat.customStretch/padLeft`. Indexes, ticks, counts, selector fields and MIDI values are integers too.

## Not saved

`fillStyle` (note), `activeVoice` (measure), `logicalBox` and `attrs` of part measure formats, `endBeam` (replaced by `beamState`, still read from old files). Display mode is always saved as `vertical`.

## Load-time corrections (old files)

| Found in old files | Becomes |
|---|---|
| enumeration as a number (any object above) | the same value; saved again as its name |
| numeric string where a number is expected (`ticks.numerator: "2048"`, slur `position: "1"`) | the number |
| string that is neither a name nor a number | dropped; the default applies |
| `fontInfo` with `pointSize` and no `size` | `size` |
| `fontInfo.name/purpose/custom/pointSize` on lyrics and text | dropped on save |
| generated ids in `SmoScoreText.classes` | dropped on save |
| `endBeam: true` | `beamState: end` (already handled) |
