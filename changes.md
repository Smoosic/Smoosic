<sub>[Github site](https://github.com/smoosic) | [change notes](https://smoosic.github.io//Smoosic/changes.html) | [application](https://smoosic.github.io//Smoosic/release/html/smoosic.html)<sub> 


## 01-02-2027
The icons of the side buttons line up.

* **Fixed.** The clef of Score and the note of Notes were drawn above the middle of their buttons and reached out of them at the top. Both are now in the middle of their button, as the other icons are.
* **Fixed.** The icons of Measure, Beams and Text were two pixels to the left of the column that the other icons form. Every icon of a side button now has the same box, whatever its font. The Text button named an icon that the font does not have ("titles" for "title"); the letter left over took room beside the icon.
* **Fixed.** A click on the icon of Beams mostly opened the Tuplets menu, a click on the icon of Tuplets the Notes menu, and a click on the lower half of the Edit icon the Score menu. The box of a Bravura glyph is much taller than the shape drawn in it, so the icons of Score, Tuplets and Notes lay over the buttons above and below them and took their clicks. The icon of a side button now takes no clicks; they go to the button it is in.

## 01-01-2027
`release:demos` can be run again after it stops.

* **Fixed.** When the Demos checks failed with the new smoosic, `release:demos` left the changes on the `smoosic-x.y.z` branch in Demos and said to run it again, but a second run stopped, because Demos was not on `main` and the branch was already there. Now it carries on from that branch: commit the fixes there first (any other uncommitted change stops it), then run it again. It installs and checks again, commits the package and build files if they changed, pushes, and opens the pull request or leaves the open one to be updated. If the branch is already merged, it stops there.

## 12-31-2026
Scores with the vocal tenor clef open from MusicXML.

* **Fixed.** A MusicXML score with a treble clef an octave down (`clef-octave-change` -1), which most choral scores have for the tenors, did not open. The import read the clef as `vocal-tenor`, but that was not one of Smoosic's clefs, and had no default pitch or ledger shift. It is now a clef, drawn as a treble clef with an 8 below, and can be chosen where the other clefs are.
* **Fixed.** The MusicXML export named every part after its instrument, so the part names of an imported score were lost. It now uses the name in the part info. A part that was never named ('Staff 1') is still named after its instrument.
* **Tests.** `npm run test:vocal-tenor`.

Releases are made by two commands.

* **Releases.** `npm run release:prepare -- patch` (or `minor`, `major`, `x.y.z`) checks the projects, sets the version, builds `release/` and `types/`, runs the unit suites and the Demos checks, and opens a release pull request. After it is merged, `npm run release:publish` makes the release again, stops if it differs from what is committed, publishes to npm, tags `vx.y.z`, and opens a Demos pull request that moves Demos to the new version. See Releases in the README.
* **Checks.** `npm run release:check` runs the checks alone. The Smoosic and Demos checkouts must be clean and up to date on `main`. Smoosic, Demos, SmoSchema, SmoScores and SmoSounds must have no open pull requests and no unmerged branches. `vexflow` must be an exact, installed VexFlow release, and `smoschema` must be at SmoSchema's `main`.
* **Versions.** The version goes up from the higher of `package.json` and npm. Smoosic 2.0.7 is on npm, but `package.json` still says 2.0.6, so the next patch release is 2.0.8.
* **Fixed.** `release:publish` stopped, saying the release build changed `release/` or `types/`, when it had not. With `core.autocrlf` set, older git lists a file whose line endings alone differ from its checkout as modified, and `smoosic.js` and the declarations are written with LF where checkout writes CRLF. The checks now compare contents, as `git diff` does.

## 12-30-2026
A grace note that is selected while several notes are selected is outlined.

* **Fixed.** With several notes selected, Alt+arrow selected a grace note but nothing showed it. A grace note has had no outline since 12-25, because the note entry caret shows the selected one, but the caret is on a grace note only while one note is selected. With several notes selected the grace note is now outlined, as other markings are. A click on it selects its note alone and puts the caret on the grace note; before, the click did nothing.
* **Fixed.** With several notes selected and a grace chord selected, Shift+Up and Shift+Down coloured a head of the note the caret had been left on, and opened the Grace Notes dialog. A pitch of a grace note can be chosen only while one note is selected, when the caret is on the grace note.
A click on the note entry caret works when the mouse has not moved since the caret came to it.

* **Fixed.** A press or a click inside the caret did nothing until the mouse had moved inside it. When the caret came to a mouse at rest, by an arrow key or by the click that selected the note, the next click was lost: a second click on a note head, or on the head of a grace note, did not select the pitch, and a click on an empty line did not add one. On a grace note that second click is what opens the Grace Notes dialog. The caret now takes the place of the mouse from the press or the click itself.
TypeDoc is removed.

* **Dependencies.** The `typedoc` package and `npm run typedoc` are removed. The API pages it made were never published, and it was the only package left with security alerts (`minimatch`). It was in `dependencies`, so every project that installed Smoosic installed it too.
* **Code comments.** The comments in the code stay as they are: editors show them, and they still describe the API.
* **Build.** `typedoc.ts`, which listed every module for TypeDoc, is removed. The Dialog module imported `layoutDebug` and `SuiNavigation` from it, and now imports them from their own modules.

## 12-30-2026
The debugger shows VexFlow's TypeScript in the usual build.

* **Debugging.** Smoosic now uses the [vexflow-debug](https://www.npmjs.com/package/vexflow-debug) package, VexFlow 5.12.0 with source maps that hold its TypeScript. It is installed under the name `vexflow`, so imports do not change. `smoosic.js.map` maps VexFlow's code to its TypeScript, so a breakpoint can be set in `node_modules/vexflow/src/stavenote.ts`, for example. Before, only `npm run build:vexflow-src` did this, and it needed a VexFlow checkout.
* **Size.** `smoosic.js` is 8.6 MB and `smoosic.js.map` 11.6 MB, as with `build:vexflow-src`; they were 8.2 MB and 10.1 MB. The npm package is 8.8 MB, from 7.9 MB.
* **Build.** `build:vexflow-src` stays, to try changes in a VexFlow checkout before VexFlow releases them.
Fewer packages with security alerts.

* **Dependencies.** `xmldom`, which has security alerts and no fixed release, is replaced by `@xmldom/xmldom`. Only `tools/parseSoundXml.js` uses it, so it is now a development dependency, and library users no longer install it. `copy-webpack-plugin` 14 replaces 12, which used a version of `serialize-javascript` with security alerts. Neither is in `smoosic.js`.
* **Fixed.** `npm run typedoc` stopped with an error, because `tsconfig.json` set `hideParameterTypesInTitle`, which TypeDoc 0.28 no longer has.

## 12-26-2026
The Grace Notes dialog keeps clear of the grace notes it is for.

* **Fixed.** A dialog opens in the middle of the page. When the note with the selected grace note was there, the Grace Notes dialog lay over it: the pitch that was clicked to open the dialog could not be seen, or clicked again to close it. The dialog is now moved under the bar of that note, or above it when there is no room under it. It moves up or down only, and only when it would lie over the note or its grace notes.

## 12-25-2026
The Grace Notes dialog opens when a pitch of a grace note is selected, not when a grace note is.

* **Grace notes.** Selecting a grace note no longer opens the Grace Notes dialog. The grace note has the note entry caret and the keys act on it, as before. A click on the head of the selected grace note selects that pitch, as on a note: the head is coloured and the dialog opens. Shift+Up and Shift+Down, which choose a pitch of a grace chord, colour it and open the dialog too; before, the chosen pitch was not shown. Notes > Grace Notes opens the dialog as before.
* **Closing the dialog.** Close, Escape and a click on the coloured head close the dialog and leave the grace note selected, with no pitch selected. Before, Close and Escape selected the note. Escape with no dialog open selects the note. The dialog still closes when no grace note is selected any more, and stays open while the selection moves between grace notes.
* **Grace notes.** A click on an empty line in the column of the selected grace note adds a pitch there, on its stem as well. Before, a click on the stem did nothing.
* **Grace notes.** A selected pitch is that grace note's: it is not selected on the grace note that is selected next.
* **API change.** New: `SuiTracker.setGracePitchIndex`, `SuiTracker.gracePitchNote`, `SuiEventHandler.isSelectedGraceNote`.

## 12-25-2026
Grace notes are no longer outlined: the note entry caret shows which one is selected.

* **Grace notes.** A grace note no longer gets an outline when the mouse is over it, or when it is selected. The note entry caret is on the selected grace note, as it is on a selected note. Several selected grace notes (Shift+arrow) are outlined together, with the outline that several selected notes get. Slurs, dynamics and other markings keep both of their outlines.
* **Fixed.** Alt+arrow selected a grace note but left the caret on its note until the score was next drawn. The caret now goes to the grace note, and back to the note when Alt+arrow steps past the last marking.
* **Fixed.** With a pitch of a note selected, moving the caret to one of its grace notes coloured the grace note's head as if its pitch were selected.
## 12-30-2026
The outline of a lyric is drawn around the lyric.

* **Fixed.** The lyrics of a line are moved down until they line up: under the lowest of them, under a second voice, each verse under the one above. The box of a lyric stayed where the lyric was before it was moved. The outline under the mouse and the outline of a selected lyric were drawn above the word, the word itself did not answer to the mouse, and the position marker of the lyric editor was off by the same distance. One note with its stem down on the line was enough for a few pixels; a note on ledger lines below the staff or a second voice moved the lyrics much further. The box now moves with the lyric.
## 12-28-2026
A smaller build, and a command to make a release.

* **`smoosic.js` is 8 MB instead of 23 MB.** Its source map is now a separate file, `smoosic.js.map`, which the browser loads only when its developer tools are open; before, the map of every module was inside `smoosic.js`.  Debugging is the same: the debugger shows Smoosic's TypeScript, and VexFlow's with `npm run build:vexflow-src`.  Error stacks name `smoosic.js` and its lines; the developer tools show the TypeScript files.
* **The npm package** has the source map, and is 8 MB instead of 25 MB (30 MB unpacked, not 91 MB).  It has only what users of the library need: `build/smoosic.js` and its map, the VexFlow music fonts in `build/styles/fonts/vexflow`, `src/styles`, the declarations in `types/src`, and `release/jszip.js`.  Before, it also had all the source, the GitHub site in `release/`, and the design and planning documents.
* **New build command.** `npm run build:release` writes the declarations, builds Smoosic, copies the application to `release/` for the GitHub site (with `release/styles` replaced, so it gets the VexFlow music fonts and loses files no longer in `src/styles`), and says how big the npm package would be.
* **The build** stops with an error code when the build has errors.  Before, it ended as if it had worked.
* **Fixed.** The Smoosic logo at the top of the side bar did not show on the GitHub site, because it was looked for above the site's root folder.

## 12-27-2026
Debugging VexFlow in its TypeScript.

* **New build command.** `npm run build:vexflow-src` builds Smoosic with VexFlow compiled from the TypeScript in a VexFlow checkout (`../vex5_smoosic`, or the folder `VEXFLOW_SRC` names) instead of from the npm package, so the debugger shows VexFlow's TypeScript.  VexFlow 5's npm package has no source maps, so since the move to VexFlow 5 the debugger had shown only its compiled JavaScript.  A change in the checkout can also be tried in Smoosic before VexFlow releases it.  `npm run build` is unchanged.

## 12-20-2026
The note entry caret goes to the grace note that is selected.

* **Fixed.** When a click or an arrow key selected a grace note, its outline was drawn but the caret stayed where it was until the score was next drawn. Until then the grace note could not be dragged to another pitch, and a click on an empty line next to it ended grace note mode instead of adding a pitch to it. The caret now moves to the selected grace note at once.
Dragging a pitch on the note entry caret no longer selects the dragged note again.

* **Fixed.** With auto advance on, dragging a pitch to another line moved the cursor to the next note and then straight back to the dragged note. Since VexFlow 5 the score's svg takes no pointer events, so the press lands on the page's own element and the browser always sends a click after the drop. That click selected the note under the pointer. The click that follows a drop is now ignored.
* **Grace notes.** After a grace note is dragged, its outline is drawn where the grace note now is.

## 12-17-2026
Bugs in moving staves, drawing and building.

* **A tab stave** can be on any staff of a system group. Before, drawing stopped ("No stave attached to instance", or "Voices should have same total note duration") when it was on another staff than the first of its group.
* **API change.** New: `VxMeasure.formatTabNotes`.
* **Moving a staff** up or down, and removing one, gives everything on the staves the right staff number: slurs, ties, hairpins, vibratos, text brackets, pedal markings with their releases, tab staves and instruments. Before, some kept an old number, so they were drawn on another staff or not at all.
  * A system group of the staves of one part moves with the part.
* **Removing a staff** moves the system groups below it up. A group that the staff was in gets smaller, and goes if only one staff is left in it.
* **A part** shows its tab stave and the releases of its pedal markings when it isn't the first staff of the score.
* **API change.** New: `SmoSystemStaff.renumberStaffReferences`.
* **Filling measures with rests** takes the titles and other score text off the page before it draws them again. Before, each time left another copy on the page.
* **Notes in octave 0** have stems and beams. Before, their octave was lost when they were drawn, and the beams had no place on the page.
* **Measures with left padding** no longer leave an invisible rectangle on the page each time they are drawn.
* **The build** no longer fails now and then because the help dialog imports from `smoosic` (TS2307).

## 12-16-2026
Adding or deleting a measure moves slurs and endings to the right place.

* **Slurs, ties, hairpins and text brackets.** The displayed score has its own copy of each one. Before, a paste or an undo put the stored one in the displayed score, again each time. After that, adding a measure before a slur moved the stored slur several measures, and deleting one could lose it.
* **Endings** stay over the same measures when a measure is added or deleted before them.
  * A measure added inside an ending makes it longer. Deleting its last measure makes it shorter. An ending still goes when the measure it starts in is deleted.
* **Text brackets** move with their notes when a measure is added or deleted before them. A bracket goes when the measure it starts or ends in is deleted, as slurs do.
* **A measure added inside** a slur, tie, hairpin or text bracket makes it longer, so both ends stay on their notes. Before, it ended in the new measure, or a measure too early.
  * The places inside a pedal marking where the pedal is released move with their notes too.
* **Instrument changes** stay at the same measure of the music when a measure is added or deleted before them.
  * A new measure has the instrument of the measure it copies its clef and key from.
  * If the measure an instrument starts in is deleted, the instrument starts in the next one. It goes with its last measure.
* **Measure formats** (padding, stretch, line and page breaks) stay with their measure when a measure is added or deleted before it, in the score and in each part. Before, the score looked right until it was saved and loaded, and then the formats were on other measures.
  * A new measure has no format of its own. Before, it had the format of the next measure until the score was loaded again.
* **API change.** New: `measureMapForAddDelete` in `common`, and `SmoFormattingManager.updateForAddDelete`. `SmoSystemStaff.addMeasure` takes the index of the measure the new one was made from.
* **Removing an ending** removes it from every staff. Before, it was removed only from the staff it was picked in, and came back when another staff was shown as a part.
* **Changing the instrument** of some measures in the middle of a staff leaves the measures after them as they were. Before, the new instrument went on to the end of the staff.
* **Renumbered measures** keep their numbers when a measure is added or deleted before them. Before, the number went up or down by one and stayed at the old place in the score.
  * The number of the first measure is the one the score starts with, so it stays at the start.
  * If a renumbered measure is deleted, the next one takes its number, unless it has a number of its own.

## 12-18-2026
Smoosic draws music with VexFlow 5 (GitHub issues #91 and #58).

* **VexFlow 5.** Smoosic now uses the upstream `vexflow` package, 5.12.0, in place of vexflow_smoosic 4.2.17. Music symbols are drawn as text in a music font, so they look slightly different. Notes, beams and spacing come out much as before.
* **Music fonts.** Bravura, Gonville, Petaluma and Leland are served from Smoosic's own files (`styles/fonts/vexflow/`), not a CDN.
  * The score's font is loaded before it is drawn.
  * A font that can't be loaded is drawn in Bravura, and the score keeps its choice.
  * The new configuration option `musicFontPath` sets where the font files are served from.
* **Selection.** The boxes used for selecting, the cursor, the note entry caret and playback come from VexFlow's own geometry, not from measuring the drawn picture, which gives the wrong height for font text.
  * A note's box no longer reaches down to its lyrics; lyrics and chord symbols have their own boxes.
  * A grace note is found where it is drawn.
  * A lyric or slur that crossed a boundary of the page's hit-test bands sometimes couldn't be selected from its middle. Fixed.
* **Same as before.** Saved scores and the schema don't change. Text is measured as before, so lyrics and chord symbols are spaced as before. Layout estimates use the same glyph widths.
* **Kept from vexflow_smoosic.** These are now done in Smoosic, until VexFlow has them:
  * annotations whose width doesn't push notes apart;
  * pedal markings whose text is wider than the gap to the next note;
  * the ending (volta) offset;
  * the vibrato line.
* **Exported VexFlow code** uses VexFlow 5 names, and an exported hairpin now ends on its end note.
* **For library users.** `VexFlow` in the library's exports is now VexFlow 5. Code that used VexFlow 4 names directly has to move to VexFlow 5's camelCase names. `TextFormatter` is Smoosic's own, as before. New: `getBoxFallbacks`.

## 12-13-2026
Transposing a note a half step at a time no longer jumps an octave in flat keys.

* **Fixed.** In flat keys like Eb, B natural is spelled Cb. Moving on from a Cb with '=' or '-' jumped an octave: Bb4 went up to Cb5 and then C6, and Cb5 went down to Bb5. B# in sharp keys dropped an octave the same way. Adding an interval to a Cb or B# note had the same problem.
  * The step is now counted from the pitch as it sounds (Cb5 sounds as B4), not as it is written.

## 12-11-2026
A transposed part's key in C#/Db or F#/Gb can take either name (GitHub issue #87).

* **Default.** A transposed part key with two names now follows its concert key: a sharp concert key gives the sharp name, a flat one the flat name. For example, a Bb clarinet in concert B reads in C#. A concert key of C still gives C# and F#.
  * Before, the part key was C#, except that it became Db when the concert key's name contained a b (every flat key, and B). The other pair was always F#.
* **Enharmonic key.** The Instrument dialog has a new "Enharmonic key" setting. It gives a transposed part key the other name: Db rather than C#, Gb rather than F#, or the opposite. The notes are spelled to match.
  * It applies to every measure the instrument plays, and keys with one name don't change.
  * The setting is kept through saving, undo, paste, added measures, key changes, instrument changes, concert-pitch display and part views.
  * The concert key never changes, for example for a horn in concert Gb.
* **Fixed:**
  * Gb on a staff that isn't transposed is no longer shown as F#.
  * MusicXML import reads 5 and 6 flats as Db and Gb; it read them as C# and F#. A transposed part keeps the key it is written in.
  * Undoing a change across several measures no longer moves a transposed part's key by its transposition.
  * Undoing an instrument change puts back the instrument too.
* **Schema.** `SmoInstrument.enharmonicKey` (SmoSchema 2.4.0), saved only when on. Older scores load with it off.
* **API changes.**
  * `SmoMusic.vexKeySigWithOffset` and `vexKeySignatureTranspose` take an optional `enharmonic` argument, and there's a new `SmoMusic.enharmonicKeyPairs`.
  * New: `SmoInstrument.enharmonicKey`, `SmoMeasure.enharmonicKey` (display state, not saved), `SmoSystemStaff.enharmonicKeysFromPartKeys`, `XmlToSmo.keyForFifths` and `UndoBuffer.concertKeyOf`.
  * `SmoInstrument.eq` compares the boolean settings too.

## 12-08-2026
A measure keeps its left padding, and the rest of its format, through paste and undo (GitHub issue #10).

* **Paste.** Pasting into a measure keeps that measure's format. Before, the measure lost its padding.
* **Undo.** Undoing a change to a measure keeps the measure's format.
  * Undoing a format change puts the old format back, in the score as it is saved too.
  * When a part is shown, undoing a format change puts back the part's own format.
* The score is saved as before: formats are still saved once for the score and once for each part, not with each measure.
* **API changes.**
  * New in `UndoBuffer`: `addPartFormat` and `restoreMeasureFormat`.
  * `UndoBuffer.serializeMeasure` adds the measure's `format`, and `SmoMeasure.cloneForPasteOrUndo` copies it.

## 12-06-2026
MIDI import handles several voices in one track (GitHub issue #4).

* **Voices.** A note that is still sounding when another starts no longer gets cut short and merged into a chord with it.
  * It goes in another voice of the same staff, up to 4 voices.
  * The part already sounding keeps its voice. Parts that start together go highest first. When two lines move at the same moment, each continues in the voice closest in pitch.
  * A part that would need a fifth voice is left out, and the other voices are unchanged.
  * A voice appears only in measures where it plays, or below a higher voice that plays. It is filled with rests to the end of the measure.
  * Ties and triplets are found in each voice.
* **Played MIDI.** An overlap shorter than half the quantize value (a 32nd with the default 16th) counts as legato, and stays in one voice. Notes that start and end within that distance of each other are one chord.
* **Matching.** Each release ends the earliest unreleased note of its pitch and channel. Before, a release could drop other notes of the same pitch.
* **Time signatures from the file are used.** Before, every file imported in 4/4.
  * Each measure is as long as the time signature where it starts, so a pickup measure is the right length.
  * A change of time signature, tempo or key partway through applies from where it occurs.
* **Fixed:**
  * A note starting on a bar line is no longer tied to the note before it.
  * A note held over several bar lines is tied in every measure.
  * A format 0 file with several channels keeps each channel's timing.
  * The clef is chosen from all voices.
* **API changes.**
  * New in `MidiToSmo`: `collectNotes`, `groupChords`, `assignVoices`, `voiceEvents`, `assembleMeasures`, `restsFor`, `tolerance`, `maxVoices` and `standardLengths`. These replace `collapseMidiEvents` and `pushPopMidiEvent`.
  * `createNotesFromEvents` takes a voice number, and `tieMap` entries are `{ measure, voice }`.
  * New types: `MidiImportedNote`, `MidiImportedChord` and `MidiTieEnd`.

## 12-05-2026
Grace notes and ornaments play the way they are written (GitHub issue #1).  The score player and MIDI export play the same notes.

* **Grace notes** sound on the beat, taking their time from their own note; they no longer shorten the note before them.
  * Grace notes take half of the main note's value together, shared by their written values, so a 16th is shorter than an 8th.
  * When every grace note is slashed they are quick: each a quarter of its written value, and together at most a quarter of the main note.
  * They play even when the main note is staccato, tenuto or marcato.
* **Ornament accidentals** (set in Notes > Ornaments since #79) change the upper or lower neighbour the ornament plays.  Without them, the neighbours follow the key signature.
* **Ornaments:**
  * The lower mordent (`mordent_inverted`) plays main, lower, main.  The inverted turn plays lower, main, upper, main.  Before, both played like their upper forms.
  * Delayed ornaments play after the main note: a delayed turn or mordent comes at the end of the note, and a delayed trill starts halfway through.
* **Chords:** only the top pitch of a chord is ornamented, and the other pitches hold.  Before, a trill on a chord played each pitch's trill one after another.
* **Compound ornaments** are played out note by note.  These figures are Smoosic's own choice; U is the upper neighbour, M the main note and L the lower neighbour:
  * prallprall: M U M U M
  * lineprall: U (leaning), then M U M
  * upprall: L M, then a trill
  * upmordent: L M U M
  * downmordent: U M L M
  * prallup: a trill ending L M U M
  * pralldown: a trill ending U M L M
* **Ornaments on tied notes** are played over the whole tie.
* **Fixed:** B sharp (and B double sharp, C double flat) played and exported an octave off, and transposed or sorted in chords as if it were an octave off.  Ornament neighbours no longer take the main note's microtone.
* **API changes.**
  * `PlayedNote.holdPitches`: pitches that start with a played note and hold to the end of the note.
  * `PopulateAudioData` is exported from the library.
  * New functions in `updateAudio.ts`: `realizeNote`, `graceNotesPlayed`, `ornamentPlayed`, `playedOrnament` and `ornamentNeighbour`.  These replace `updateForOrnaments`.

## 12-04-2026
Ornament accidentals and delayed ornaments (GitHub issue #79, split from #1), and finger and string numbers (#15).

* **Ornament accidentals:** Notes > Ornaments has an accidental above and an accidental below for trills, mordents and turns, drawn small over and under the ornament.  The controls appear when a selected note has one of those ornaments (#79).
* **Delayed ornaments:** the Delayed switch in the same dialog draws the trill, mordent or turn after the note, halfway to the next one.  This is the ornament's existing `offset: "after"`, which could be saved but not set (#79).
* **Finger and string numbers:** Notes > Fingering has a row for each pitch of the selected note, lowest first, with a finger number (0 to 5, or T for the thumb), a string number (1 to 8) and a position for each.  OK sets them on all the selected notes, pitch by pitch.  By default finger numbers are stacked above the note, or below it in a lower voice; string numbers are circled, above the note.  Adding or removing a chord pitch keeps each number on its pitch (#15).
* **Fixed:** VexFlow drew an ornament's accidentals to its left, and a delayed ornament before its note in a measure with a clef or time signature.
* **Saved form** (described in SmoSchema 2.3.0):
  * An ornament saves `accidentalAbove` and `accidentalBelow` (`"#"`, `"b"`, `"n"`, `"##"`, `"bb"`) when they are set.
  * A note saves `fingering`: `{ "ctor": "SmoFingering", "entries": [{ "pitchIndex": 0, "finger": "1", "stringNumber": 5, "stringPosition": "below" }] }`.  Positions are saved by name; an empty finger, string 0 and the default position aren't saved.
* **API changes.**
  * `SmoOrnament.accidentalAbove`, `accidentalBelow`, `accidentals`, `hasOptions()`; `SmoOrnamentOptions`.
  * `SmoFingering` (with `positions`, `normalize`, `entryFor`) and `SmoFingeringEntry`; `SmoNote.fingering`, `setFingering`, `remapFingering`, `removePitchAt`.  `SmoNote.sortPitches` and `toggleAddPitch` keep finger and string numbers on their pitch.
  * `SmoOperation.setOrnamentOptions` and `setFingering`; view operations `setOrnamentOptions` and `setFingering`.

## 12-03-2026
Grace notes can be edited like notes (GitHub issue #73 and #74–#77).

* **Grace note mode:** select a grace note (click it, or Alt+arrow) and the Grace Notes dialog opens.  It stays open while you work, and the keys act on the selected grace notes.  The arrow buttons move between the grace notes and stop at the first and last; **+** adds a grace note after the selected one and selects it; **x** deletes the selected grace notes; **Slur to note** slurs the first selected grace note to its note; **Slash** is as before.  Notes > Grace Notes on a note without grace notes adds one and opens the dialog on it.  Close, Escape, or selecting a note ends the mode (#74).
* **Keys on grace notes:** pitch letters, intervals (chords), Shift+Up/Down to pick a pitch of a grace chord, transpose, `,` `.` (halve, double) and `<` `>` (undot, dot), and Delete act on the selected grace notes.  The left and right arrows move between them, Shift+arrow selects more.  Grace notes are out of time, so a length change changes only the grace note.  Shift+G selects the grace note it adds (#75).
* **Beam breaks between grace notes:** `x` breaks the beam after the selected grace notes (or joins it again), and `X` beams them together.  A grace note of a quarter or longer is never beamed (#76).
* **Slurs on grace notes:** Lines > Slur with several grace notes selected slurs from the first to the last; with one, from it to its note.  A slur can also end on a grace note.  Adding or deleting grace notes keeps slurs on the same grace note; a slur on a deleted grace note moves to its note.  Slurs on grace notes are drawn small, from note head to note head (#77).
* **Fixed:** Shift+arrow over grace notes picked the wrong grace note when the selection didn't start at the first one.  Clicking a grace note of the selected note was taken by the note entry cursor.  Paste kept only one of several slurs ending on the same note.  Making a slur when a chord pitch that the slur's first note doesn't have was selected failed.
* **Saved form** (described in SmoSchema 2.2.0):
  * Grace notes save `beamState` by name (`"end"`, `"continue"`, `"secondary"`) instead of `endBeam`.  A score saved with `endBeam: true` loads as `"end"`.
  * A slur's `startSelector` or `endSelector` with a single `pitches` entry points at that grace note of the note.  New slurs between notes save `pitches: []`.  When a score is loaded, a slur's `pitches` entry on a note without grace notes is cleared (three library slurs have one, left from the pitch selected when they were made).
* **API changes.**
  * `SmoGraceNote.beamState`, `SmoGraceNote.beamStates` and `SmoGraceNote.dots`; `SmoSlur.graceIndex()`; `SmoSystemStaff.clearStaleSlurPitches()` and `sameSlurEnds()`.
  * `SmoNote.addGraceNote(graceNote, offset)` now inserts at `offset` (it used to add at the end).
  * `SmoOperation.addGraceNote` and `removeGraceNote` keep slurs on the same grace note; new `removeGraceNotes`, `graceSlursAt`, `updateGraceSlurs`, `dotGraceNoteDuration`, `undotGraceNoteDuration`, `setGraceNotePitch`, `addGraceNoteInterval`, `setGraceBeamState`, `toggleGraceBeamBreak`, `beamGraceNotes` and `createGraceSlur`; `transposeGraceNotes` takes a pitch index.
  * Tracker: `getSelectedGraceIndices`, `selectGraceNotes`, `moveGraceNoteSelection`, `getGracePitchIndex`.  View operations: `moveGraceNoteSelection`, `endGraceNoteMode`, `slurGraceNoteToNote`.
  * `InstallDialog` takes `modeless` (and `replacedCb`) for a dialog that leaves the keyboard and mouse with the score.

## 12-01-2026
Guitar tablature does what VexFlow's tab examples show (GitHub issue #64 and #66–#71).

* **Articulations and annotations** on a note are drawn on its tab note too.  An articulation with an automatic position goes above the tab stave (#66).
* **Fret text:** Notes > Fret Text shows text, such as `x` for a muted string, instead of the fret number for a pitch.  The other frets still follow the pitches, and transposing keeps the text on the same pitch (#67).
* **Hammer-ons, pull-offs, slides and taps:** Lines > Tab tie adds one between each pair of adjacent selected notes.  Click a tie to change its kind or text.  These could already be saved, but weren't drawn (#68).
* **Vibrato:** Lines > Vibrato draws a wavy line over the selected notes, on any staff, and over the tab stave too.  Click it to make it harsh (#69).
* **Bends:** Notes > Bend adds a bend to the tab note: steps up or down, labelled "Full", "1/2" and so on (#70).
* **Hide the music stave** above a tab stave, in the Guitar Tablature dialog, or for the whole staff in View Staves (the View button, or Parts > Show/Hide Staves).  On screen it is drawn faint, so you can still edit it; it's left out when you print, and the tab stave takes its place (#71).
* The tab-only menu entries (Tab tie, Fret Text, Bend) appear only when a selected note has a tab stave.
* **Fixed:** a tab note saved with the `x` note head now shows X; it was saved but never drawn.  Undoing a change to a tab stave (adding, editing or removing it) did nothing; it now works.
* **Saved form** (described in SmoSchema 2.1.0): `fretText` (`SmoFretText`) and `bend` (`SmoBend`, step types by name) on notes, `SmoVibrato` among staff modifiers, and `hideMusicStave` on tab staves.  Scores that don't use them save exactly as before.
* **API changes.**
  * New classes `SmoFretText`, `SmoBend` and `SmoVibrato`; `SmoNote.setFretText`/`clearFretText` and `setBend`/`clearBend`.
  * `SmoTabTie.kind` (get and set) and `SmoTabTie.paramsForKind()`, with the type `SmoTabTieKind` and the list `SmoTabTieKinds`.
  * `SmoTabStave.hideMusicStave`.
  * `SmoSelection.hasTabStave(selections)`.
  * `SmoOperation.tabTiePairs`, `addTabTies`, `createVibrato`, `setFretText` and `setBend`; view operations `addTabTies`, `addVibrato`, `setFretText`, `setBend` and `setMusicStaveHidden`.
  * `VxMeasure.noteToTabMap` and `VxSystem.getVxTabNote()`; `SuiFormatterParameters.printing`.

## 11-29-2026 (3)
Saved scores match the SMO schema, and the library is up to date (GitHub issues #59–#62).

* **The schema lives in [SmoSchema](https://github.com/Smoosic/SmoSchema) only.**  It now describes everything Smoosic saves, with the names the code uses, and has a strict mode that rejects anything it doesn't describe.  The copy in `tools/` is removed.  Smoosic's tests check saved scores against it in strict mode: a new score, a score that uses every feature, and every score in the library.
* **What a saved score looks like** (`.smz`, and the 'Validation' `.json`):
  * Enumerations are saved as names (`"endRepeat"`, `"CRESCENDO"`, `"chord"`) instead of numbers.  The names are the keys of each class's own map, such as `SmoBarline.barlines`.
  * Coordinates and offsets (lyric and annotation offsets, text positions, slur and tie control points and so on) are saved as whole numbers.  Font sizes, page sizes, margins and scales keep their fractions.
  * Display state isn't saved: a note's fill, a measure's active voice, and the screen boxes of a part's measure formats.  Copy, paste and undo still keep them.
  * Lyric and text fonts save only family, size, weight and style.  Score text no longer saves the generated ids that collected in its classes on every save.
* **Older scores load as before**, from files, the library, browser storage and autosave: enumerations saved as numbers, numbers saved as text, and the older font and class forms are read and saved again in the current form.
* **The library** ([SmoScores](https://github.com/Smoosic/SmoScores)) is saved as `.smz` with the current Smoosic.  About 30 scores and MusicXML samples that weren't listed are in the library now, the shows (plays and movies) have their own list, and every link works.  `npm run convert:library -- <files or folders>` converts scores with the same code the app uses to open and save.
* **Fixed:** a pedal marking's release mark setting was not saved.  A measure format could not load `false` for 'justify' or 'pad all in system'.  A tuplet that contained no notes (in an older score) is left out when the score loads.
* **API changes.**
  * Classes with enumerations have a static `serializedEnums` (attribute → name map).  Objects still hold numbers in memory; only the saved form changes.  Constructors accept the names, the numbers, and numbers as text.
  * `SmoTextGroup.paginations.EVENT` is renamed `EVEN`.
  * `SmoTextBlockSer.position` is a name (`string`); older numbers still load.
  * New: `SmoNote.hiddenFillStyle`, `SmoMeasure.displayAttributes`, `SmoScore.fontSerializedEnums`, `SmoTextGroup.blockSerializedEnums`, `SmoScoreText.classesToSave()`, `UndoBuffer.addDisplayState()` and `addMeasureDisplayState()`, and in `smoSerialize`: `serializeEnums`, `deserializeEnums`, `coerceTypes`, `roundAttributes`, `serializeFontInfo`, `serializeFontInfoNonDefault`.
  * `SmoNote.clone` and `SmoMeasure.clone` copy the fill and the active voice separately, since they aren't saved.
* **For contributors:** the project constitution now says that a feature which changes what is saved updates the schema in SmoSchema, and the strict schema tests (`test:schema-default`, `test:schema-features`, `test:schema-library`, `test:enum-migration`) keep the two in step.

## 11-29-2026 (2)
Fixes for dialog problems found by the dialog checks (GitHub issues #45–#52).

* **Score Layout** now keeps changes to note spacing, zoom and measures per system when the score is saved, and Cancel undoes them (#45).
* The **Lyrics**, **Chord Changes** and **Annotation** editors put text in the score as you type, so they now offer one **Close** button instead of OK and a Cancel that did nothing (#46).
* The **Pitches** dialog acts on the notes you selected.  It used to move the selection to the next note when it opened.  The letter buttons still move on after setting a pitch, as typing the letter does (#47).
* **Library** shows a message when the music library cannot be loaded (for example offline), instead of doing nothing (#48).
* Text brackets (crescendo, ritard, 8va and so on) are kept in one place in the staff, so Cancel in the text bracket dialog no longer moves them, and replacing a bracket no longer leaves the old one behind.  Scores saved before this load as before (#50).
* Also from outside contributors: the Durations and Grace Notes dialog buttons have proper ids (#51), and Chord Changes opens on the note's existing chord (#52).
* **API changes.**
  * `SmoSystemStaff`: text brackets are always in `textBrackets`, never in `modifiers`; `addStaffModifier` puts them there.  `removeTextBracket` now removes the bracket (it used to add a copy), and `addTextBracket` replaces a bracket with the same endpoints and keeps its id.  `getModifiersAt` includes text brackets.
  * `SmoLibrary.load()` now throws when the library cannot be fetched (it used to never finish).
  * New: `SuiXhrLoader.loadTextAsync()`, `SmoStaffTextBracket.isTextBracket()`, and an optional `headline` argument to `showLoadError`.

## 11-29-2026
Browser checks for every major dialog, and three dialog fixes they found.

* The [Demos](https://github.com/Smoosic/Demos) checks now open 44 of Smoosic's dialogs in the full editor, the way a user does (menus, ribbon, keys, or selecting a marking), and check that each one shows its controls, changes the score, and that Cancel, OK and Remove do what they should, with no errors.  They run with the other Demos checks: `npm run test:demos` here runs them against this checkout, so a dialog broken by an unrelated change shows up before it is published.
* **Fixed:** in the Note Heads and Stems dialog, the head shape buttons (X, triangles, diamond, square) turned the note into a rest instead of changing its head.
* **Fixed:** Cancel in the Score Information dialog did not undo the changes.
* **Fixed:** the Ornaments dialog showed its title in quote marks.
* Other problems the checks found are listed in `specs/045-dialog-regression-tests/issues.md` for later; among them, Score Layout changes to note spacing, zoom and measures per system are not saved and Cancel does not undo them, and Cancel does not undo text typed in the lyric, chord and annotation editors.
* No API changes.

## 11-28-2026 (2)
Removed the old versions of dialogs that have been replaced.

* Most dialogs were rewritten some time ago, but the old versions they replaced were still in the source and still exported, though nothing opened them.  They are now gone.  The app works exactly as before.
* The **Tie** dialog is rewritten in the current style.  It has the same settings: for each pitch, which pitch of the next chord it is tied to (or no line), the two control points, the two X offsets, the Y offset and the tie spacing.  Changing the lines and then clicking Cancel now puts them back too.
* The slur, hairpin, pedal marking, volta, text bracket and rehearsal mark dialogs no longer go through a separate adapter object; each dialog keeps its own state.  They work as before.
* No built-in dialog uses the older dialog framework any more, but your own dialogs still can: `SuiDialogBase`, `SuiDialogAdapterBase`, `SuiComponentAdapter`, `createAndDisplayDialog`, `DialogDefinition` and the `Sui…Component` controls are unchanged (the Demos project's custom dialog example still works as it was).
* **API changes.**  These exports are removed:
  * `SuiInsertMeasures`: use `SuiInsertMeasuresVue`.
  * `SuiTempoDialog`: use `SuiTempoDialogVue`.
  * `SuiKeySignatureDialog`: use `SuiKeySignatureDialogVue`.
  * `SuiSlurAttributesDialog`: use `SuiSlurAttributesDialogVue`.
  * `SuiHairpinAttributesDialog`: use `SuiHairpinAttributesDialogVue`.
  * `SuiPedalMarkingDialog`: use `SuiPedalMarkingDialogVue`.
  * `SuiVoltaAttributeDialog`: use `SuiVoltaAttributeDialogVue`.
  * `SuiTextBracketDialog`: use `SuiTextBracketDialogVue`.
  * `SuiLibraryDialog` and `SuiLibraryAdapter` (the module `ui/dialogs/library`): use `SuiLibraryDialogVue`.
  * `SuiCustomTupletDialog`: use `SuiCustomTupletDialogVue`.
  * `SuiTabStaveDialog` and `SuiTabStaveAdapter`: use `SuiTabStaveDialogVue`.
  * `SuiTabNoteDialog` and `SuiTabNoteAdapter` (the module `ui/dialogs/tabNote`): nothing replaces them; they were not used.
  * `SuiAudioSettingsDialog` and `SuiAudioSettingsAdapter` (the module `ui/dialogs/audioSettings`): nothing replaces them; they were not used.
  * `SuiTieAttributesDialog`, `SuiTieAdapter` and the `TieMappingComponent` control: use `SuiTieAttributesDialogVue`.
  * `SuiSlurAdapter`, `SuiHairpinAdapter`, `SuiPedalMarkingAdapter`, `SuiVoltaAdapter`, `SuiTextBracketAdapter` and `SuiRehearsalMarkAdapter`: open the dialog with its `Sui…DialogVue` function instead.  The modules `ui/dialogs/slur`, `hairpin`, `pedalMarking`, `volta`, `textBracket`, `rehearsalMark` and `tie` are gone.  The types `SlurNumber`, `SmoHairpinNumberParams`, `SmoVoltaNumberParam` and `TieNumber` are now exported from the `…Vue` modules.
  * `initDialogTranslationElements()` is kept but now does nothing.
  * The adapters that the tempo, key signature, custom tuplet and beam group dialogs use are kept.

## 11-28-2026
Regression checks in the Demos project, and two fixes they found.

* The [Demos](https://github.com/Smoosic/Demos) project builds and runs against Smoosic 2.0.5 again, and its demo pages are now automated browser checks: every page must finish without errors, QUnit logic checks test the packaged library (saving and loading SMO, MusicXML and MIDI, edits and undo), and each page of eight reference scores and four scripted demos is compared with an approved picture.  The checks run offline.  `npm run test:demos` here builds the Demos against this checkout and runs them all; run it after `npm run build`, before publishing.  Two new demos show recent features: changing the time signature with Preserve music, and beam groups.
* **Fixed:** saving MusicXML failed in current Chrome and Edge, which have removed XSLT (`XSLTProcessor is not defined`).  The file is now indented without it.
* **Fixed:** in application mode, a sound font that could not be loaded (for example with no network) ended in an uncaught error.  Smoosic now warns and goes on without that instrument's samples.
* **API changes.**  From this entry on, changes to public signatures that could break code using the library are listed here.
  * `SuiScoreViewOperations.setGlobalLayout(layout, previousLayout)`: the previous layout is now required (changed before 2.0.5), so that score text can be moved to match.  Take it with `score.layoutManager.getGlobalLayout()` before changing the layout.
  * `smoSerialize.indentXml(xmlDoc)` is new.

## 11-28-2026
Keep the note caret's preview and drag when the score is drawn again.

* About a second after an edit the score is laid out again, and the caret is drawn again with it.  That removed the preview note under the mouse until the mouse moved, and dropped a pitch that was being dragged, so releasing the button did nothing.  The caret now keeps both when it is drawn again on the same note.  If the note has moved away from the mouse, the preview is removed, as it is when the mouse leaves the caret.

## 11-26-2026
Redraw only what an edit changed.

* After an edit, the whole line (system) the edit is on is drawn again at once.  Slurs, ties and hairpins that cross a barline, markings on the other staves, and lyric alignment are now right immediately.  Before, only the edited measure column was drawn, and the rest was corrected about a second later.
* When editing pauses, the score is laid out again as before, but only the lines whose layout changed are drawn.  An edit that does not change the layout, such as changing a pitch, draws nothing more and shows no progress bar.  Before, the edited page was drawn again after every edit, and in horizontal mode nearly every line.
* When only some lines are drawn, they are drawn in one step with no progress bar, as long as that takes no more than a tenth of a second.  An edit that makes a line taller, such as a note far above the staff, moves the lines below it on the page; they now change at once instead of one after another.  A longer pass shows the progress bar for its remaining lines.
* When laying out the score is quick (no more than a twentieth of a second, which covers small and medium scores), it is laid out right after each edit, and the lines the edit moved are drawn in the same step as the edit, not a second later.  That step draws for at most a tenth of a second; anything left is drawn when editing pauses.  On larger scores the layout still waits for the pause.
* The refresh button, loading a score, adding or removing measures and staves, and layout changes still draw every line, with the progress bar.
* For people using Smoosic as a library: set `incrementalRedraw` to `false` on the `SuiScoreRender` to draw every line on each pass, as before.  `unpacedDrawTime` is how many milliseconds a pass over some of the lines may draw without a pause; set it to `0` to draw one line per animation frame, as before.  `editLayoutTime` is the longest layout, in milliseconds, that is run right after an edit; set it to `0` to lay out only when editing pauses, as before.  `SuiScoreRender.drawLine` draws one line, and `replaceLines` draws and measures a list of lines.  `SuiScoreRender.measuresToMap` is now a `Map` keyed by line.  `_renderNextSystem` and `_renderNextSystemPromise` are gone; `renderAllMeasures` draws the lines and `finishPass` ends the pass.  With `SuiScoreRender.debugMask` set, each pass logs the lines it draws and how long it took.

## 11-26-2026
Fix text selection while dragging a note.

* Dragging a note to change its pitch made the browser select text and other parts of the score.  The style that switches selection off in the score named a container class that the page no longer uses.

## 11-24-2026
Preserve music when changing the time signature.

* The **Time Signature** dialog no longer changes the score while it is open.  Editing the time signature, the display options, **Apply To** or the new **Preserve music** box only collects your choices; they are applied together when you click **OK**, as one undo step.  Cancel leaves the score untouched.  Clicking OK when the measures already have that time signature does nothing.
* **Preserve music** is ticked by default.  The music in the measures you chose is laid out again in the new time signature, with the same notes in the same order, and measures are added after them if the new time signature holds less time.  Two measures of 4/4 changed to 3/4 become three measures of 3/4, with a rest at the end of the last one.  Measures are never removed: if fewer are needed, the spare ones are filled with rests.  This works the same in every staff, so the staves stay lined up.
* A note that crosses a new bar line is split into tied notes, and a rest is split into rests.  Anything attached to the note (dynamics, lyrics, chords, articulations and so on) stays on the first part.  A tuplet is kept whole: if it does not fit in what is left of a measure, the rest of the measure is filled with rests and the tuplet starts the next one.  Slurs, ties and hairpins stay on the same notes.  Hand-placed beaming in the changed measures is reset to automatic.  The measures after the ones you changed keep their own time signature and music.
* A time signature with several parts, such as 3/4+2/4, alternates between them from measure to measure, and the music fills each measure to its own length.
* **Untick Preserve music** for the old behavior: the new time signature is applied to the measures in place, the music that fits is kept, and the rest is dropped.  Changing only the display options, or choosing a time signature with the same length (2/2 for 4/4), never moves any music.
* For people using Smoosic as a library: `SmoOperation.rebarMeasures` (and `rebarMeasures` in `smo/xform/rebar`) re-bars a range of measures, `SmoOperation.timeSignatureChanges` and `timeSignatureKeepsLength` read what a change would do, `timeSignatureRange` finds the measures for Apply To, and `SuiScoreViewOperations.setTimeSignature` takes an optional second argument `{ applyTo, preserveMusic }`.  Called with one argument it works as before.  `SmoScore.addMeasure` takes an optional second argument, the measure the new one copies its settings from.

## 11-16-2026
Delete Special.

* The **Edit** menu has a new **Delete Special...** command, next to Paste Special.  It opens a dialog with a checkbox for each kind of marking you can remove from the selected notes: **Dynamics, Lyrics, Annotations, Chords, Articulations, Ornaments, Grace Notes, Arpeggios and Microtones**.  Nothing is ticked at first.  Tick the kinds you want and confirm, and they are removed from every selected note.  The notes' pitches and rhythms are not changed, and neither are the kinds you did not tick.
* Lyrics, annotations and chord symbols are separate choices: removing one never removes another.  **Lyrics** removes every verse.  **Microtones** removes the microtones but keeps the pitches.
* It is one undo step.  If nothing is ticked, or the selected notes have none of the ticked kinds, nothing happens and no undo step is made.
* For people using Smoosic as a library: `SmoOperation.deleteNoteAttributes`, `SmoOperation.countNoteAttributes` and `SmoOperation.deleteAttributeKinds` work on selections, `SuiScoreViewOperations.deleteNoteAttributes` does it on the current selection as one undo step, and `SuiDeleteSpecialDialog` is the dialog.

## 11-15-2026
Dynamics dialog: font size, and the old dialog is removed.

* The **Dynamics** dialog has a new **Font Size** field, from 1 to 99.  The marking is redrawn as you change it, on every selected note.  Cancel puts the size back, like the other fields.  Scores saved before this open with the same size as before (30).
* For people using Smoosic as a library: the old `SuiDynamicModifierDialog` and `SuiDynamicDialogAdapter` classes are removed.  The dialog people use is `SuiDynamicModifierDialogVue`, and `SuiModifierDialogFactory` still opens it for a `SmoDynamicText`.  `SmoDynamicText` has `minFontSize`, `maxFontSize` and `isValidFontSize()`.

## 11-9-2026
Fill Measures.

* The **Measure** menu has a new **Fill Measures** submenu that replaces the selected measures with rests.  **This removes all the notes and voices in those measures**, and the slurs, ties, hairpins and text that were attached to them.  The measure's time signature, key, clef, tempo, barlines, endings and other settings are kept.  It is one undo step.
* **Whole Rest** uses the largest rest that fits: a whole rest in 4/4, a dotted half rest in 3/4 and 6/8, a double-dotted half rest in 7/8.  When no single rest fits, it adds the next largest until the measure is full, so 5/8 is a half rest and an eighth rest.
* **Beats** uses a rest for each beat: quarter rests in 4/4, 2/4 and 3/4, and dotted quarter rests in 6/8, 9/8 and 12/8.  In meters like 5/8 and 7/8 the last rest is the largest that fits what is left.
* **Eighth Rests** uses eighth rests, and a smaller rest at the end if less than an eighth is left (5/16), so a measure is never left short.
* A pickup measure keeps its length, and each selected measure is filled for its own time signature.
* For people using Smoosic as a library: `SmoOperation.fillMeasures` and `SuiScoreViewOperations.fillMeasures` do the fill, and `fillRestDurations` in `smo/xform/measureFill` works out the rests.

## 11-8-2026
Beam groups for each measure, and dotted notes beam together.

* The **Beams** menu has a new **Beam Groups** command.  Use **Add group** (+) to add a beam group for each part of the measure, and set each one from 1 to 4: for a measure of 5/8 add two groups and set them to 3 and 2.  Each number is the longest beam group, in eighth notes (sixteenth notes in x/16 time).  The first number is used for the first beam group, the second for the second group, and so on.  If the measure has more groups than numbers the list starts over, so `3` in 12/8 gives four groups of three and `3, 2` in 10/8 gives 3 + 2 + 3 + 2.  Leave it empty to use the default for the meter.
* Choose where it applies: **Selected measures** or **Whole score**.  Applying a grouping replaces any hand-placed beams in those measures.  Beam Selections in a measure with a grouping keeps the beam you make across the group boundaries, so you can beam the last three notes of a 5/8 measure grouped 3 + 2 and get 2 + 3.
* The **Beams** menu is reorganized.  **Quick Beam** is a submenu with **Beam Selections**, **Unbeam Selections** and a new **Autobeam Selections**, which removes any hand-placed beam breaks and joins from the selected notes so they beam automatically (by the measure's beam groups, if it has them).  **Stem Direction** is a submenu with **Stems Up**, **Stems Down** and **Stems Auto**, replacing the single choice that stepped through the three.  The keys are unchanged, so Shift-B still steps through up, down and auto.
* Measures with no grouping beam exactly as before, and scores saved before this open unchanged.  The score-wide default beam length in the preferences is still used for those measures.
* In duple time, groups of notes that include a dotted note, such as dotted eighth and sixteenth, or double-dotted eighth and thirty-second, now beam together across the beat, as far as half a measure.  Runs of plain sixteenths still beam by the beat.
* For people using Smoosic as a library: the grouping is a measure modifier, `SmoBeamPreferences` (a list `groups`), set with `SmoMeasure.setBeamGroups()` and read with `getBeamGroups()`.  `SmoOperation.setBeamGroups` and `setAllBeamGroups` set it for selections or for the whole score, and `SuiScoreViewOperations.setBeamGroups` does so as one undo step.  The new modifier is in `tools/smoosic-schema.json`; the separate SmoSchema repository needs it too.

## 11-6-2026
Create Part dialog fixes.

* **Staff Location** now counts from 1 and goes up to one more than the number of staves in the score.  1 puts the new part first and the largest value puts it after the last staff, which is where it starts.  Before, the largest value could not be reached.
* A new part is never put inside a part that has two staves.  If the location is between a part's two staves, the new part goes after it.
* The dialog is titled **Create Part** and has **Name** and **Abbreviation** fields.  If you leave Name empty, the part is named for the instrument you chose, which is shown in the field as you change the instrument.
* Parts made with the dialog keep their text groups (Preserve Text Groups is on).  The default for parts made any other way is unchanged.
* A part with two staves is now created as one undo step, and its two staves are properly linked as one part.
* Putting a staff above others used to leave slurs, hairpins, brackets, groups and instrument settings of the staves below it pointing at the wrong staves.  They now follow their staves.  For people using Smoosic as a library: `SmoScore.addStaff` shifts these when it inserts above existing staves, and `SmoOperation.addPart` and `SuiScoreViewOperations.createPart` create a part at a location.

## 11-2-2026
Fix a crash in the Time Signature dialog.

* The alternate display string updated the score on every keystroke, so a half-typed value such as `3/` was drawn and crashed the renderer.  The dialog now waits until the string is a valid time signature, or empty.
* A display string must look like `3/4` or `3/8+2/4`.  `SmoTimeSignature.displayString` now reads as the empty string for anything else, so a bad value in a file can't crash the renderer either.

## 11-1-2026
Autosave and Recovery.

* While you work, Smoosic now keeps a rolling set of snapshots of the whole score in the browser's local storage.  The first change after a snapshot starts a timer, and when it runs out a new snapshot is taken.  A score that hasn't changed isn't snapshotted again, and quick edits make one snapshot, not many.  The oldest snapshots are dropped to stay within the number you choose, and if the browser runs out of room.  Quick Save is unchanged.
* The File menu has a new **Recovery** command.  It lists the snapshots, newest first, with the date, time and name of the score.  Pick one to load it.  Snapshots are not deleted by recovering, so you can try another.  If the open score has unsaved changes you are asked about them first, and the recovered score counts as unsaved until you save it to a file.
* Smoosic Preferences has a new **Autosave** section: minutes between autosaves (5 to 60, default 10) and autosaves to keep (1 to 20, default 10).  They are saved with the score as `autosaveInterval` and `autosaveCount` in the score preferences.  Scores saved before this opened with the defaults.
* The snapshots are shared by every score opened in the browser, so the count limits all of them together.
* For people using Smoosic as a library: `SmoScorePreferences` has the two new fields, and `SuiScoreView` has `listSnapshots()` and `recoverSnapshot(id)`.  The two new properties are in `tools/smoosic-schema.json`; the separate SmoSchema repository needs them too.

## 10-31-2026
Paste Special.

* The Edit menu has a new **Paste Special...** command, which replaces **Paste Chords**.  After a Copy, it opens a dialog where you choose which of the things attached to the copied notes to paste: dynamics, lyrics, annotations, chords, articulations and ornaments.  Only the kinds you choose are pasted.  Pitches, rhythms and everything else on the destination notes are left alone, so you can move these markings to another part, or another place in the same part.
* The dialog can either replace the markings the destination notes already have for the chosen kinds, or add to them.  In both cases a dynamic, or a lyric of the same verse, is never doubled.
* The copied and destination notes are lined up by elapsed time, the same way Paste Chords did.  With the same rhythm, that is note for note.  Chords are spelled for the destination if it is a transposing instrument; the other kinds are pasted as they are.
* For people using Smoosic as a library: `PasteBuffer.pasteChords` and the view's `pasteChords` are gone.  Use `pasteAttributes({ kinds: ['chords'], mode: 'replace' })`.  Unlike Paste Chords, replace mode also clears a destination note's chords when the copied note has none.
* `SmoNote.removeAllAnnotations` used to remove every lyric and chord as well as the annotations.  It now removes only annotations.

## 10-30-2026
Compressed score files.

* Scores now save as `.smz` (Smoosic zipped), a zip archive holding the complete score.  The file is much smaller than the `.json` we saved before.  The key-abbreviation dictionary is no longer used for new files, since compression does a better job.
* Open accepts `.smz` as well as `.json`.  Older `.json` scores, in the abbreviated form or the full 'validation' form, open as before.  A file is recognized by its contents, so a renamed file still opens.
* The 'Validation (large)' save option is unchanged: plain, complete, uncompressed `.json`.
* If a file can't be opened, a message says why and the current score is left alone.
* Scores saved as `.smz` can't be opened by older versions of Smoosic.  Use the validation format to share a plain text file.

## 10-27-2026
Better enharmonic spelling when transposing.

* Transposing, pasting into a different key, and choosing a default spelling for a note that is not in the key no longer use a table of spellings.  A note's *distance* from a key is how many sharps or flats you would have to add to the key signature to include it (from C, Bb is 1 flat away and A# is 5 sharps away).
* When notes are pasted or transposed to another key, they keep their distance from the key.  A C# in C becomes D# in D, an A# becomes B#, and an E natural in Eb becomes G# in G.
* A note that is not in the key is spelled with the fewest accidentals added to the key, and as a flat if the sharp and flat are equally far.  In C major, C# is now the default spelling instead of Db.
* Transpose Score now changes the key signature to match the interval, and also transposes grace notes.  Previously the key signature stayed the same.

## 10-8-2026
All new text formatting, new menu and dialog look-and-feel.

* Score-level text has never worked well in previous versios.  It was difficult to place, scale and update.  I incorporated a dedicated text editor (tiptap), and automated some landmark-type of text such as titles, automatic rescaling now works.
* Removed 'attached' score text, which becomes problematic as scores change and measures are added and removed, scales changed etc.  Replaced with 'annotations' which are note-level features implemented in vex-flow.
* Redesigned UI dialogs and menus, with help from Claude.

## Changes to Smoosic
This is a completely new Github repository dedicated to Smoosic, optmized for collaboration and feedback.  Now that the application itself is generally functional, I'd like to pull the open source community in a bit.

### April 8, 2026
Two major new features:
* mouse-note entry - create notes using the mouse, ala MuseScore.
* horizontal layout (continuous scroll) - non-paged view of your score.

#### Breaking changes:
New DOM structure.  Only domContainer parameter for application mode is required.   It can be a string ID or an element. Older versions required a more complicated DOM structure.

### October, 2024
Thanks to [Nenad Strangar](https://github.com/strangarnenad) we now have nested tuplets!

