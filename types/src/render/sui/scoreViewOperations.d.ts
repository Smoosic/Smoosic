import { SuiScoreView, updateStaffModifierFunc } from './scoreView';
import { SmoScore, engravingFontType } from '../../smo/data/score';
import { SmoSystemStaffParams } from '../../smo/data/systemStaff';
import { SmoPartInfo } from '../../smo/data/partInfo';
import { SmoMeasure } from '../../smo/data/measure';
import { KeyEvent, SvgBox, Pitch, PitchLetter } from '../../smo/data/common';
import { SmoRenderConfiguration } from './configuration';
import { SmoSystemGroup, SmoPageLayout, SmoGlobalLayout, SmoAudioPlayerSettings, SmoScorePreferences, SmoScoreInfo } from '../../smo/data/scoreModifiers';
import { SmoTextGroup } from '../../smo/data/scoreText';
import { SmoDynamicText, SmoGraceNote, SmoArticulation, SmoOrnament, SmoLyric, SmoArpeggioType, SmoClefChange, SmoTabNote, SmoFretTextEntry, SmoBendStep, SmoFingeringEntry, SmoOrnamentOptions } from '../../smo/data/noteModifiers';
import { SmoTempo, SmoVolta, SmoRehearsalMark, SmoMeasureFormat, SmoTimeSignature } from '../../smo/data/measureModifiers';
import { UndoBuffer } from '../../smo/xform/undo';
import { createStaffModifierType, MakeTupletOperation } from '../../smo/xform/operations';
import { BatchSelectionOperation, AddPartParams, DeleteAttributeKind } from '../../smo/xform/operations';
import { MeasureFillType } from '../../smo/xform/measureFill';
import { TimeSignatureApplyTo } from '../../smo/xform/rebar';
import { FontInfo } from '../../common/vex';
import { PasteAttributeOptions } from '../../smo/xform/copypaste';
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { StaffModifierBase, SmoInstrument, SmoInstrumentParams, SmoStaffTextBracket, SmoTabStave, SmoTabTieKind } from '../../smo/data/staffModifiers';
import { AutosaveEntry } from './autosave';
/**
 * How {@link SuiScoreViewOperations.setTimeSignature} chooses the measures and treats their music
 * @category SuiRender
 */
export interface SetTimeSignatureOptions {
    /** which measures to change.  Default is the selected measures */
    applyTo?: TimeSignatureApplyTo;
    /** re-bar the music into the new time signature, adding measures if needed.  Otherwise the music that fits is kept. */
    preserveMusic?: boolean;
}
/**
 * MVVM-like operations on the displayed score.
 *
 * All operations that can be performed on a 'live' score go through this
 * module.  It maps the score view to the actual score and makes sure the
 * model and view stay in sync.
 *
 * Because this object operates on the current selections,
 * all operations return promise so applications can wait for the
 * operation to complete and update the selection list.
 * @category SuiRender
 */
/**
 * The selected grace notes of one note, in the score and the store score
 * @internal
 */
export interface GraceEdit {
    selection: SmoSelection;
    altSelection: SmoSelection;
    indices: number[];
    grace: SmoGraceNote[];
    altGrace: SmoGraceNote[];
}
export declare class SuiScoreViewOperations extends SuiScoreView {
    constructor(config: SmoRenderConfiguration, score: SmoScore, undoBuffer: UndoBuffer);
    /**
     * Add a new text group to the score
     * @param textGroup a new text group
     * @returns
     */
    addTextGroup(textGroup: SmoTextGroup): Promise<void>;
    /**
     * Remove the text group from the score
     * @param textGroup
     * @returns
     */
    removeTextGroup(textGroup: SmoTextGroup): Promise<void>;
    /**
     * UPdate an existing text group.  The original is passed in, because since TG not tied to a musical
     * element, we need to find the one we're updating.
     * @param oldVersion
     * @param newVersion
     * @returns
     */
    updateTextGroup(newVersion: SmoTextGroup): Promise<void>;
    /**
     * load an mxml score remotely, return a promise that
     * completes when the file is loaded
     * @param url where to find the xml file
     * @returns
     */
    loadRemoteXml(url: string): Promise<any>;
    /**
     * load a remote score in SMO format
     * @param url url to find the score
     * @returns
     */
    loadRemoteJson(url: string): Promise<any>;
    /**
     * Load a remote score, return promise when it's been loaded
     * from afar.
     * @param pref
     * @returns
     */
    loadRemoteScore(url: string): Promise<any>;
    updateAudioSettings(pref: SmoAudioPlayerSettings): Promise<void>;
    /**
     * Global settings that control how the score editor behaves
     * @param pref
     * @returns
     */
    updateScorePreferences(pref: SmoScorePreferences): Promise<void>;
    /**
     * Update information about the score, composer etc.
     * @param scoreInfo
     * @returns
     */
    updateScoreInfo(scoreInfo: SmoScoreInfo): Promise<void>;
    addRemoveArpeggio(code: SmoArpeggioType): Promise<void>;
    /**
     * A clef change mid-measure (clefNote)
     * @param clef
     */
    addRemoveClefChange(clef: SmoClefChange): Promise<void>;
    /**
     * Modify the dynamics assoicated with the specific selection
     * @param selection
     * @param dynamic
     * @returns
     */
    addDynamic(selection: SmoSelection, dynamic: SmoDynamicText): Promise<void>;
    /**
     * Remove dynamics from the current selection
     * @param dynamic
     * @returns
     */
    removeDynamic(dynamic: SmoDynamicText): Promise<void>;
    /**
     * we never really delete a note, but we will convert it into a rest and if it's
     * already a rest we will try to hide it.
     * Operates on current selections
     * */
    deleteNote(): Promise<void>;
    /**
    * The lyric editor moves around, so we can't depend on the tracker for the
    * correct selection.  We get it directly from the editor.
    *
    * @param selector - the selector of the note with the lyric to remove
    * @param lyric - a copy of the lyric to remove.  We use the verse, parser to identify it
    * @returns render promise
    */
    removeLyric(selector: SmoSelector, lyric: SmoLyric): Promise<void>;
    /**
     * @param selector where to add or update the lyric
     * @param lyric a copy of the lyric to remove
     * @returns
     */
    addOrUpdateLyric(selector: SmoSelector, lyric: SmoLyric): Promise<void>;
    /**
     * @param selector the selector of the note with the annotation to remove
     * @param annotation a copy of the annotation to remove.  We use the verse, parser to identify it
     * @returns render promise
     */
    removeAnnotation(selector: SmoSelector, annotation: SmoLyric): Promise<void>;
    /**
     * @param selector where to add or update the annotation
     * @param annotation a copy of the annotation to add/update
     * @returns
     */
    addOrUpdateAnnotation(selector: SmoSelector, annotation: SmoLyric): Promise<void>;
    /**
     * Delete all the notes for the currently selected voice
     * @returns
     */
    depopulateVoice(): Promise<void>;
    /**
     * Change the active voice in a multi-voice measure.
     * @param index
     * @returns
     */
    _changeActiveVoice(index: number): SmoSelection[];
    /**
     * Populate a new voice with default notes
     * @param index the voice to populate
     * @returns
     */
    populateVoice(index: number): Promise<void>;
    swapVoices(voice1: number, voice2: number): Promise<void>;
    /**
     * Assign an instrument to a set of measures
     * @param instrument the instrument to assign to the selections
     * @param selections
     * @returns
     */
    changeInstrument(instrument: SmoInstrument, selections: SmoSelection[]): Promise<void>;
    /**
     * Set the time signature, in every staff.  With no options, it is set on the selected measures and the music
     * that fits in the new length is kept.  With options, the measures are chosen by `applyTo`, and with
     * `preserveMusic` the music of those measures is re-barred into the new time signature, adding measures if
     * the new one holds less time, so that no music is lost.  Nothing happens, and no undo step is made, if the
     * measures already have this time signature.  It is one undo step.
     * @param timeSignature actual time signature
     * @param options which measures, and whether to preserve the music
     */
    setTimeSignature(timeSignature: SmoTimeSignature, options?: SetTimeSignatureOptions): Promise<void>;
    private _setTimeSignatureInRange;
    /**
     * Move selected staff up or down in the score.
     * @param index direction to move
     * @returns
     */
    moveStaffUpDown(index: number): Promise<void>;
    /**
     * Update the staff group for a score, which determines how the staves
     * are justified and bracketed
     * @param staffGroup
     */
    addOrUpdateStaffGroup(staffGroup: SmoSystemGroup): Promise<void>;
    removeStaffGroup(staffGroup: SmoSystemGroup): Promise<void>;
    clearSystemGroups(): Promise<void>;
    /**
     * Hide or show the music stave above a staff's guitar tablature, for all of its tab staves.  Used by
     * the View Staves dialog; the Guitar Tablature dialog sets it for one tab stave.
     * @param storeStaff the staff's index in the full score
     * @param hide true to hide the music stave
     */
    setMusicStaveHidden(storeStaff: number, hide: boolean): Promise<void>;
    updateTabStave(tabStave: SmoTabStave): Promise<void>;
    removeTabStave(): Promise<void>;
    /**
     * Update tempo for all or part of the score
     * @param measure the measure with the tempo.  Tempo is measure-wide parameter
     * @param scoreMode if true, update whole score.  Else selections
     * @returns
     */
    updateTempoScore(measure: SmoMeasure, tempo: SmoTempo, scoreMode: boolean, selectionMode: boolean): Promise<void>;
    updateTabNote(tabNote: SmoTabNote): Promise<void>;
    /**
     * Set the text drawn on the tab stave instead of fret numbers, on the selected notes.  An empty list removes it.
     * @param texts text for each pitch position that has some
     */
    setFretText(texts: SmoFretTextEntry[]): Promise<void>;
    /**
     * Set the accidentals above and below, and delayed, on the trills, mordents and turns of the selected notes
     * @param options the fields to set; fields left out are unchanged
     */
    setOrnamentOptions(options: SmoOrnamentOptions): Promise<void>;
    /**
     * Set the finger and string numbers on the selected notes, by pitch position.  An empty list removes them.
     * @param entries one entry per pitch position that has a finger or string number
     */
    setFingering(entries: Partial<SmoFingeringEntry>[]): Promise<void>;
    /**
     * Set the guitar bend on the selected notes.  An empty phrase removes it.
     * @param phrase the steps of the bend
     */
    setBend(phrase: SmoBendStep[]): Promise<void>;
    removeTabNote(): Promise<void>;
    /**
     * 'remove' tempo, which means either setting the bars to the
     * default tempo, or the previously-set tempo.
     * @param scoreMode whether to reset entire score
     */
    removeTempo(measure: SmoMeasure, tempo: SmoTempo, scoreMode: boolean, selectionMode: boolean): Promise<void>;
    /**
     * The selected grace notes (grace note mode): the note in the score and the store score, the indices
     * of the selected grace notes, and the grace notes themselves in both scores.  Null if no grace note
     * is selected.
     */
    _graceEdit(): GraceEdit | null;
    /**
     * Undo for a change to a note's grace notes: the measure, and the slurs on its grace notes, whose
     * indices may change, as one undo step.
     * @returns the measure selections to redraw
     */
    _undoGraceChange(label: string, selection: SmoSelection): SmoSelection[];
    /**
     * Redraw after a grace note change and select grace notes of the note again, by index (an empty
     * list selects the note)
     */
    _finishGraceEdit(measureSelections: SmoSelection[], selector: SmoSelector, indices: number[]): Promise<void>;
    /**
     * In grace note mode, select the grace note before or after the selected one (the arrow buttons
     * and keys).  It stops at the first and last grace note.
     * @param offset -1 or 1
     */
    moveGraceNoteSelection(offset: number): Promise<void>;
    /**
     * End grace note mode: select the note the grace notes are on
     */
    endGraceNoteMode(): Promise<void>;
    /**
     * Slur from the first selected grace note to its note (the usual slur for a grace note)
     */
    slurGraceNoteToNote(): Promise<void>;
    _addGraceSlur(edit: GraceEdit, fromIndex: number, toIndex: number): Promise<void>;
    /**
     * Add a grace note.  In grace note mode it goes after the last selected grace note, copying its pitches
     * and length.  Otherwise each selected note gets one at the end.  The new grace note is selected when
     * there is one note.
     */
    addGraceNote(): Promise<void>;
    /**
     * remove selected grace note
     * @returns
     */
    removeGraceNote(): Promise<void>;
    /**
     * Toggle slash in stem of grace note
     */
    slashGraceNotes(): Promise<void>;
    transposeScore(offset: number): Promise<void>;
    /**
     * transpose selected notes
     * @param offset 1/2 steps
     * @returns
     */
    transposeSelections(offset: number): Promise<void>;
    /**
     * toggle the accidental spelling of the selected notes
     * @returns
     */
    toggleEnharmonic(): Promise<void>;
    /**
     * Toggle cautionary/courtesy accidentals
     */
    toggleCourtesyAccidentals(): Promise<void>;
    /**
     * change the duration of notes for selected, creating more
     * or fewer notes.
     * After the change, reset the selection so it's as close as possible
     * to the original length
     * @param operation
     * @returns
     */
    batchDurationOperation(operation: BatchSelectionOperation): Promise<void>;
    /**
     * Toggle selected modifier on selected notes
     * @param modifier
     * @param ctor parent class constructor (e.g. SmoOrnament)
     * @returns
     */
    toggleArticulation(modifier: string, ctor: string): Promise<void>;
    setArticulation(modifier: SmoArticulation, set: boolean): Promise<void>;
    setOrnament(modifier: SmoOrnament, set: boolean): Promise<void>;
    /**
     * convert non-tuplet not to a tuplet
     * @param params
     */
    makeTuplet(params: MakeTupletOperation): Promise<void>;
    /**
     * Convert selected tuplet to a single (if possible) non-tuplet
     */
    unmakeTuplet(): Promise<void>;
    /**
     * Create a chord by adding an interval to selected note
     * @param interval 1/2 steps
     * @returns
     */
    setInterval(interval: number): Promise<void>;
    /**
     * change the selected chord into a single note
     * @returns
     */
    collapseChord(): Promise<void>;
    /**
     * Toggle chicken-scratches, for jazz improv, comping etc.
     */
    toggleSlash(): Promise<void>;
    /**
     * make selected notes into a rest, or visa-versa
     * @returns
     */
    makeRest(): Promise<void>;
    clearAllBeams(): Promise<void>;
    /**
     * Set the beam grouping of measures, for compound or irregular meters such as 3 + 2 in 5/8.
     * An empty grouping goes back to the default for the meter.  This replaces any hand-placed beams
     * in those measures.
     * @param groups the longest beam group for each group in turn, whole numbers from 1 to 4
     * @param scope the measures of the selected notes, or every measure in the score
     */
    setBeamGroups(groups: number[], scope: 'selections' | 'all'): Promise<void>;
    /**
     * Fill the selected measures with rests.  This removes all the notes and voices in them, and anything
     * attached to those notes, such as slurs and text.  It is one undo step.
     * @param fill which rests: the largest that fit, a rest for each beat, or eighth rests
     */
    fillMeasures(fill: MeasureFillType): Promise<void>;
    clearSelectedBeams(): Promise<void>;
    /**
     * toggle the 'end beam' flag for selected notes
     * @returns
     */
    unbeamSelections(): Promise<void>;
    /**
     * Put the selected notes back to automatic beaming, removing any hand-placed beam breaks and joins
     */
    autoBeamSelections(): Promise<void>;
    /**
     * Set the stem direction of the selected notes
     * @param flagState one of SmoNote.flagStates: auto, up or down
     */
    setStemDirection(flagState: number): Promise<void>;
    toggleCue(): Promise<void>;
    /**
    * up or down
    * @returns
    */
    toggleBeamDirection(): Promise<void>;
    /**
     * Add the selected notes to a beam group
     */
    beamSelections(): Promise<void>;
    /**
     * change key signature for selected measures
     * @param keySignature vex key signature
     */
    addKeySignature(keySignature: string): Promise<void>;
    /**
     * Sets a pitch from the piano widget.
     * @param pitch {Pitch}
     * @param chordPedal {boolean} - indicates we are adding to a chord
     */
    setPitchPiano(pitch: Pitch, chordPedal: boolean): Promise<void>;
    /**
     * show or hide the piano widget
     * @param value to show it
     */
    showPiano(value: boolean): Promise<void>;
    /**
     * Render a pitch for each letter name-pitch in the string,
     * @param pitches letter names for pitches
     * @returns promise, resolved when all pitches rendered
     * @see setPitch
     */
    setPitchesPromise(pitches: PitchLetter[]): Promise<any>;
    setPitches(pitches: Pitch[]): Promise<void>;
    /**
     * Add a pitch to the score at the cursor.  This tries to find the best pitch
     * to match the letter key (F vs F# for instance) based on key and surrounding notes
     * @param letter string
     */
    setPitch(letter: PitchLetter): Promise<void>;
    /**
     * Generic clipboard copy action
     */
    copy(): Promise<void>;
    /**
     * The voices that Select Voice can offer for the current selection: empty unless some selected
     * measure has more than one voice.
     */
    getSelectVoiceChoices(): number[];
    /**
     * Select all the notes of a voice in the measures that currently have a selection.  Only the
     * selection changes: no edit is made and no undo is recorded.
     * @param voice the voice to select (0-3)
     */
    selectVoice(voice: number): Promise<void>;
    /**
     * The most voices any of the selected measures has, for the Copy Voices menu
     */
    getSelectionVoiceCount(): number;
    /**
     * Where a voice paste would go, in the full score: the selected staff and measure, and the
     * measures from there that the copied voices cover (adding up measure lengths until the copy fits,
     * but not past the last measure).  Null if nothing is selected or no voices are copied.
     */
    private _getVoicePasteRange;
    /**
     * The number of voices at the paste destination, for the Paste Voice menu: the most voices in
     * any measure the paste would cover, on the staves it would cover.  A voice number at or above
     * this count is empty everywhere in the destination.
     */
    getDestinationVoiceCount(): number;
    /**
     * Copy a voice, or all the voices, of the selected measures.  The copy always covers whole
     * measures, from the start of the first selected measure to the end of the last.
     * @param voice the voice to copy (0-3), or 'all'
     */
    copyVoices(voice: number | 'all'): Promise<void>;
    /**
     * Paste the voices copied with copyVoices, starting at the beginning of the first selected
     * measure.  A voice that doesn't exist in a measure is created there first.
     * @param voice the voice to paste into (0-3) for a single copied voice; 'new' to paste a single
     * copied voice into a new voice after the existing ones; or 'all' to paste every copied voice
     * into the voice with the same number
     */
    pasteVoices(voice: number | 'all' | 'new'): Promise<void>;
    /**
     * clipboard paste action
     * @returns
     */
    paste(): Promise<void>;
    /**
     * @returns true if notes have been copied, so there is something to paste
     */
    hasCopiedNotes(): boolean;
    /**
     * Paste only some kinds of marking (dynamics, lyrics, annotations, chords, articulations, ornaments)
     * from the copied notes onto the notes at the current selection.  The notes themselves are not changed.
     * @param options the kinds to paste, and whether they replace or are added to the destination's markings
     */
    pasteAttributes(options: PasteAttributeOptions): Promise<void>;
    /**
     * Remove the chosen kinds of marking (dynamics, lyrics, annotations, chords, articulations, ornaments,
     * grace notes, arpeggios, microtones) from the selected notes.  The notes themselves are not changed.
     * It is one undo step.  Nothing happens, and no undo step is made, if no kind is chosen or the selected
     * notes have none of them.
     * @param kinds the kinds of marking to remove
     */
    deleteNoteAttributes(kinds: DeleteAttributeKind[]): Promise<void>;
    /**
     * specify a note head other than the default for the duration
     * @param head
     */
    setNoteHead(head: string): Promise<void>;
    /**
     * Add a volta for selected measures
     */
    addEnding(): Promise<void>;
    /**
     * @param ending volta settings
     * @returns
     */
    updateEnding(ending: SmoVolta): Promise<void>;
    /**
     *
     * @param ending volta to remove
     * @returns
     */
    removeEnding(ending: SmoVolta): Promise<void>;
    /**
     *
     * @param position begin or end
     * @param barline barline type
     * @returns
     */
    setBarline(position: number, barline: number, bracket: number): Promise<void>;
    /**
     *
     * @param position start or end
     * @param symbol coda, etc.
     */
    setRepeatSymbol(position: number, symbol: number): Promise<void>;
    /**
     *  toggle rehearsal mark on first selected measure
     * @returns
     */
    toggleRehearsalMark(): Promise<void>;
    /**
     * Finds the measure whose rehearsal mark has the given id, as a selection on the live score.
     * Rehearsal marks are column-wide, so the first staff holding it identifies the measure.
     * See specs/025-rehearsal-mark-dialog.
     */
    _findRehearsalMarkSelection(id: string): SmoSelection | null;
    /**
     * Replaces an existing rehearsal mark's settings on its measure, on every staff and in the
     * undo-copy store. Does nothing if the mark is no longer present (e.g. removed while its dialog
     * was open). See specs/025-rehearsal-mark-dialog.
     * @param mark the edited rehearsal mark
     */
    updateRehearsalMark(mark: SmoRehearsalMark): Promise<void>;
    /**
     * Removes an existing rehearsal mark from its measure on every staff and in the undo-copy store.
     * Does nothing if the mark is no longer present. See specs/025-rehearsal-mark-dialog.
     * @param mark the rehearsal mark to remove
     */
    removeRehearsalMark(mark: SmoRehearsalMark): Promise<void>;
    _removeStaffModifier(modifier: StaffModifierBase): void;
    /**
     * Remove selected modifier
     * @param modifier slur, hairpin, etc.
     * @returns
     */
    removeStaffModifier(modifier: StaffModifierBase): Promise<void>;
    /**
     * Change a staff modifier
     * @param original original version
     * @param modifier modified version
     * @returns
     */
    addOrUpdateStaffModifier(original: StaffModifierBase, modifier: StaffModifierBase): Promise<void>;
    lineOperation(op: createStaffModifierType<StaffModifierBase>): void;
    /**
     * Add a vibrato line over the selected notes
     */
    addVibrato(): Promise<void>;
    /**
     * Add crescendo to selection
     */
    crescendo(): Promise<void>;
    /**
     * Add crescendo to selection
     */
    crescendoBracket(): Promise<void>;
    /**
     * Add crescendo to selection
     */
    dimenuendo(): Promise<void>;
    /**
     * Add crescendo to selection
     */
    accelerando(): Promise<void>;
    /**
     * Add crescendo to selection
     */
    ritard(): Promise<void>;
    /**
     * diminuendo hairpin
     * @returns
     */
    decrescendo(): Promise<void>;
    removeTextBracket(bracket: SmoStaffTextBracket): Promise<void>;
    addOrReplaceStaffModifier(callback: updateStaffModifierFunc, modifier: StaffModifierBase): Promise<void>;
    addOrReplaceTextBracket(modifier: SmoStaffTextBracket): Promise<void>;
    /**
     * Slur selected notes
     * @returns
     */
    addSlur(): Promise<void>;
    /**
     * Add a tab tie (hammer-on, pull-off, slide or tap) between each pair of adjacent selected notes.
     * One undo step removes them all.
     * @param kind the kind of tab tie
     */
    addTabTies(kind: SmoTabTieKind): Promise<void>;
    /**
     * tie selected notes
     * @returns
     */
    tie(): Promise<void>;
    updateZoom(zoomFactor: number): Promise<void>;
    /**
     * Keep text groups in the same visual position when a layout changes: rescale by the
     * svg scale ratio, and by the page width/height ratios.  Groups are de-duplicated by
     * identity, since a part's staves (and the view and store copies, after a part update)
     * can share the same text group objects, and scaling one twice would double-apply it.
     * @param textGroups groups to adjust
     * @param previousLayout layout before the change
     * @param layout layout after the change
     */
    static repositionTextGroups(textGroups: SmoTextGroup[], previousLayout: SmoGlobalLayout, layout: SmoGlobalLayout): void;
    /**
     * set global page for score, zoom etc.
     * @param layout global SVG settings
     * @param previousLayout the layout as it was immediately before this change.  Callers must
     * pass a snapshot taken before `layout` was mutated -- `this.score.layoutManager`'s current
     * value cannot be used for this, because dialogs (e.g. globalLayout.ts) bind directly to that
     * live object, so by the time this method runs it may already equal `layout`.
     * @returns
     */
    setGlobalLayout(layout: SmoGlobalLayout, previousLayout: SmoGlobalLayout): Promise<void>;
    /**
     * Set the layout of a single page
     * @param layout page layout
     * @param pageIndex which page to change
     * @returns
     */
    setPageLayout(layout: SmoPageLayout, pageIndex: number): Promise<void>;
    setPageLayouts(layout: SmoPageLayout, startIndex: number, endIndex: number): Promise<void>;
    /**
     * Update the music font
     * @param family
     * @returns
     */
    setEngravingFontFamily(family: engravingFontType): Promise<void>;
    /**
     * Upate global font used for chord changes
     * @param fontInfo
     * @returns
     */
    setChordFont(fontInfo: FontInfo): Promise<void>;
    /**
     * Update font used for lyrics
     * @param fontInfo
     * @returns
     */
    setLyricFont(fontInfo: FontInfo): Promise<void>;
    /**
     * @param value if false, lyric widths don't affect measure width
     * @returns
     */
    setLyricAdjustWidth(value: boolean): Promise<void>;
    /**
     * delete selected measures
     * @returns
     */
    deleteMeasure(): Promise<void>;
    /**
     * add number of measures, with default notes selections
     * @param append
     * @param numberToAdd
     * @returns
     */
    addMeasures(append: boolean, numberToAdd: number): Promise<void>;
    /**
     * add a single measure before or after selection
     * @param append
     * @returns
     */
    addMeasure(append: boolean): Promise<void>;
    /**
     * remove an entire line of music
     * @returns
     */
    removeStaff(): Promise<void>;
    /**
     * Add a new staff to an existing score, with default instrument for the staff part.
     * We base the staff parameters on a stave that currently exists in the score.
     * @param instrument
     * @returns
     */
    addStaff(instrument: SmoSystemStaffParams): Promise<void>;
    /**
     * Create a part, with one or two staves, at the requested place in the score.  It is one undo step.
     * See {@link SmoOperation.addPart}.
     * @param params where the part goes, its instrument, name and abbreviation
     */
    createPart(params: AddPartParams): Promise<void>;
    /**
     * Update part info assumes that the part is currently exposed - that
     * staff 0 is the first staff in the part prior to editing.
     * @param info
     */
    updatePartInfo(info: SmoPartInfo): Promise<void>;
    /**
     * A simpler API for applications to add a new staff to the score.
     * @param params - the instrument, which determines clef, etc.
     * @returns
     */
    addStaffSimple(params: Partial<SmoInstrumentParams>): Promise<void>;
    /**
     * The autosaved snapshots, newest first, for the Recovery dialog.
     * @returns each snapshot, with `available` false if its stored text is missing or damaged
     */
    listSnapshots(): (AutosaveEntry & {
        available: boolean;
    })[];
    /**
     * Replace the open score with an autosaved snapshot.  The snapshot is kept, and the recovered
     * score counts as having unsaved changes.  The caller asks about unsaved changes in the open
     * score first.
     * @param id the snapshot's id, from listSnapshots
     * @throws Error with a message for the user; the open score is left as it was
     */
    recoverSnapshot(id: number): Promise<void>;
    /**
     * Save the score to local storage.
     */
    quickSave(): void;
    /**
     * Called when the user has saved the score to a file.  Only a save in the full Smoosic
     * format counts: other formats (MusicXML, MIDI...) lose information, so the score still
     * has unsaved changes.  The save dialog doesn't know which formats are lossy; we do.
     * @param extension the extension of the file that was saved, e.g. '.json'
     * @returns true if the score is now considered saved
     */
    recordSave(extension: string): boolean;
    updateRepeatCount(count: number): Promise<any>;
    /**
     * Update the measure formatting parameters for the current selection
     * @param format generic measure formatting parameters
     * @returns
     */
    setMeasureFormat(format: SmoMeasureFormat): Promise<any>;
    /**
     * Remove system breaks from the measure formatting for selected measures
     * @returns
     */
    removeSystemBreaks(): Promise<any>;
    renumberMeasures(measureIndex: number, displayIndex: number): Promise<void>;
    /**
     * Play the music from the starting selection
     * @returns
     */
    playFromSelection(): Promise<void>;
    stopPlayer(): void;
    pausePlayer(): void;
    /**
     * Proxy calls to move the tracker parameters according to the
     * rules of the 'Home' key (depending on shift/ctrl/alt)
     * @param ev
     * @returns
     */
    moveHome(ev: KeyEvent): Promise<any>;
    /**
     * Proxy calls to move the tracker parameters according to the
     * rules of the 'End' key (depending on shift/ctrl/alt)
     * @param ev
     * @returns
     */
    moveEnd(ev: KeyEvent): Promise<any>;
    /**
     * Grow the current selection by one to the left, if possible
     * @param ev
     * @returns
     */
    growSelectionLeft(): Promise<any>;
    /**
     * Grow the current selection by one to the right, if possible
     * @param ev
     * @returns
     */
    growSelectionRight(): Promise<any>;
    /**
     * Select the next tabbable modifier near one of the selected notes
     * @param keyEv
     * @returns
     */
    advanceModifierSelection(keyEv: KeyEvent): Promise<any>;
    /**
     * Select the next entire measure, if possible
     * @returns
     */
    growSelectionRightMeasure(): Promise<any>;
    /**
     * Advance cursor forwards, if possible
     * @param ev
     * @returns
     */
    moveSelectionRight(): Promise<any>;
    /**
     * Advance cursor backwards, if possible
     * @param ev
     * @returns
     */
    moveSelectionLeft(): Promise<any>;
    /**
     * Advance cursor back entire measure, if possible
     * @returns
     */
    moveSelectionLeftMeasure(): Promise<any>;
    /**
     * Advance cursor forward one measure, if possible
     * @returns
     */
    moveSelectionRightMeasure(): Promise<any>;
    /**
     * Move cursor to a higher pitch in the current chord, with wrap
     * @returns
     */
    moveSelectionPitchUp(): Promise<any>;
    /**
     * Move cursor to a lower pitch in the current chord, with wrap
     */
    moveSelectionPitchDown(): Promise<any>;
    /**
     * Move cursor up a staff in the system, if possible
     * @returns
     */
    moveSelectionUp(): Promise<any>;
    /**
     * Move cursor down a staff in the system, if possible
     * @returns
     */
    moveSelectionDown(): Promise<any>;
    /**
     * Set the current suggestions (hover element) as the selection
     * @returns
     */
    selectSuggestion(evData: KeyEvent): Promise<any>;
    /**
     * Find an element at the given box, and make it the current selection
     *  */
    intersectingArtifact(evData: SvgBox): Promise<any>;
}
