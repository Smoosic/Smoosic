// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { toRaw } from 'vue';
import { isFullSaveFormat } from './scoreChangeState';
import { SuiScoreView, updateStaffModifierFunc } from './scoreView';
import { SmoScore, engravingFontType } from '../../smo/data/score';
import { SmoSystemStaffParams, SmoSystemStaff } from '../../smo/data/systemStaff';
import { SmoPartInfo } from '../../smo/data/partInfo';
import { SmoMeasure } from '../../smo/data/measure';
import { SmoNote } from '../../smo/data/note';
import { KeyEvent, SvgBox, Pitch, PitchLetter, RemoveElementLike, ElementLike } from '../../smo/data/common';
import { SmoRenderConfiguration } from './configuration';
import { SmoSystemGroup, SmoPageLayout, SmoGlobalLayout, SmoLayoutManager, SmoAudioPlayerSettings,
  SmoScorePreferences, SmoScoreInfo } from '../../smo/data/scoreModifiers';
import { SmoTextGroup } from '../../smo/data/scoreText';
import { SmoDynamicText, SmoNoteModifierBase, SmoGraceNote, SmoArticulation, 
  SmoOrnament, SmoLyric, SmoMicrotone, SmoArpeggio, SmoArpeggioType, SmoClefChange, 
  SmoTabNote, SmoFretTextEntry, SmoBendStep, SmoFingeringEntry, SmoOrnamentOptions} from '../../smo/data/noteModifiers';
import { SmoTempo, SmoVolta, SmoBarline, SmoRepeatSymbol, 
  SmoRehearsalMark, SmoMeasureFormat, SmoTimeSignature } from '../../smo/data/measureModifiers';
import { UndoBuffer } from '../../smo/xform/undo';
import {
  SmoOperation, createStaffModifierType, MakeTupletOperation
} from '../../smo/xform/operations';
import { BatchSelectionOperation, AddPartParams, DeleteAttributeKind } from '../../smo/xform/operations';
import { MeasureFillType } from '../../smo/xform/measureFill';
import { TimeSignatureApplyTo, timeSignatureRange } from '../../smo/xform/rebar';
import { smoSerialize } from '../../common/serializationHelpers';
import { FontInfo } from '../../common/vex';
import { SmoMusic } from '../../smo/data/music';
import { SuiOscillator } from '../audio/oscillator';
import { XmlToSmo } from '../../smo/mxml/xmlToSmo';
import { SuiAudioPlayer } from '../audio/player';
import { SuiXhrLoader } from '../../ui/fileio/xhrLoader';
import { SmoScoreArchive } from '../../ui/fileio/scoreArchive';
import { PasteAttributeOptions } from '../../smo/xform/copypaste';
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { StaffModifierBase, 
   SmoInstrument, SmoInstrumentParams, SmoStaffTextBracket, SmoTabStave, SmoTabTieKind } from '../../smo/data/staffModifiers';
import { AutosaveEntry } from './autosave';
import { SuiPiano } from './piano';
import { SvgHelpers } from './svgHelpers';
import { parseJsonText } from 'typescript';
import {NoteEntryCaret} from "./NoteEntryCaret";
declare var $: any;
declare var SmoConfig: SmoRenderConfiguration;


/**
 * How {@link SuiScoreViewOperations.setTimeSignature} chooses the measures and treats their music
 * @category SuiRender
 */
export interface SetTimeSignatureOptions {
  /** which measures to change.  Default is the selected measures */
  applyTo?: TimeSignatureApplyTo,
  /** re-bar the music into the new time signature, adding measures if needed.  Otherwise the music that fits is kept. */
  preserveMusic?: boolean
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
  selection: SmoSelection,
  altSelection: SmoSelection,
  indices: number[],
  grace: SmoGraceNote[],
  altGrace: SmoGraceNote[]
}
export class SuiScoreViewOperations extends SuiScoreView {
  constructor(config: SmoRenderConfiguration, score: SmoScore, undoBuffer: UndoBuffer) {
    super(config, score, undoBuffer);
  }

  /**
   * Add a new text group to the score 
   * @param textGroup a new text group
   * @returns 
   */
  async addTextGroup(textGroup: SmoTextGroup): Promise<void> {
    const altNew = SmoTextGroup.deserializePreserveId(textGroup.serialize());
    const isPartExposed = this.isPartExposed();
    let selector = textGroup.selector ?? SmoSelector.default;
    const partInfo = this.score.staves[0].partInfo;
    const bufType = isPartExposed && partInfo.preserveTextGroups
      ? UndoBuffer.bufferTypes.PART_MODIFIER : UndoBuffer.bufferTypes.SCORE_MODIFIER;
    if (bufType === UndoBuffer.bufferTypes.PART_MODIFIER) {
      selector.staff = this.staffMap[0];
    }  
    this.storeUndo.addBuffer('remove text group', bufType,
      selector, textGroup, UndoBuffer.bufferSubtypes.ADD);
    if (isPartExposed && partInfo.preserveTextGroups) {
      this.score.staves[0].partInfo.updateTextGroup(textGroup, true);
      const partInfo = this.storeScore.staves[this._getEquivalentStaff(0)].partInfo;
      partInfo.updateTextGroup(altNew, true);      
    } else {
      this.score.updateTextGroup(textGroup, true);
      this.storeScore.updateTextGroup(altNew, true);
    }
    await this.renderer.rerenderTextGroups();
  }

  /**
   * Remove the text group from the score
   * @param textGroup 
   * @returns 
   */
  async removeTextGroup(textGroup: SmoTextGroup): Promise<void> {
    let selector = textGroup.selector ?? SmoSelector.default;
    let altSelector = JSON.parse(JSON.stringify(selector));
    const partInfo = this.score.staves[0].partInfo;
    const isPartExposed = this.isPartExposed();
    const bufType = isPartExposed && partInfo.preserveTextGroups 
      ? UndoBuffer.bufferTypes.PART_MODIFIER : UndoBuffer.bufferTypes.SCORE_MODIFIER;
    let ogText = this.storeScore.textGroups.find((tg) => tg.attrs.id === textGroup.attrs.id);
    if (isPartExposed && partInfo.preserveTextGroups) {
      ogText = partInfo.textGroups.find((tg) => tg.attrs.id === textGroup.attrs.id);
    }
    if (bufType === UndoBuffer.bufferTypes.PART_MODIFIER) {
      selector.staff = this.staffMap[0];
    } else {
      altSelector.staff = this.staffMap[selector.staff];
    }
    if (!ogText) {
      return;
    }
    // We undo buffer using the score location, not the group location
    this.storeUndo.addBuffer('remove text group', bufType,
      altSelector, ogText, UndoBuffer.bufferSubtypes.REMOVE);
    const altGroup = SmoTextGroup.deserializePreserveId(textGroup.serialize());
    if (altGroup.selector) {
      altGroup.selector.staff = altSelector.staff;
    }
    textGroup.elements.forEach((el: ElementLike) => RemoveElementLike(el));
    textGroup.elements = [];
    if (isPartExposed && partInfo.preserveTextGroups) {
      partInfo.updateTextGroup(textGroup, false);
      this.storeScore.staves[this._getEquivalentStaff(0)].partInfo.updateTextGroup(altGroup, false);
    } else {
      this.score.updateTextGroup(textGroup, false);
      this.storeScore.updateTextGroup(altGroup, false);
    }
    await this.renderer.rerenderTextGroups();
  }

  /**
   * UPdate an existing text group.  The original is passed in, because since TG not tied to a musical
   * element, we need to find the one we're updating.
   * @param oldVersion 
   * @param newVersion 
   * @returns 
   */
  async updateTextGroup(newVersion: SmoTextGroup): Promise<void> {
    const selector = newVersion.selector ?? SmoSelector.default; // for score view
    const altSelector = JSON.parse(JSON.stringify(selector)); // for full score
    const isPartExposed = this.isPartExposed();
    const partInfo = this.score.staves[0].partInfo;

    // If this text was attached to a staff that is not in the part, ignore the update
    if (newVersion.selector && newVersion.selector.staff >= this.score.staves.length) {
      return;
    }
    // Back up the original score text
    let ogtg = this.storeScore.textGroups.find((tg) => tg.attrs.id === newVersion.attrs.id);
    if (isPartExposed && partInfo.preserveTextGroups) {
      ogtg = partInfo.textGroups.find((tg) => tg.attrs.id === newVersion.attrs.id);
    }
    if (!ogtg) {
      // there is nothing to update, return.
      return;
    }
    if (ogtg) {
      const bufType = isPartExposed && partInfo.preserveTextGroups 
        ? UndoBuffer.bufferTypes.PART_MODIFIER : UndoBuffer.bufferTypes.SCORE_MODIFIER;
      // if this is part text, make sure the undo buffer is associated with the part stave
      // in the full score, so undo works properly
      if (bufType === UndoBuffer.bufferTypes.PART_MODIFIER) {
        altSelector.staff = this.staffMap[0];
      } else {
        altSelector.staff = this.staffMap[selector.staff];
      }
      this.storeUndo.addBuffer('modify text',
        bufType, altSelector, ogtg, UndoBuffer.bufferSubtypes.UPDATE);
    }
    const altNew = SmoTextGroup.deserializePreserveId(newVersion.serialize());
    if (altNew.selector) {
      altNew.selector.staff = altSelector.staff;
    }
    this.score.updateTextGroup(newVersion, true);
    // If this is part text and part-specific text is set, 
    // only set the partInfo for the stored score, but don't add to 
    // global text.
    if (isPartExposed) {
      // Update the full score copy for this part
      const partInfo = this.storeScore.staves[altSelector.staff].partInfo;
      partInfo.updateTextGroup(altNew, true);
      const displayPartInfo = this.score.staves[0].partInfo;
      displayPartInfo.updateTextGroup(newVersion, true);
    } else {
      this.storeScore.updateTextGroup(altNew, true);
    }
    // TODO: only render the one TG.
    await this.renderer.rerenderTextGroups();
    // return this.renderer.updatePromise();
  }
  /**
   * load an mxml score remotely, return a promise that 
   * completes when the file is loaded
   * @param url where to find the xml file
   * @returns 
   */
  async loadRemoteXml(url: string): Promise<any> {
    const req = new SuiXhrLoader(url);
    const self = this;
    // Shouldn't we return promise of actually displaying the score?
    await req.loadAsync();
    const parser = new DOMParser();
    const xml = parser.parseFromString(req.value, 'text/xml');
    const score = XmlToSmo.convert(xml);
    score.layoutManager!.zoomToWidth($('body').width());
    await self.changeScore(score);
  }
  /**
   * load a remote score in SMO format
   * @param url url to find the score
   * @returns 
   */
  async loadRemoteJson(url: string) : Promise<any> {
    const req = new SuiXhrLoader(url);
    const score = await SmoScoreArchive.load(await req.loadScoreAsync());
    await this.changeScore(score);
  }
  /**
   * Load a remote score, return promise when it's been loaded
   * from afar.
   * @param pref 
   * @returns 
   */
  async loadRemoteScore(url: string): Promise<any> {
    if (url.endsWith('xml') || url.endsWith('mxl')) {
      return this.loadRemoteXml(url);
    } else {
      return this.loadRemoteJson(url);
    }
  }
  async updateAudioSettings(pref: SmoAudioPlayerSettings) {
    this._undoScorePreferences('Update preferences');
    this.score.audioSettings = pref;
    this.storeScore.audioSettings = new SmoAudioPlayerSettings(pref);
    // No rendering to be done
    return this.renderer.updatePromise();
  }
  /**
   * Global settings that control how the score editor behaves
   * @param pref 
   * @returns 
   */
  async updateScorePreferences(pref: SmoScorePreferences): Promise<void> {
    this._undoScorePreferences('Update preferences');
    const oldXpose = this.score.preferences.transposingScore;
    const curXpose = pref.transposingScore;
    const oldAutosaveInterval = this.score.preferences.autosaveInterval;
    const oldAutosaveCount = this.score.preferences.autosaveCount;
    const currentLayout = this.score.layoutManager?.getGlobalLayout();
    const oldDisplayMode =  currentLayout ? currentLayout.displayMode : 'vertical';
    this.score.updateScorePreferences(new SmoScorePreferences(pref));
    this.storeScore.updateScorePreferences(new SmoScorePreferences(pref));
    // new autosave settings take effect now: drop snapshots beyond a lower count, and restart
    // a waiting snapshot with the new interval
    if (this.autosaveStore) {
      if (this.score.preferences.autosaveCount !== oldAutosaveCount) {
        this.autosaveStore.trim(this.score.preferences.autosaveCount);
      }
      if (this.score.preferences.autosaveInterval !== oldAutosaveInterval) {
        this.autosaveScheduler.retime(this.score.preferences.autosaveInterval);
      }
    }
    const newLayout = this.score.layoutManager?.getGlobalLayout();
    const displayMode = newLayout ? newLayout.displayMode : 'vertical';
    if (oldDisplayMode !== displayMode) {
      this.renderer.setViewport();
    }
    if (curXpose === false && oldXpose === true) {
      this.score.setNonTransposing();
      this.storeScore.setNonTransposing();
    } else if (curXpose === true && oldXpose === false) {
      this.score.setTransposing();
      this.storeScore.setTransposing();
    }
    this.renderer.setDirty();
    return this.renderer.updatePromise();
  }
  /**
   * Update information about the score, composer etc.
   * @param scoreInfo 
   * @returns 
   */
  async updateScoreInfo(scoreInfo: SmoScoreInfo): Promise<void> {
    this._undoScorePreferences('Update preferences');
    this.score.scoreInfo = scoreInfo;
    this.storeScore.scoreInfo = JSON.parse(JSON.stringify(scoreInfo));
    this.refreshScoreName();
    return this.renderer.updatePromise()
  }
  async addRemoveArpeggio(code: SmoArpeggioType) {
    await this.modifyCurrentSelections('add/remove addRemoveArpeggio',
      (score, selections) => {
        selections.forEach((sel) => {
          if (sel.note) {
            if (code === 'none') {
              sel.note.arpeggio = undefined;
            } else {
              sel.note.arpeggio = new SmoArpeggio({ type: code });
            }
          }
      });
    });
  }
  /**
   * A clef change mid-measure (clefNote)
   * @param clef 
   */
  async addRemoveClefChange(clef: SmoClefChange) {
    await this.modifyCurrentSelections('add/remove addRemoveClefChange',
      (score, selections) => {
        selections.forEach((sel) => {
          const measureClef = sel.measure.clef;
          if (sel.note) {
            if (measureClef === clef.clef) {
              sel.note.clefNote = null;
            } else {
              sel.note.clefNote = clef;
            }
          }
      });
    });
    // Make sure all the notes in the measure after the change are updated.  
    // We only need to do this for the displayed score, not the storeScore.
    SmoSelection.getMeasureList(this.tracker.selections).forEach((ms) => {
      ms.measure.updateClefChangeNotes();
    })
  }
  /**
   * Modify the dynamics assoicated with the specific selection
   * @param selection 
   * @param dynamic 
   * @returns 
   */
  async addDynamic(selection: SmoSelection, dynamic: SmoDynamicText): Promise<void> {
    await this.modifySelection('add dynamic', selection, (score, selections) => {
      SmoOperation.addDynamic(selections[0], dynamic);
    });
  }

  /**
   * Remove dynamics from the current selection
   * @param dynamic
   * @returns 
   */
  async removeDynamic(dynamic: SmoDynamicText): Promise<void> {
    const measures = SmoSelection.getMeasureList(this.tracker.selections);
    for (let j = 0; j < this.tracker.selections.length; ++j) {
      const selection = this.tracker.selections[j];
      if (selection) {
        const equiv = this._getEquivalentSelection(selection);
        if (equiv?.note && selection.note) {
          const altModifiers = equiv.note.getModifiers('SmoDynamicText');
          SmoOperation.removeDynamic(selection, dynamic);
          if (altModifiers.length) {
            SmoOperation.removeDynamic(equiv, altModifiers[0] as SmoDynamicText);
          }
      }
    }
    }
    this._renderChangedMeasures(measures);
    await this.renderer.updatePromise()
  }
  /**
   * we never really delete a note, but we will convert it into a rest and if it's
   * already a rest we will try to hide it.
   * Operates on current selections
   * */
  async deleteNote(): Promise<void> {
    // In grace note mode, delete removes the selected grace notes, or the selected pitch of a grace chord
    const edit = this._graceEdit();
    if (edit) {
      const pitchIndex = this.tracker.getGracePitchIndex();
      if (edit.grace.length === 1 && pitchIndex >= 0 && edit.grace[0].pitches.length > 1) {
        const measureSelections = this._undoGraceChange('delete grace pitch', edit.selection);
        edit.grace[0].pitches.splice(pitchIndex, 1);
        if (edit.altGrace[0] && edit.altGrace[0].pitches.length > pitchIndex) {
          edit.altGrace[0].pitches.splice(pitchIndex, 1);
        }
        await this._finishGraceEdit(measureSelections, edit.selection.selector, edit.indices);
        return;
      }
      await this.removeGraceNote();
      return;
    }
    const measureSelections = this.undoTrackerMeasureSelections('delete note');
    this.tracker.selections.forEach((sel) => {
      if (sel.note) {

        const altSel = this._getEquivalentSelection(sel);

        // If this is a chord and a specific pitch is selected, just remove that pitch
        const pitchIndex = this.tracker.getPitchIndex();
        if (sel.note.pitches.length > 1 && pitchIndex >= 0 && pitchIndex < sel.note.pitches.length) {
          // the removed pitch's finger and string numbers go with it
          sel.note.removePitchAt(pitchIndex);
          (altSel!.note! as SmoNote).removePitchAt(pitchIndex);
          SmoNote.sortPitches(sel.note);
          SmoNote.sortPitches(altSel!.note! as SmoNote);
          this.tracker.clearPitchIndex();
          return; // skip rest/hide logic for this selection
        }

        // set the pitch to be a good position for the rest
        const pitch = JSON.parse(JSON.stringify(
          SmoMeasure.defaultPitchForClef[sel.measure.clef]));
        const altPitch = JSON.parse(JSON.stringify(
          SmoMeasure.defaultPitchForClef[altSel!.measure.clef]));
        sel.note.pitches = [pitch];
        altSel!.note!.pitches = [altPitch];

        // If the note is a note, make it into a rest.  If the note is a rest already,
        // make it invisible.  If it is invisible already, make it back into a rest.
        if (sel.note.isRest() && !sel.note.isHidden()) {
          sel.note.makeHidden(true);
          altSel!.note!.makeHidden(true);
        } else {
          sel.note.clearArticulations();
          sel.note.makeRest();
          altSel!.note!.makeRest();
          altSel!.note!.clearArticulations();
          sel.note.makeHidden(false);
          altSel!.note!.makeHidden(false);
        }
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise()
  }
  /**
  * The lyric editor moves around, so we can't depend on the tracker for the
  * correct selection.  We get it directly from the editor.
  * 
  * @param selector - the selector of the note with the lyric to remove
  * @param lyric - a copy of the lyric to remove.  We use the verse, parser to identify it
  * @returns render promise
  */
  async removeLyric(selector: SmoSelector, lyric: SmoLyric): Promise<void> {
    const selection = SmoSelection.noteFromSelector(this.score, selector);
    if (selection === null) {
      return;
    }
    this._undoSelection('remove lyric', selection);
    selection.note!.removeLyric(lyric);
    const equiv = this._getEquivalentSelection(selection);
    const storeLyric = equiv!.note!.getLyricForVerse(lyric.verse, lyric.parser);
    if (typeof (storeLyric) !== 'undefined') {
      equiv!.note!.removeLyric(lyric);
    }
    this.renderer.addToReplaceQueue(selection);
    lyric.deleted = true;
    await this.renderer.updatePromise();
  }

  /**
   * @param selector where to add or update the lyric
   * @param lyric a copy of the lyric to remove
   * @returns 
   */
  async addOrUpdateLyric(selector: SmoSelector, lyric: SmoLyric): Promise<void> {
    const selection = SmoSelection.noteFromSelector(this.score, selector);
    if (selection === null) {
      return;
    }
    this._undoSelection('update lyric', selection);
    selection.note!.addLyric(lyric);
    const equiv = this._getEquivalentSelection(selection);
    const altLyric = SmoNoteModifierBase.deserialize(lyric.serialize() as any) as SmoLyric;
    equiv!.note!.addLyric(altLyric);
    this.renderer.addToReplaceQueue(selection);
    await this.renderer.updatePromise();
  }

  /**
   * @param selector the selector of the note with the annotation to remove
   * @param annotation a copy of the annotation to remove.  We use the verse, parser to identify it
   * @returns render promise
   */
  async removeAnnotation(selector: SmoSelector, annotation: SmoLyric): Promise<void> {
    const selection = SmoSelection.noteFromSelector(this.score, selector);
    if (selection === null) {
      return;
    }
    this._undoSelection('remove annotation', selection);
    selection.note!.removeAnnotations(annotation);
    const equiv = this._getEquivalentSelection(selection);
    const storeAnnotation = equiv!.note!.getLyricForVerse(annotation.verse, annotation.parser);
    if (typeof (storeAnnotation) !== 'undefined') {
      equiv!.note!.removeAnnotations(annotation);
    }
    this.renderer.addToReplaceQueue(selection);
    annotation.deleted = true;
    await this.renderer.updatePromise();
  }

  /**
   * @param selector where to add or update the annotation
   * @param annotation a copy of the annotation to add/update
   * @returns
   */
  async addOrUpdateAnnotation(selector: SmoSelector, annotation: SmoLyric): Promise<void> {
    const selection = SmoSelection.noteFromSelector(this.score, selector);
    if (selection === null) {
      return;
    }
    this._undoSelection('update annotation', selection);
    selection.note!.addAnnotation(annotation);
    const equiv = this._getEquivalentSelection(selection);
    const altAnnotation = SmoNoteModifierBase.deserialize(annotation.serialize() as any) as SmoLyric;
    equiv!.note!.addAnnotation(altAnnotation);
    this.renderer.addToReplaceQueue(selection);
    await this.renderer.updatePromise();
  }

  /**
   * Delete all the notes for the currently selected voice
   * @returns 
   */
  async depopulateVoice(): Promise<void> {
    const measureSelections = this.undoTrackerMeasureSelections('depopulate voice');
    measureSelections.forEach((selection) => {
      const ix = selection.measure.getActiveVoice();
      if (ix !== 0) {
        SmoOperation.depopulateVoice(selection, ix);
        const equiv = this._getEquivalentSelection(selection);
        SmoOperation.depopulateVoice(equiv!, ix);
      }
    });
    SmoOperation.setActiveVoice(this.score, 0);
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Change the active voice in a multi-voice measure.
   * @param index 
   * @returns 
   */
  _changeActiveVoice(index: number): SmoSelection[] {
    const measuresToAdd: SmoSelection[] = [];
    const measureSelections = SmoSelection.getMeasureList(this.tracker.selections);
    measureSelections.forEach((measureSelection) => {
      if (index === measureSelection.measure.voices.length) {
        measuresToAdd.push(measureSelection);
      }
    });
    return measuresToAdd;
  }
  /**
   * Populate a new voice with default notes
   * @param index the voice to populate
   * @returns 
   */
  async populateVoice(index: number): Promise<void> {
    const measuresToAdd = this._changeActiveVoice(index);
    if (measuresToAdd.length === 0) {
      SmoOperation.setActiveVoice(this.score, index);
      this.tracker.selectActiveVoice();
      return this.renderer.updatePromise();
    }
    measuresToAdd.forEach((selection) => {
      this._undoSelection('popualteVoice', selection);
      SmoOperation.populateVoice(selection, index);
      const equiv = this._getEquivalentSelection(selection);
      SmoOperation.populateVoice(equiv!, index);
    });
    SmoOperation.setActiveVoice(this.score, index);
    this._renderChangedMeasures(measuresToAdd);
    await this.renderer.updatePromise();
    this.tracker.selectActiveVoice();
  }
  async swapVoices(voice1: number, voice2: number): Promise<void> {
    const selections = this.tracker.getSelectedMeasures();
    const altSelections = this._getEquivalentSelections(selections);
    SmoOperation.swapVoice(selections, voice1, voice2);
    SmoOperation.swapVoice(altSelections, voice1, voice2);
    this._renderChangedMeasures(selections);
  }
  /**
   * Assign an instrument to a set of measures
   * @param instrument the instrument to assign to the selections
   * @param selections 
   * @returns 
   */
  async changeInstrument(instrument: SmoInstrument, selections: SmoSelection[]): Promise<void> {
    if (typeof (selections) === 'undefined') {
      selections = this.tracker.selections;
    }
    // The whole score, so undo puts back the instrument as well as the measures it changed
    this._undoScore('change instrument');
    const altSelections = this._getEquivalentSelections(selections);
    SmoOperation.changeInstrument(instrument, this.score, selections);
    SmoOperation.changeInstrument(instrument, this.storeScore, altSelections);
    this.syncInstrumentSamples();
    this._renderChangedMeasures(selections);
    await this.renderer.updatePromise();
  }
  /**
   * Set the time signature, in every staff.  With no options, it is set on the selected measures and the music
   * that fits in the new length is kept.  With options, the measures are chosen by `applyTo`, and with
   * `preserveMusic` the music of those measures is re-barred into the new time signature, adding measures if
   * the new one holds less time, so that no music is lost.  Nothing happens, and no undo step is made, if the
   * measures already have this time signature.  It is one undo step.
   * @param timeSignature actual time signature
   * @param options which measures, and whether to preserve the music
   */
  async setTimeSignature(timeSignature: SmoTimeSignature, options?: SetTimeSignatureOptions): Promise<void> {
    if (options) {
      return this._setTimeSignatureInRange(timeSignature, options);
    }
    this._undoScore('Set time signature');
    const selections = this.tracker.selections;
    const altSelections = this._getEquivalentSelections(selections);
    SmoOperation.setTimeSignature(this.score, selections, timeSignature);
    SmoOperation.setTimeSignature(this.storeScore, altSelections, timeSignature);
    this._renderChangedMeasures(SmoSelection.getMeasureList(this.tracker.selections));
    return this.renderer.updatePromise();
  }
  private async _setTimeSignatureInRange(timeSignature: SmoTimeSignature, options: SetTimeSignatureOptions): Promise<void> {
    const selected = this.tracker.selections.map((sel) => sel.selector.measure);
    const range = timeSignatureRange(options.applyTo ?? 'Selected', selected, this.score.staves[0].measures.length);
    if (!range) {
      return;
    }
    const { firstMeasure, lastMeasure } = range;
    if (!SmoOperation.timeSignatureChanges(this.score, firstMeasure, lastMeasure, timeSignature)) {
      return;
    }
    const staffIndex = this.tracker.selections.length > 0 ? this.tracker.selections[0].selector.staff : 0;
    this._undoScore('Set time signature');
    if (options.preserveMusic === true && !SmoOperation.timeSignatureKeepsLength(this.score, firstMeasure, lastMeasure, timeSignature)) {
      // The measure count can change, so redraw everything
      SmoOperation.rebarMeasures(this.score, firstMeasure, lastMeasure, timeSignature);
      SmoOperation.rebarMeasures(this.storeScore, firstMeasure, lastMeasure, timeSignature);
      this.renderer.rerenderAll();
      await this.renderer.updatePromise();
      this.tracker.replaceSelection({ staff: staffIndex, measure: firstMeasure, voice: 0, tick: 0, pitches: [] }, true);
      return;
    }
    // Keep what fits: the music is not moved, so only the changed measures are redrawn.  This is also what
    // happens if only a display option changed, or the new time signature is as long as the old.
    const selections: SmoSelection[] = [];
    for (let m = firstMeasure; m <= lastMeasure; ++m) {
      const selection = SmoSelection.measureSelection(this.score, staffIndex, m);
      if (selection) {
        selections.push(selection);
      }
    }
    SmoOperation.setTimeSignature(this.score, selections, timeSignature);
    SmoOperation.setTimeSignature(this.storeScore, this._getEquivalentSelections(selections), timeSignature);
    this._renderChangedMeasures(selections);
    await this.renderer.updatePromise();
  }
  /**
   * Move selected staff up or down in the score.
   * @param index direction to move
   * @returns 
   */
  async moveStaffUpDown(index: number): Promise<void> {
    this._undoScore('re-order staves');
    // Get staff to move
    const selection = this._getEquivalentSelection(this.tracker.selections[0]);
    // Make the move in the model, and reset the view so we can see the new
    // arrangement
    SmoOperation.moveStaffUpDown(this.storeScore, selection!, index);
    this.viewAll();
    await this.renderer.updatePromise();
  }
  /**
   * Update the staff group for a score, which determines how the staves
   * are justified and bracketed
   * @param staffGroup 
   */
  async addOrUpdateStaffGroup(staffGroup: SmoSystemGroup): Promise<void> {
    this._undoScore('group staves');
    // Assume that the view is now set to full score
    this.score.addOrReplaceSystemGroup(staffGroup);
    this.storeScore.addOrReplaceSystemGroup(staffGroup);
    this.renderer.setDirty();
    await this.renderer.updatePromise();
  }
  async removeStaffGroup(staffGroup: SmoSystemGroup):Promise<void> {
    this._undoScore('ungroup staves');
    this.score.removeSystemGroup(staffGroup);
    this.storeScore.removeSystemGroup(staffGroup);
    this.renderer.setDirty();
    await this.renderer.updatePromise();
  }
  async clearSystemGroups(): Promise<void>{
    this._undoScore('clear staff groups');
    this.score.clearSystemGroups();
    this.storeScore.clearSystemGroups();
    this.renderer.setDirty();
    await this.renderer.updatePromise();
  }
  /**
   * Hide or show the music stave above a staff's guitar tablature, for all of its tab staves.  Used by
   * the View Staves dialog; the Guitar Tablature dialog sets it for one tab stave.
   * @param storeStaff the staff's index in the full score
   * @param hide true to hide the music stave
   */
  async setMusicStaveHidden(storeStaff: number, hide: boolean) {
    const staff = this.storeScore.staves[storeStaff];
    if (!staff || staff.tabStaves.length === 0) {
      return;
    }
    // Tab staves belong to the staff, not its measures, so a measure undo wouldn't restore them
    this._undoScore('hide music stave');
    staff.tabStaves.forEach((ts) => ts.hideMusicStave = hide);
    const displayed = this.staffMap.indexOf(storeStaff);
    if (displayed >= 0) {
      this.score.staves[displayed].tabStaves.forEach((ts) => ts.hideMusicStave = hide);
    }
    this.renderer.setRefresh();
    await this.renderer.updatePromise();
  }
  async updateTabStave(tabStave: SmoTabStave) {
    const selections = SmoSelection.getMeasuresBetween(this.score, tabStave.startSelector, tabStave.endSelector);
    const altSelections = this._getEquivalentSelections(selections);
    if (selections.length === 0) {
      return;
    }
    // Tab staves belong to the staff, not its measures, so a measure undo wouldn't restore them
    this._undoScore('updateTabStave');
    const staff: number = selections[0].selector.staff;
    const altStaff = altSelections[0].selector.staff;
    const altTabStave = new SmoTabStave(tabStave.serialize());
    altTabStave.startSelector.staff = altStaff;
    altTabStave.endSelector.staff = altStaff;
    altTabStave.attrs.id = tabStave.attrs.id;
    this.score.staves[staff].updateTabStave(tabStave);
    this.storeScore.staves[altStaff].updateTabStave(altTabStave);
    this._renderChangedMeasures(SmoSelection.getMeasureList(this.tracker.selections));
    await this.renderer.updatePromise();
  }
  async removeTabStave() {
    const selections = this.tracker.selections;
    const altSelections = this._getEquivalentSelections(selections);
    if (selections.length === 0) {
      return;
    }
    // Tab staves belong to the staff, not its measures, so a measure undo wouldn't restore them
    this._undoScore('updateTabStave');
    const stavesToRemove: SmoTabStave[] = [];
    const altStavesToRemove: SmoTabStave[] = [];
    const added: Record<string, SmoTabStave> = {};
    selections.forEach((sel, ix) => {
      const altSel = altSelections[ix];
      const tabStave = sel.staff.getTabStaveForMeasure(sel.selector);
      const altTabStave = altSel.staff.getTabStaveForMeasure(altSel.selector);
      if (tabStave && altTabStave) {
        if (!added[tabStave.attrs.id]) {
          added[tabStave.attrs.id] = tabStave;
          stavesToRemove.push(tabStave);
          altStavesToRemove.push(altTabStave);
        }
      }
    });
    selections[0].staff.removeTabStaves(stavesToRemove);
    altSelections[0].staff.removeTabStaves(altStavesToRemove);
    this._renderChangedMeasures(SmoSelection.getMeasureList(this.tracker.selections));
    await this.renderer.updatePromise();
  }
  /**
   * Update tempo for all or part of the score
   * @param measure the measure with the tempo.  Tempo is measure-wide parameter
   * @param scoreMode if true, update whole score.  Else selections
   * @returns 
   */
  async updateTempoScore(measure: SmoMeasure, tempo: SmoTempo, scoreMode: boolean, selectionMode: boolean): Promise<void> {
    let measureIndex = 0;    
    const originalTempo = new SmoTempo(measure.tempo);
    this._undoColumn('update tempo', measure.measureNumber.measureIndex);
    let startMeasure = measure.measureNumber.measureIndex;
    let endMeasure = this.score.staves[0].measures.length;
    let displayed = false;
    if (selectionMode) {
      const endSel = this.tracker.getExtremeSelection(1);
      if (endSel.selector.measure > startMeasure) {
        endMeasure = endSel.selector.measure;
      }
    }
    // If we are only changing the position of the text, it only affects the tempo measure.
    if (SmoTempo.eq(originalTempo, tempo) && tempo.yOffset !== originalTempo.yOffset && endMeasure > startMeasure) {
      endMeasure = startMeasure + 1;          
    }
    for (measureIndex = startMeasure; measureIndex < endMeasure; ++measureIndex) {
      if (!scoreMode && !selectionMode) {
        // If not whole score or selections, change until the tempo doesn't match previous measure's tempo (next tempo change)
        const compMeasure = this.score.staves[0].measures[measureIndex];
        if (SmoTempo.eq(originalTempo, compMeasure.tempo) || displayed === false) {
          const sel = SmoSelection.measureSelection(this.score, 0, measureIndex);
          const altSel = SmoSelection.measureSelection(this.storeScore, 0, measureIndex);
          if (sel && sel.measure.tempo.display && !displayed) {
            this.renderer.addToReplaceQueue(sel);
            displayed = true;
          }
          if (sel) {
            SmoOperation.addTempo(this.score, sel, tempo);
          }
          if (altSel) {
            SmoOperation.addTempo(this.storeScore, altSel, tempo);
          }
        } else {
          break;
        }
      } else {
        const sel = SmoSelection.measureSelection(this.score, 0, measureIndex);
        const altSel = SmoSelection.measureSelection(this.storeScore, 0, measureIndex);
        if (sel) {
          SmoOperation.addTempo(this.score, sel, tempo);
          if (!displayed) {
            this.renderer.addToReplaceQueue(sel);
            displayed = true;
          }
        }
        if (altSel) {
          SmoOperation.addTempo(this.storeScore, altSel, tempo);
        }
      }
    }
    await this.renderer.updatePromise();
  }
  async updateTabNote(tabNote: SmoTabNote) {
    const selections = SmoSelection.getMeasuresBetween(this.score, 
      this.tracker.getExtremeSelection(-1).selector, this.tracker.getExtremeSelection(1).selector);
    const altSelections = this._getEquivalentSelections(selections);
    this._undoSelections('updateTabNote', selections);
    SmoOperation.updateTabNote(selections, tabNote);
    SmoOperation.updateTabNote(altSelections, tabNote);
    this.renderer.addToReplaceQueue(selections);
    await this.renderer.updatePromise();
  }
  /**
   * Set the text drawn on the tab stave instead of fret numbers, on the selected notes.  An empty list removes it.
   * @param texts text for each pitch position that has some
   */
  async setFretText(texts: SmoFretTextEntry[]) {
    const selections = this.tracker.selections.filter((sel) => sel.note !== null);
    if (!selections.length) {
      return;
    }
    const altSelections = this._getEquivalentSelections(selections);
    const measureSelections = SmoSelection.getMeasureList(selections);
    this._undoSelections('fret text', measureSelections);
    SmoOperation.setFretText(selections, texts);
    SmoOperation.setFretText(altSelections, texts);
    this.renderer.addToReplaceQueue(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Set the accidentals above and below, and delayed, on the trills, mordents and turns of the selected notes
   * @param options the fields to set; fields left out are unchanged
   */
  async setOrnamentOptions(options: SmoOrnamentOptions) {
    const selections = this.tracker.selections.filter((sel) => sel.note !== null);
    if (!selections.length) {
      return;
    }
    const altSelections = this._getEquivalentSelections(selections);
    const measureSelections = SmoSelection.getMeasureList(selections);
    this._undoSelections('ornament options', measureSelections);
    SmoOperation.setOrnamentOptions(selections, options);
    SmoOperation.setOrnamentOptions(altSelections, options);
    this.renderer.addToReplaceQueue(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Set the finger and string numbers on the selected notes, by pitch position.  An empty list removes them.
   * @param entries one entry per pitch position that has a finger or string number
   */
  async setFingering(entries: Partial<SmoFingeringEntry>[]) {
    const selections = this.tracker.selections.filter((sel) => sel.note !== null);
    if (!selections.length) {
      return;
    }
    const altSelections = this._getEquivalentSelections(selections);
    const measureSelections = SmoSelection.getMeasureList(selections);
    this._undoSelections('fingering', measureSelections);
    SmoOperation.setFingering(selections, entries);
    SmoOperation.setFingering(altSelections, entries);
    this.renderer.addToReplaceQueue(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Set the guitar bend on the selected notes.  An empty phrase removes it.
   * @param phrase the steps of the bend
   */
  async setBend(phrase: SmoBendStep[]) {
    const selections = this.tracker.selections.filter((sel) => sel.note !== null);
    if (!selections.length) {
      return;
    }
    const altSelections = this._getEquivalentSelections(selections);
    const measureSelections = SmoSelection.getMeasureList(selections);
    this._undoSelections('bend', measureSelections);
    SmoOperation.setBend(selections, phrase);
    SmoOperation.setBend(altSelections, phrase);
    this.renderer.addToReplaceQueue(measureSelections);
    await this.renderer.updatePromise();
  }
  async removeTabNote() {
    const selections = SmoSelection.getMeasuresBetween(this.score, 
      this.tracker.getExtremeSelection(-1).selector, this.tracker.getExtremeSelection(1).selector);
    const altSelections = this._getEquivalentSelections(selections);
    this._undoSelections('updateTabNote', selections);
    SmoOperation.removeTabNote(selections);
    SmoOperation.removeTabNote(altSelections);
    this.renderer.addToReplaceQueue(selections);
    await this.renderer.updatePromise();
  }
  /**
   * 'remove' tempo, which means either setting the bars to the 
   * default tempo, or the previously-set tempo.
   * @param scoreMode whether to reset entire score
   */
  async removeTempo(measure: SmoMeasure, tempo: SmoTempo, scoreMode: boolean, selectionMode: boolean): Promise<void> {
    const startSelection = this.tracker.selections[0];
    if (startSelection.selector.measure > 0) {
      const measureIx = startSelection.selector.measure - 1;
      const target = startSelection.staff.measures[measureIx];
      const tempo = target.getTempo();
      const newTempo = new SmoTempo(tempo);
      newTempo.display = false;
      this.updateTempoScore(measure, newTempo, scoreMode, selectionMode);
    } else {
      this.updateTempoScore(measure, new SmoTempo(SmoTempo.defaults), scoreMode, selectionMode);
    }
    await this.renderer.updatePromise();
  }
  /**
   * The selected grace notes (grace note mode): the note in the score and the store score, the indices
   * of the selected grace notes, and the grace notes themselves in both scores.  Null if no grace note
   * is selected.
   */
  _graceEdit(): GraceEdit | null {
    const current = this.tracker.getSelectedGraceIndices();
    if (!current || !current.selection.note) {
      return null;
    }
    const altSelection = this._getEquivalentSelection(current.selection);
    if (!altSelection || !altSelection.note) {
      return null;
    }
    const note = current.selection.note;
    const altNote = altSelection.note;
    const indices = current.indices.filter((ix) => ix < note.graceNotes.length && ix < altNote.graceNotes.length);
    return {
      selection: current.selection,
      altSelection,
      indices,
      grace: indices.map((ix) => note.graceNotes[ix]),
      altGrace: indices.map((ix) => altNote.graceNotes[ix])
    };
  }
  /**
   * Undo for a change to a note's grace notes: the measure, and the slurs on its grace notes, whose
   * indices may change, as one undo step.
   * @returns the measure selections to redraw
   */
  _undoGraceChange(label: string, selection: SmoSelection): SmoSelection[] {
    const grouping = this.storeUndo.grouping;
    this.storeUndo.grouping = true;
    const measureSelections = this.undoMeasureRange(label, SmoSelection.getMeasureList([selection]));
    SmoOperation.graceSlursAt(selection.staff, selection.selector).forEach((slur) => {
      this.undoStaffModifier(label, slur, UndoBuffer.bufferSubtypes.UPDATE);
    });
    this.storeUndo.grouping = grouping;
    return measureSelections;
  }
  /**
   * Redraw after a grace note change and select grace notes of the note again, by index (an empty
   * list selects the note)
   */
  async _finishGraceEdit(measureSelections: SmoSelection[], selector: SmoSelector, indices: number[]): Promise<void> {
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
    this.tracker.selectGraceNotes(selector, indices);
  }
  /**
   * In grace note mode, select the grace note before or after the selected one (the arrow buttons
   * and keys).  It stops at the first and last grace note.
   * @param offset -1 or 1
   */
  async moveGraceNoteSelection(offset: number): Promise<void> {
    this.tracker.moveGraceNoteSelection(offset);
  }
  /**
   * End grace note mode: select the note the grace notes are on
   */
  async endGraceNoteMode(): Promise<void> {
    const current = this.tracker.getSelectedGraceIndices();
    if (current) {
      this.tracker.selectGraceNotes(current.selection.selector, []);
    }
  }
  /**
   * Slur from the first selected grace note to its note (the usual slur for a grace note)
   */
  async slurGraceNoteToNote(): Promise<void> {
    const edit = this._graceEdit();
    if (!edit || !edit.indices.length) {
      return;
    }
    await this._addGraceSlur(edit, edit.indices[0], -1);
  }
  async _addGraceSlur(edit: GraceEdit, fromIndex: number, toIndex: number): Promise<void> {
    const modifier = SmoOperation.createGraceSlur(this.score, edit.selection, fromIndex, toIndex);
    const altModifier = SmoOperation.createGraceSlur(this.storeScore, edit.altSelection, fromIndex, toIndex);
    altModifier.attrs.id = modifier.attrs.id;
    edit.selection.staff.addStaffModifier(modifier);
    edit.altSelection.staff.addStaffModifier(altModifier);
    this.undoStaffModifier('add slur', modifier, UndoBuffer.bufferSubtypes.ADD);
    await this._finishGraceEdit(SmoSelection.getMeasureList([edit.selection]), edit.selection.selector, edit.indices);
  }
  /**
   * Add a grace note.  In grace note mode it goes after the last selected grace note, copying its pitches
   * and length.  Otherwise each selected note gets one at the end.  The new grace note is selected when
   * there is one note.
   */
  async addGraceNote(): Promise<void> {
    const edit = this._graceEdit();
    if (edit && edit.indices.length) {
      const last = edit.indices[edit.indices.length - 1];
      const index = last + 1;
      const measureSelections = this._undoGraceChange('add grace note', edit.selection);
      const source = edit.grace[edit.grace.length - 1];
      const grace = new SmoGraceNote({
        pitches: JSON.parse(JSON.stringify(source.pitches)), ticks: JSON.parse(JSON.stringify(source.ticks))
      });
      const altGrace = new SmoGraceNote({
        pitches: JSON.parse(JSON.stringify(edit.altGrace[edit.altGrace.length - 1].pitches)),
        ticks: JSON.parse(JSON.stringify(source.ticks))
      });
      altGrace.attrs.id = grace.attrs.id;
      SmoOperation.addGraceNote(edit.selection, grace, index);
      SmoOperation.addGraceNote(edit.altSelection, altGrace, index);
      await this._finishGraceEdit(measureSelections, edit.selection.selector, [index]);
      return;
    }
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('add grace note');
    selections.forEach((selection) => {
      const index = selection.note!.getGraceNotes().length;
      const pitches = JSON.parse(JSON.stringify(selection.note!.pitches));
      const grace = new SmoGraceNote({
        pitches, ticks:
          { numerator: 2048, denominator: 1, remainder: 0 }
      });
      SmoOperation.addGraceNote(selection, grace, index);

      const altPitches = JSON.parse(JSON.stringify(selection.note!.pitches));
      const altGrace = new SmoGraceNote({
        pitches: altPitches, ticks:
          { numerator: 2048, denominator: 1, remainder: 0 }
      });
      altGrace.attrs.id = grace.attrs.id;
      const altSelection = this._getEquivalentSelection(selection);
      SmoOperation.addGraceNote(altSelection!, altGrace, index);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
    // New grace notes are selected as they're entered, so the next keys act on them
    if (selections.length === 1 && selections[0].note) {
      this.tracker.selectGraceNotes(selections[0].selector, [selections[0].note.graceNotes.length - 1]);
    }
  }

  /**
   * remove selected grace note
   * @returns
   */
  async removeGraceNote(): Promise<void> {
    const edit = this._graceEdit();
    if (edit && edit.indices.length) {
      const measureSelections = this._undoGraceChange('remove grace note', edit.selection);
      SmoOperation.removeGraceNotes(edit.selection, edit.indices);
      SmoOperation.removeGraceNotes(edit.altSelection, edit.indices);
      // select the grace note before the deleted ones, or the first one left, or the note
      const left = edit.selection.note!.graceNotes.length;
      const next = left === 0 ? [] : [Math.min(Math.max(edit.indices[0] - 1, 0), left - 1)];
      await this._finishGraceEdit(measureSelections, edit.selection.selector, next);
      return;
    }
    const selections = this.tracker.selections;
    const grouping = this.storeUndo.grouping;
    this.storeUndo.grouping = true;
    const measureSelections = this.undoTrackerMeasureSelections('remove grace note');
    selections.forEach((selection) => {
      SmoOperation.graceSlursAt(selection.staff, selection.selector).forEach((slur) => {
        this.undoStaffModifier('remove grace note', slur, UndoBuffer.bufferSubtypes.UPDATE);
      });
    });
    this.storeUndo.grouping = grouping;
    selections.forEach((selection) => {
      SmoOperation.removeGraceNote(selection, 0);
      const altSel = (this._getEquivalentSelection(selection));
      SmoOperation.removeGraceNote(altSel!, 0);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Toggle slash in stem of grace note
   */
  async slashGraceNotes(): Promise<void> {
    const grace = this.tracker.getSelectedGraceNotes();
    const measureSelections = this.undoTrackerMeasureSelections('slash grace note toggle');
    grace.forEach((gn) => {
      SmoOperation.slashGraceNotes(gn);
      if (gn.selection !== null) {
        const altSelection = this._getEquivalentSelection(gn.selection);
        const altGn = this._getEquivalentGraceNote(altSelection!, gn.modifier as SmoGraceNote);
        SmoOperation.slashGraceNotes({
          selection: altSelection, modifier: altGn as any,
          box: SvgBox.default, index: 0
        });
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  async transposeScore(offset: number): Promise<void> {
    this._undoScore('transpose score');
    SmoOperation.transposeScore(this.score, offset);
    SmoOperation.transposeScore(this.storeScore, offset);
    this.renderer.rerenderAll();
    await this.renderer.updatePromise();
  }
  /**
   * transpose selected notes
   * @param offset 1/2 steps
   * @returns 
   */
  async transposeSelections(offset: number): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('transpose');
    const grace = this.tracker.getSelectedGraceNotes();
    if (grace.length) {
      grace.forEach((artifact) => {
        if (artifact.selection !== null && artifact.selection.note !== null) {
          const gn1 = artifact.modifier as SmoGraceNote;
          const index = artifact.selection.note.graceNotes.findIndex((x) => x.attrs.id === gn1.attrs.id);
          const altSelection = this._getEquivalentSelection(artifact.selection);
          const pitchIndex = this.tracker.getGracePitchIndex();
          if (altSelection && altSelection.note !== null) {
            const gn2 = altSelection.note.graceNotes[index];
            SmoOperation.transposeGraceNotes(altSelection!, [gn2], offset, pitchIndex);
          }
          SmoOperation.transposeGraceNotes(artifact.selection, [gn1], offset, pitchIndex);
        }
      });

    } else {
      let isPercussion = false;
      selections.forEach((selected) => {
        SmoOperation.transpose(selected, offset);
        if (selected.staff.getStaffInstrument(selected.selector.measure).isPercussion) {
          isPercussion = true;
        }
        const altSel = this._getEquivalentSelection(selected);
        SmoOperation.transpose(altSel!, offset);
      });
      // if this is percussion, set that property
      if (isPercussion) {
        this.score.setNoteInstrumentProperties();
        this.storeScore.setNoteInstrumentProperties()
      }
      if (selections.length === 1 && this.score.preferences.autoPlay) {
        SuiOscillator.playSelectionNow(selections[0], this.score, 1);
      }
    }
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * toggle the accidental spelling of the selected notes
   * @returns
   */
  async toggleEnharmonic(): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('toggle enharmonic');
    const grace = this.tracker.getSelectedGraceNotes();
    if (grace.length) {
      grace.forEach((artifact) => {
        SmoOperation.toggleGraceNoteEnharmonic(artifact.selection!, [artifact.modifier as SmoGraceNote]);
        const altSelection = this._getEquivalentSelection(artifact.selection!);
        const altGr = this._getEquivalentGraceNote(altSelection!, artifact.modifier as SmoGraceNote);
        SmoOperation.toggleGraceNoteEnharmonic(altSelection!,
          [altGr]);
      });
    } else {
      selections.forEach((selected) => {
        if (typeof (selected.selector.pitches) === 'undefined') {
          selected.selector.pitches = [];
        }
        SmoOperation.toggleEnharmonic(selected);
        const altSel = this._getEquivalentSelection(selected);
        SmoOperation.toggleEnharmonic(altSel!);
      });
    }
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }

  /**
   * Toggle cautionary/courtesy accidentals
   */
  async toggleCourtesyAccidentals(): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('toggle courtesy accidental');
    const grace = this.tracker.getSelectedGraceNotes();
    if (grace.length) {
      grace.forEach((artifact) => {
        const gn1 = [artifact.modifier] as SmoGraceNote[];
        SmoOperation.toggleGraceNoteCourtesy(artifact.selection, gn1);
        const altSel = this._getEquivalentSelection(artifact.selection!);
        const gn2 = this._getEquivalentGraceNote(altSel!, gn1[0]);
        SmoOperation.toggleGraceNoteCourtesy(altSel!, [gn2]);
      });
    } else {
      selections.forEach((selection) => {
        SmoOperation.toggleCourtesyAccidental(selection);
        const altSel = this._getEquivalentSelection(selection);
        SmoOperation.toggleCourtesyAccidental(altSel!);
      });
    }
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }

  /**
   * change the duration of notes for selected, creating more 
   * or fewer notes. 
   * After the change, reset the selection so it's as close as possible 
   * to the original length
   * @param operation 
   * @returns 
   */
  async batchDurationOperation(operation: BatchSelectionOperation): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('change duration');
    const grace = this.tracker.getSelectedGraceNotes();
    const graceMap: Record<string, BatchSelectionOperation> = {
      doubleDuration: 'doubleGraceNoteDuration',
      halveDuration: 'halveGraceNoteDuration',
      dotDuration: 'dotGraceNoteDuration',
      undotDuration: 'undotGraceNoteDuration'
    };
    if (grace.length && typeof (graceMap[operation]) !== 'undefined') {
      operation = graceMap[operation];
      grace.forEach((artifact) => {
        (SmoOperation as any)[operation](artifact.selection, artifact.modifier);
        const altSelection = this._getEquivalentSelection(artifact.selection!);
        const gn2 = this._getEquivalentGraceNote(altSelection!, artifact.modifier as SmoGraceNote);
        (SmoOperation as any)[operation](altSelection!, gn2);
      });
      // Grace notes are out of time: only the grace note changes.  Keep it selected.
      const edit = this._graceEdit();
      if (edit) {
        await this._finishGraceEdit(measureSelections, edit.selection.selector, edit.indices);
        return;
      }
    } else if (grace.length) {
      // other duration changes don't apply to grace notes
      return;
    } else {
      const altAr = this._getEquivalentSelections(selections);
      SmoOperation.batchSelectionOperation(this.score, selections, operation);
      SmoOperation.batchSelectionOperation(this.storeScore, altAr, operation);
    }
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Toggle selected modifier on selected notes
   * @param modifier 
   * @param ctor parent class constructor (e.g. SmoOrnament)
   * @returns 
   */
  async toggleArticulation(modifier: string, ctor: string): Promise<void> {
    const measureSelections = this.undoTrackerMeasureSelections('toggle articulation');
    this.tracker.selections.forEach((sel) => {
      if (ctor === 'SmoArticulation') {
        const aa = new SmoArticulation({ articulation: modifier });
        const altAa = new SmoArticulation({ articulation: modifier });
        altAa.attrs.id = aa.attrs.id;
        if (sel.note) {
          sel.note.toggleArticulation(aa);
        }
        const altSelection = this._getEquivalentSelection(sel);
        if (altSelection && altSelection.note) {
          altSelection.note.toggleArticulation(altAa);
        }
      } else {
        const aa = new SmoOrnament({ ornament: modifier });
        const altAa = new SmoOrnament({ ornament: modifier });
        altAa.attrs.id = aa.attrs.id;
        const altSelection = this._getEquivalentSelection(sel!);
        if (sel.note) {
          sel.note.toggleOrnament(aa);
        }
        if (altSelection && altSelection.note) {
          altSelection.note.toggleOrnament(altAa);
        }
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  async setArticulation(modifier: SmoArticulation, set: boolean): Promise<void> {
    const measureSelections = this.undoTrackerMeasureSelections('set articulation');
    this.tracker.selections.forEach((sel) => {
      const altAa = new SmoArticulation(modifier);
      if (sel.note) {
        sel.note.setArticulation(modifier, set);
      }
      const altSelection = this._getEquivalentSelection(sel);
      if (altSelection && altSelection.note) {
        altSelection.note.toggleArticulation(altAa);
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();    
  }
  async setOrnament(modifier: SmoOrnament, set: boolean): Promise<void> {
    const measureSelections = this.undoTrackerMeasureSelections('set articulation');
    this.tracker.selections.forEach((sel) => {
      const altAa = new SmoOrnament(modifier);
      if (sel.note) {
        sel.note.setOrnament(modifier, set);
      }
      const altSelection = this._getEquivalentSelection(sel);
      if (altSelection && altSelection.note) {
        altSelection.note.setOrnament(altAa, set);
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();    
  }
  /**
   * convert non-tuplet not to a tuplet
   * @param params
   */
  async makeTuplet(params: MakeTupletOperation): Promise<void> {
    const selection = this.tracker.selections[0];
    const measureSelections = this.undoTrackerMeasureSelections('make tuplet');
    SmoOperation.makeTuplet(selection, params);
    const altSelection = this._getEquivalentSelection(selection!);
    SmoOperation.makeTuplet(altSelection!, params);
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Convert selected tuplet to a single (if possible) non-tuplet
   */
  async unmakeTuplet(): Promise<void> {
    const selection = this.tracker.selections[0];
    const measureSelections = this.undoTrackerMeasureSelections('unmake tuplet');
    SmoOperation.unmakeTuplet(selection);
    const altSelection = this._getEquivalentSelection(selection);
    SmoOperation.unmakeTuplet(altSelection!);
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }

  /**
   * Create a chord by adding an interval to selected note
   * @param interval 1/2 steps
   * @returns 
   */
  async setInterval(interval: number): Promise<void> {
    const edit = this._graceEdit();
    if (edit) {
      const measureSelections = this._undoGraceChange('set interval', edit.selection);
      SmoOperation.addGraceNoteInterval(edit.selection, edit.grace, interval);
      SmoOperation.addGraceNoteInterval(edit.altSelection, edit.altGrace, interval);
      await this._finishGraceEdit(measureSelections, edit.selection.selector, edit.indices);
      return;
    }
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('set interval');
    selections.forEach((selected) => {
      SmoOperation.interval(selected, interval);
      const altSelection = this._getEquivalentSelection(selected);
      SmoOperation.interval(altSelection!, interval);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }

  /**
   * change the selected chord into a single note
   * @returns
   */
  async collapseChord(): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('collapse chord');
    selections.forEach((selected) => {
      const note: SmoNote | null = selected.note;
      if (note) {
        const pp = JSON.parse(JSON.stringify(note.pitches[0]));
        const altpp = JSON.parse(JSON.stringify(note.pitches[0]));
        // No operation for this?
        note.pitches = [pp];
        const altSelection = this._getEquivalentSelection(selected);
        altSelection!.note!.pitches = [altpp];
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Toggle chicken-scratches, for jazz improv, comping etc.
   */
  async toggleSlash(): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('make slash');
    selections.forEach((selection) => {
      SmoOperation.toggleSlash(selection);
      const altSel = this._getEquivalentSelection(selection);
      SmoOperation.toggleSlash(altSel!);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * make selected notes into a rest, or visa-versa
   * @returns
   */
  async makeRest(): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('make rest');
    selections.forEach((selection) => {
      SmoOperation.toggleRest(selection);
      const altSel = this._getEquivalentSelection(selection);
      SmoOperation.toggleRest(altSel!);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  async clearAllBeams(): Promise<void> {
    this._undoScore('clearAllBeams');
    SmoOperation.clearAllBeamGroups(this.score);
    SmoOperation.clearAllBeamGroups(this.storeScore);
    await this.awaitRender();
  }
  /**
   * Set the beam grouping of measures, for compound or irregular meters such as 3 + 2 in 5/8.
   * An empty grouping goes back to the default for the meter.  This replaces any hand-placed beams
   * in those measures.
   * @param groups the longest beam group for each group in turn, whole numbers from 1 to 4
   * @param scope the measures of the selected notes, or every measure in the score
   */
  async setBeamGroups(groups: number[], scope: 'selections' | 'all'): Promise<void> {
    if (scope === 'all') {
      this._undoScore('beam groups');
      SmoOperation.setAllBeamGroups(this.score, groups);
      SmoOperation.setAllBeamGroups(this.storeScore, groups);
      await this.awaitRender();
      return;
    }
    await this.modifyCurrentSelections('beam groups', (score, selections) => {
      SmoOperation.setBeamGroups(score, selections, groups);
    });
  }
  /**
   * Fill the selected measures with rests.  This removes all the notes and voices in them, and anything
   * attached to those notes, such as slurs and text.  It is one undo step.
   * @param fill which rests: the largest that fit, a rest for each beat, or eighth rests
   */
  async fillMeasures(fill: MeasureFillType): Promise<void> {
    const selections = this.tracker.selections;
    if (selections.length < 1) {
      return;
    }
    const measureSelections = SmoSelection.getMeasureList(selections);
    this._undoScore('fill measures');
    // The text groups are replaced below, and only the old ones know what they drew on the page
    await this.renderer.unrenderTextGroups();
    SmoOperation.fillMeasures(this.score, selections, fill);
    SmoOperation.fillMeasures(this.storeScore, this._getEquivalentSelections(selections), fill);
    // The displayed score's staves can be numbered differently from the stored score's.  The stored
    // score is the one that is right about which text was attached to which staff.
    this.score.synchronizeTextGroups(this.storeScore.textGroups);
    this._renderChangedMeasures(measureSelections);
    await this.renderer.rerenderTextGroups();
    await this.renderer.updatePromise();
  }
  async clearSelectedBeams() {
    const selections = this.tracker.selections;
    const measures = SmoSelection.getMeasureList(selections);
    const altSelections = this._getEquivalentSelections(selections);
    SmoOperation.clearBeamGroups(this.score, selections);
    SmoOperation.clearBeamGroups(this.storeScore, altSelections);
    this._renderChangedMeasures(measures);
    await this.renderer.updatePromise();
  }
  /**
   * toggle the 'end beam' flag for selected notes
   * @returns 
   */
  async unbeamSelections(): Promise<void> {
    const edit = this._graceEdit();
    if (edit) {
      // break the beam after the selected grace notes, or join it again
      const measureSelections = this._undoGraceChange('toggle grace beam', edit.selection);
      SmoOperation.toggleGraceBeamBreak(edit.grace);
      edit.altGrace.forEach((gg, ix) => { gg.beamState = edit.grace[ix].beamState; });
      await this._finishGraceEdit(measureSelections, edit.selection.selector, edit.indices);
      return;
    }
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('toggle beam group');
    selections.forEach((selection) => {
      SmoOperation.unbeamSelections(selection);
      const altSel = this._getEquivalentSelection(selection);
      SmoOperation.unbeamSelections(altSel!);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Put the selected notes back to automatic beaming, removing any hand-placed beam breaks and joins
   */
  async autoBeamSelections(): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('auto beam selections');
    SmoOperation.autoBeamSelections(this.score, selections);
    SmoOperation.autoBeamSelections(this.storeScore, this._getEquivalentSelections(selections));
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Set the stem direction of the selected notes
   * @param flagState one of SmoNote.flagStates: auto, up or down
   */
  async setStemDirection(flagState: number): Promise<void> {
    const selections = this.tracker.selections;
    if (selections.length < 1) {
      return;
    }
    const measureSelections = this.undoTrackerMeasureSelections('set stem direction');
    SmoOperation.setStemDirection(selections, flagState);
    SmoOperation.setStemDirection(this._getEquivalentSelections(selections), flagState);
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  async toggleCue() {
    const measureSelections = this.undoTrackerMeasureSelections('toggle note cue');
    this.tracker.selections.forEach((selection) => {
      const altSelection = this._getEquivalentSelection(selection);
      if (selection.note && selection.note.isRest() === false) {
        selection.note.isCue = !selection.note.isCue;
        if (altSelection && altSelection.note) {
          altSelection.note.isCue = selection.note.isCue;
        }
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
  * up or down
  * @returns 
  */
  async toggleBeamDirection(): Promise<void> {
    const selections = this.tracker.selections;
    if (selections.length < 1) {
      return;
    }
    const measureSelections = this.undoTrackerMeasureSelections('toggle beam direction');
    SmoOperation.toggleBeamDirection(selections);
    SmoOperation.toggleBeamDirection(this._getEquivalentSelections(selections));
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Add the selected notes to a beam group
   */
  async beamSelections(): Promise<void> {
    const edit = this._graceEdit();
    if (edit) {
      const measureSelections = this._undoGraceChange('beam grace notes', edit.selection);
      SmoOperation.beamGraceNotes(edit.grace);
      SmoOperation.beamGraceNotes(edit.altGrace);
      await this._finishGraceEdit(measureSelections, edit.selection.selector, edit.indices);
      return;
    }
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('beam selections');
    SmoOperation.beamSelections(this.score, selections);
    SmoOperation.beamSelections(this.storeScore, this._getEquivalentSelections(selections));
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * change key signature for selected measures
   * @param keySignature vex key signature
   */
  async addKeySignature(keySignature: string): Promise<void> {
    const measureSelections = this.undoTrackerMeasureSelections('set key signature ' + keySignature);
    measureSelections.forEach((sel) => {
      SmoOperation.addKeySignature(this.score, sel, keySignature);
      const altSel = this._getEquivalentSelection(sel);
      SmoOperation.addKeySignature(this.storeScore, altSel!, keySignature);
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Sets a pitch from the piano widget.
   * @param pitch {Pitch}
   * @param chordPedal {boolean} - indicates we are adding to a chord
   */
  async setPitchPiano(pitch: Pitch, chordPedal: boolean): Promise<void> {
    const measureSelections = this.undoTrackerMeasureSelections(
      'setAbsolutePitch ' + pitch.letter + '/' + pitch.accidental);
    this.tracker.selections.forEach((selected) => {
      const npitch: Pitch = {
        letter: pitch.letter,
        accidental: pitch.accidental, octave: pitch.octave
      };
      const octave = SmoMeasure.defaultPitchForClef[selected.measure.clef].octave;
      npitch.octave += octave;
      const altSel = this._getEquivalentSelection(selected);
      if (chordPedal && selected.note) {
        selected.note.toggleAddPitch(npitch);
        altSel!.note!.toggleAddPitch(npitch);
      } else {
        SmoOperation.setPitch(selected, [npitch]);
        SmoOperation.setPitch(altSel!, [npitch]);
      }
    });
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * show or hide the piano widget
   * @param value to show it
   */
  async showPiano(value: boolean): Promise<void> {
    this.score.preferences.showPiano = value;
    this.storeScore.preferences.showPiano = value;
    if (value) {
      SuiPiano.showPiano();
    } else {
      SuiPiano.hidePiano();
    }
    await this.renderer.updatePromise();
  }
  /**
   * Render a pitch for each letter name-pitch in the string,
   * @param pitches letter names for pitches
   * @returns promise, resolved when all pitches rendered
   * @see setPitch
   */
  async setPitchesPromise(pitches: PitchLetter[]): Promise<any> {
    const self = this;
    const promise = new Promise((resolve: any) => {
      const fc = async (index: number) => {
        if (index >= pitches.length) {
          resolve();
        } else {
          await self.setPitch(pitches[index]);
          fc(index + 1);
        }
      };
      fc(0);
    });
    await promise;
  }

  async setPitches(pitches: Pitch[]): Promise<void> {
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('set pitches');
    const graceNotes = this.tracker.getSelectedGraceNotes();
    if (graceNotes.length === 1 && graceNotes[0].selection !== null && graceNotes[0].selection?.note !== null) {
      const grace1 = graceNotes[0].modifier as SmoGraceNote;
      const index = graceNotes[0].selection.note.graceNotes.findIndex((x) => x.attrs.id === grace1.attrs.id);

      const altSel = this._getEquivalentSelection(graceNotes[0].selection);
      if (altSel && altSel.note !== null) {
        const grace2 = altSel.note.graceNotes[index];
        grace2.pitches = pitches;
      }
      grace1.pitches = pitches;
      // redraw, then select the grace note again, so its outline is drawn where the grace note now is
      await this._finishGraceEdit(measureSelections, graceNotes[0].selection.selector, [index]);
      return;
    } else if( selections.length === 1) {
      const selected = selections[0];
      SmoOperation.setPitch(selected, pitches);
      const altSel = this._getEquivalentSelection(selected);
      SmoOperation.setPitch(altSel!, pitches);
      if (this.score.preferences.autoAdvance) {
        // Don't play the next note and the added pitch at the same time.
        this.tracker.deferNextAutoPlay();
        this.tracker.moveSelectionRight();
      }
      SuiOscillator.playSelectionNow(selected, this.score, 1);
    }

    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Add a pitch to the score at the cursor.  This tries to find the best pitch
   * to match the letter key (F vs F# for instance) based on key and surrounding notes
   * @param letter string
   */
  async setPitch(letter: PitchLetter): Promise<void> {
    const edit = this._graceEdit();
    if (edit) {
      const measureSelections = this._undoGraceChange('set pitch ' + letter, edit.selection);
      SmoOperation.setGraceNotePitch(edit.selection, edit.grace, letter);
      SmoOperation.setGraceNotePitch(edit.altSelection, edit.altGrace, letter);
      await this._finishGraceEdit(measureSelections, edit.selection.selector, edit.indices);
      return;
    }
    const selections = this.tracker.selections;
    const measureSelections = this.undoTrackerMeasureSelections('set pitch ' + letter);
    let isPercussion = false;
    selections.forEach((selected) => {
      const selector = selected.selector;
      if (selected.staff.getStaffInstrument(selected.selector.measure).isPercussion) {
        isPercussion = true;
      }
      let hintSel = SmoSelection.lastNoteSelectionNonRest(this.score,
        selector.staff, selector.measure, selector.voice, selector.tick);
      if (!hintSel) {
        hintSel = SmoSelection.nextNoteSelectionNonRest(this.score,
          selector.staff, selector.measure, selector.voice, selector.tick);
      }
      // The selection no longer exists, possibly deleted
      if (hintSel === null || hintSel.note === null) {
        return;
      }
      const pitch = SmoMusic.getLetterNotePitch(hintSel.note.pitches[0],
        letter, hintSel.measure.keySignature);
      SmoOperation.setPitch(selected, [pitch]);
      const altSel = this._getEquivalentSelection(selected);
      SmoOperation.setPitch(altSel!, [pitch]);
      if (this.score.preferences.autoAdvance) {
        // Don't play the next note and the added pitch at the same time.
        this.tracker.deferNextAutoPlay();
        this.tracker.moveSelectionRight();
      }
    });
    if (isPercussion) {
      this.score.setNoteInstrumentProperties();
      this.storeScore.setNoteInstrumentProperties()
    }
    if (selections.length === 1 && this.score.preferences.autoPlay) {
      SuiOscillator.playSelectionNow(selections[0], this.score, 1);
    }
    this._renderChangedMeasures(measureSelections);
    await this.renderer.updatePromise();
  }
  /**
   * Generic clipboard copy action
   */
  async copy(): Promise<void> {
    const altAr: SmoSelection[] = [];
    this.tracker.selections.forEach((sel) => {
      const noteSelection = this._getEquivalentSelection(sel);
      if (noteSelection !== null) {
        altAr.push(noteSelection);
      }
    });
    this.storePaste.setSelections(this.storeScore, altAr);
    await this.renderer.updatePromise();
  }
  /**
   * The voices that Select Voice can offer for the current selection: empty unless some selected
   * measure has more than one voice.
   */
  getSelectVoiceChoices(): number[] {
    return SmoSelection.voiceChoices(this.score, this.tracker.selections);
  }
  /**
   * Select all the notes of a voice in the measures that currently have a selection.  Only the
   * selection changes: no edit is made and no undo is recorded.
   * @param voice the voice to select (0-3)
   */
  async selectVoice(voice: number): Promise<void> {
    this.tracker.selectVoice(voice);
  }
  /**
   * The most voices any of the selected measures has, for the Copy Voices menu
   */
  getSelectionVoiceCount(): number {
    let rv = 0;
    this.tracker.getSelectedMeasures().forEach((sel) => {
      rv = Math.max(rv, sel.measure.voices.length);
    });
    return rv;
  }
  /**
   * Where a voice paste would go, in the full score: the selected staff and measure, and the
   * measures from there that the copied voices cover (adding up measure lengths until the copy fits,
   * but not past the last measure).  Null if nothing is selected or no voices are copied.
   */
  private _getVoicePasteRange(): { staff: number, firstMeasure: number, lastMeasure: number } | null {
    if (!this.storePaste.hasVoiceCopy() || this.tracker.selections.length < 1) {
      return null;
    }
    const altSelection = this._getEquivalentSelection(this.tracker.selections[0]);
    if (altSelection === null) {
      return null;
    }
    const staff = altSelection.selector.staff;
    const measures = this.storeScore.staves[staff].measures;
    const firstMeasure = altSelection.selector.measure;
    const ticksToPaste = this.storePaste.getVoiceCopyTickCount();
    let lastMeasure = firstMeasure;
    let covered = measures[firstMeasure].getTicksFromThisOrAnyVoice(0);
    while (covered < ticksToPaste && lastMeasure + 1 < measures.length) {
      lastMeasure += 1;
      covered += measures[lastMeasure].getTicksFromThisOrAnyVoice(0);
    }
    return { staff, firstMeasure, lastMeasure };
  }
  /**
   * The number of voices at the paste destination, for the Paste Voice menu: the most voices in
   * any measure the paste would cover, on the staves it would cover.  A voice number at or above
   * this count is empty everywhere in the destination.
   */
  getDestinationVoiceCount(): number {
    const range = this._getVoicePasteRange();
    if (range === null) {
      const measures = this.tracker.getSelectedMeasures();
      return measures.length > 0 ? measures[0].measure.voices.length : 0;
    }
    const copy = this.storePaste.voiceCopy!;
    let rv = 0;
    for (let k = 0; k < copy.staffCount; ++k) {
      const staff = this.storeScore.staves[range.staff + k];
      if (!staff) {
        break;
      }
      for (let m = range.firstMeasure; m <= range.lastMeasure; ++m) {
        rv = Math.max(rv, staff.measures[m].voices.length);
      }
    }
    return rv;
  }
  /**
   * Copy a voice, or all the voices, of the selected measures.  The copy always covers whole
   * measures, from the start of the first selected measure to the end of the last.
   * @param voice the voice to copy (0-3), or 'all'
   */
  async copyVoices(voice: number | 'all'): Promise<void> {
    const altAr: SmoSelection[] = [];
    this.tracker.selections.forEach((sel) => {
      const noteSelection = this._getEquivalentSelection(sel);
      if (noteSelection !== null) {
        altAr.push(noteSelection);
      }
    });
    this.storePaste.setVoiceSelections(this.storeScore, altAr, voice);
    await this.renderer.updatePromise();
  }
  /**
   * Paste the voices copied with copyVoices, starting at the beginning of the first selected
   * measure.  A voice that doesn't exist in a measure is created there first.
   * @param voice the voice to paste into (0-3) for a single copied voice; 'new' to paste a single
   * copied voice into a new voice after the existing ones; or 'all' to paste every copied voice
   * into the voice with the same number
   */
  async pasteVoices(voice: number | 'all' | 'new'): Promise<void> {
    const range = this._getVoicePasteRange();
    if (range === null) {
      return;
    }
    let destVoice: number | 'all' = voice === 'new' ? this.getDestinationVoiceCount() : voice;
    if (destVoice !== 'all' && (destVoice < 0 || destVoice > 3)) {
      // 'new' with all the voices already in use
      return;
    }
    this.renderer.preserveScroll();
    // The paste always begins at the start of the measure
    const target: SmoSelector = { staff: range.staff, measure: range.firstMeasure, voice: 0, tick: 0, pitches: [] };
    const measureRange = [range.firstMeasure, range.lastMeasure];
    // One undo for the whole paste, including any voices it creates
    this.storeUndo.grouping = true;
    for (let i = measureRange[0]; i <= measureRange[1]; ++i) {
      this._undoColumn('paste voices', i);
      this.renderer.unrenderColumn(this.score.staves[0].measures[i]);
    }
    this.storeUndo.grouping = false;
    if (destVoice === 'all') {
      this.storePaste.pasteAllVoices(target);
    } else {
      this.storePaste.pasteVoice(target, destVoice);
    }
    this.replaceMeasureView(measureRange);
    await this.renderer.updatePromise();
  }
  /**
   * clipboard paste action
   * @returns
   */
  async paste(): Promise<void> {
    // We undo the whole score on a paste, since we don't yet know the
    // extent of the overlap
    this.renderer.preserveScroll();
    const selections: SmoSelection[]  = this.getPasteMeasureList();
    const firstSelection = selections[0];
    const measureEnd = selections[selections.length - 1].selector.measure;
    const measureRange = [firstSelection.selector.measure, measureEnd];
    this.storeUndo.grouping = true;
    // Undo the paste by selecting all the affected measures
    for (let i = measureRange[0]; i <= measureRange[1]; ++i) {
      this._undoColumn('paste', i);
      this.renderer.unrenderColumn(this.score.staves[0].measures[i]);
    }
    this.storeUndo.grouping = false;
    const altSelection = this._getEquivalentSelection(firstSelection);
    const altTarget = altSelection!.selector;
    altTarget.tick = this.tracker.selections[0].selector.tick;
    // paste the clipboard into the destination
    this.storePaste.pasteSelections(altTarget);
    // Refresh those measures.
    this.replaceMeasureView(measureRange);
    await this.renderer.updatePromise();
  }
  /**
   * @returns true if notes have been copied, so there is something to paste
   */
  hasCopiedNotes(): boolean {
    return this.storePaste.hasNotes();
  }
  /**
   * Paste only some kinds of marking (dynamics, lyrics, annotations, chords, articulations, ornaments)
   * from the copied notes onto the notes at the current selection.  The notes themselves are not changed.
   * @param options the kinds to paste, and whether they replace or are added to the destination's markings
   */
  async pasteAttributes(options: PasteAttributeOptions): Promise<void> {
    if (!this.storePaste.hasNotes() || this.tracker.selections.length < 1) {
      return;
    }
    const firstSelection = this.tracker.selections[0];
    const altSelection = this._getEquivalentSelection(firstSelection);
    if (altSelection === null) {
      return;
    }
    const altTarget = JSON.parse(JSON.stringify(altSelection.selector));
    altTarget.tick = firstSelection.selector.tick;
    // Find out which measures the paste will change before changing them.  The copied duration isn't
    // enough, since a copied note can go to a destination note that starts later.
    const extent = this.storePaste.getAttributePasteExtent(altTarget);
    if (extent === null) {
      return;
    }
    this.renderer.preserveScroll();
    // Group the undo of all the affected measures into one step.
    this.storeUndo.grouping = true;
    for (let i = extent.firstMeasure; i <= extent.lastMeasure; ++i) {
      this._undoColumn('paste', i);
      this.renderer.unrenderColumn(this.score.staves[0].measures[i]);
    }
    this.storeUndo.grouping = false;
    this.storePaste.pasteAttributes(altTarget, options);
    this.replaceMeasureView([extent.firstMeasure, extent.lastMeasure]);
    await this.renderer.updatePromise();
  }
  /**
   * Remove the chosen kinds of marking (dynamics, lyrics, annotations, chords, articulations, ornaments,
   * grace notes, arpeggios, microtones) from the selected notes.  The notes themselves are not changed.
   * It is one undo step.  Nothing happens, and no undo step is made, if no kind is chosen or the selected
   * notes have none of them.
   * @param kinds the kinds of marking to remove
   */
  async deleteNoteAttributes(kinds: DeleteAttributeKind[]): Promise<void> {
    if (kinds.length < 1 || SmoOperation.countNoteAttributes(this.tracker.selections, kinds) < 1) {
      return;
    }
    await this.modifyCurrentSelections('delete special', (score, selections) => {
      SmoOperation.deleteNoteAttributes(selections, kinds);
    });
  }
  /**
   * specify a note head other than the default for the duration
   * @param head 
   */
  async setNoteHead(head: string): Promise<void> {
    await this.modifyCurrentSelections('set note head', (score, selections) => {
      SmoOperation.setNoteHead(selections, head);
    });
  }

  /**
   * Add a volta for selected measures
   */
  async addEnding(): Promise<void> {
    // TODO: we should have undo for columns
    this._undoScore('Add Volta');
    const ft = this.tracker.getExtremeSelection(-1);
    const tt = this.tracker.getExtremeSelection(1);
    const params = SmoVolta.defaults;
    params.startBar = ft.selector.measure;
    params.endBar = tt.selector.measure;
    params.number = 1;
    const volta = new SmoVolta(params);
    const altVolta = new SmoVolta(params);
    this._renderChangedMeasures([ft, tt]);
    SmoOperation.addEnding(this.storeScore, altVolta);
    SmoOperation.addEnding(this.score, volta);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * @param ending volta settings
   * @returns 
   */
  async updateEnding(ending: SmoVolta): Promise<void> {
    this._undoScore('Change Volta');
    ending.elements.forEach((el) => {
      $(el).find('g.' + ending.attrs.id).remove();
    });
    ending.elements = [];
    SmoOperation.removeEnding(this.storeScore, ending);
    SmoOperation.removeEnding(this.score, ending);
    const altVolta = new SmoVolta(ending);
    SmoOperation.addEnding(this.storeScore, altVolta);
    SmoOperation.addEnding(this.score, ending);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * 
   * @param ending volta to remove
   * @returns 
   */
  async removeEnding(ending: SmoVolta): Promise<void> {
    this._undoScore('Remove Volta');
    ending.elements.forEach((el) => {
      $(el).find('g.' + ending.attrs.id).remove();
    });
    ending.elements = [];
    SmoOperation.removeEnding(this.storeScore, ending);
    SmoOperation.removeEnding(this.score, ending);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * 
   * @param position begin or end
   * @param barline barline type
   * @returns 
   */
  async setBarline(position: number, barline: number, bracket: number): Promise<void> {
    const obj = new SmoBarline({ position, barline, repeatBracket: bracket });
    const altObj = new SmoBarline({ position, barline, repeatBracket: bracket });
    const selection = this.tracker.selections[0];
    this._undoColumn('set barline', selection.selector.measure);
    SmoOperation.setMeasureBarline(this.score, selection, obj);
    const altSel = this._getEquivalentSelection(selection);
    SmoOperation.setMeasureBarline(this.storeScore, altSel!, altObj);
    this._renderChangedMeasures([selection]);
    return this.renderer.updatePromise();
  }
  /**
   * 
   * @param position start or end
   * @param symbol coda, etc.
   */
  async setRepeatSymbol(position: number, symbol: number): Promise<void> {
    const params = SmoRepeatSymbol.defaults;
    params.position = position;
    params.symbol = symbol;
    const obj = new SmoRepeatSymbol(params);
    const altObj = new SmoRepeatSymbol(params);
    const selection = this.tracker.selections[0];
    this._undoColumn('set repeat symbol', selection.selector.measure);
    SmoOperation.setRepeatSymbol(this.score, selection, obj);
    const altSel = this._getEquivalentSelection(selection);
    SmoOperation.setRepeatSymbol(this.storeScore, altSel!, altObj);
    this._renderChangedMeasures([selection]);
    return this.renderer.updatePromise();
  }
  /**
   *  toggle rehearsal mark on first selected measure
   * @returns
   */
  async toggleRehearsalMark(): Promise<void> {
    const selection = this.tracker.getExtremeSelection(-1);
    const altSelection = this._getEquivalentSelection(selection);
    const cmd = selection.measure.getRehearsalMark() ? 'removeRehearsalMark' : 'addRehearsalMark';
    SmoOperation[cmd](this.score, selection, new SmoRehearsalMark(SmoRehearsalMark.defaults));
    SmoOperation[cmd](this.storeScore, altSelection!, new SmoRehearsalMark(SmoRehearsalMark.defaults));
    this._renderChangedMeasures([selection]);
    return this.renderer.updatePromise();
  }
  /**
   * Finds the measure whose rehearsal mark has the given id, as a selection on the live score.
   * Rehearsal marks are column-wide, so the first staff holding it identifies the measure.
   * See specs/025-rehearsal-mark-dialog.
   */
  _findRehearsalMarkSelection(id: string): SmoSelection | null {
    for (let i = 0; i < this.score.staves.length; ++i) {
      const staff = this.score.staves[i];
      for (let j = 0; j < staff.measures.length; ++j) {
        const measure = staff.measures[j];
        if (measure.getRehearsalMark()?.attrs.id === id) {
          return SmoSelection.measureSelection(this.score, staff.staffId, measure.measureNumber.measureIndex);
        }
      }
    }
    return null;
  }
  /**
   * Replaces an existing rehearsal mark's settings on its measure, on every staff and in the
   * undo-copy store. Does nothing if the mark is no longer present (e.g. removed while its dialog
   * was open). See specs/025-rehearsal-mark-dialog.
   * @param mark the edited rehearsal mark
   */
  async updateRehearsalMark(mark: SmoRehearsalMark): Promise<void> {
    const selection = this._findRehearsalMarkSelection(mark.attrs.id);
    if (!selection) {
      return;
    }
    const altSelection = this._getEquivalentSelection(selection);
    this._undoColumn('Change Rehearsal Mark', selection.selector.measure);
    SmoOperation.removeRehearsalMark(this.score, selection);
    SmoOperation.addRehearsalMark(this.score, selection, mark);
    SmoOperation.removeRehearsalMark(this.storeScore, altSelection!);
    SmoOperation.addRehearsalMark(this.storeScore, altSelection!, mark);
    this._renderChangedMeasures([selection]);
    return this.renderer.updatePromise();
  }
  /**
   * Removes an existing rehearsal mark from its measure on every staff and in the undo-copy store.
   * Does nothing if the mark is no longer present. See specs/025-rehearsal-mark-dialog.
   * @param mark the rehearsal mark to remove
   */
  async removeRehearsalMark(mark: SmoRehearsalMark): Promise<void> {
    const selection = this._findRehearsalMarkSelection(mark.attrs.id);
    if (!selection) {
      return;
    }
    const altSelection = this._getEquivalentSelection(selection);
    this._undoColumn('Remove Rehearsal Mark', selection.selector.measure);
    SmoOperation.removeRehearsalMark(this.score, selection);
    SmoOperation.removeRehearsalMark(this.storeScore, altSelection!);
    this._renderChangedMeasures([selection]);
    return this.renderer.updatePromise();
  }
  _removeStaffModifier(modifier: StaffModifierBase) {
    this.score.staves[modifier.associatedStaff].removeStaffModifier(modifier);
    const altModifier = StaffModifierBase.deserialize(modifier.serialize());
    altModifier.attrs.id = modifier.attrs.id;
    altModifier.startSelector = this._getEquivalentSelector(altModifier.startSelector);
    altModifier.endSelector = this._getEquivalentSelector(altModifier.endSelector);
    this.storeScore.staves[this._getEquivalentStaff(modifier.associatedStaff)].removeStaffModifier(altModifier);
  }
  /**
   * Remove selected modifier
   * @param modifier slur, hairpin, etc.
   * @returns 
   */
  async removeStaffModifier(modifier: StaffModifierBase): Promise<void> {
    this.undoStaffModifier('Set measure proportion', modifier,
      UndoBuffer.bufferSubtypes.REMOVE);
    this._removeStaffModifier(modifier);
    this._renderRectangle(modifier.startSelector, modifier.endSelector);
    return this.renderer.updatePromise();
  }
  /**
   * Change a staff modifier
   * @param original original version
   * @param modifier modified version
   * @returns 
   */
  async addOrUpdateStaffModifier(original: StaffModifierBase, modifier: StaffModifierBase): Promise<void> {
    if (!modifier) {
      if (original) {
        // Handle legacy API changed
        modifier = StaffModifierBase.deserialize(original);
      } else {
        console.warn('update modifier: bad modifier');
        return;
      }
    }
    const existing = this.score.staves[modifier.startSelector.staff]
      .getModifier(modifier);
    const subtype = existing === null ? UndoBuffer.bufferSubtypes.ADD :
      UndoBuffer.bufferSubtypes.UPDATE;
    this.undoStaffModifier('Set measure proportion', original,
      subtype);
    this._removeStaffModifier(modifier);
    const copy = StaffModifierBase.deserialize(modifier.serialize());
    copy.startSelector = this._getEquivalentSelector(copy.startSelector);
    copy.endSelector = this._getEquivalentSelector(copy.endSelector);
    const sel = SmoSelection.noteFromSelector(this.score, modifier.startSelector);
    if (sel !== null) {
      const altSel = this._getEquivalentSelection(sel);
      SmoOperation.addStaffModifier(sel, modifier);
      SmoOperation.addStaffModifier(altSel!, copy);
      const modId = 'mod-' + sel.selector.staff + '-' + sel.selector.measure;
      const context = this.renderer.renderer.getRenderer(sel.measure.svg.logicalBox);
      if (context) {
        SvgHelpers.removeElementsByClass(context.svg, modId);
      }
    }
    this._renderRectangle(modifier.startSelector, modifier.endSelector);
    return this.renderer.updatePromise();
  }
  lineOperation(op: createStaffModifierType<StaffModifierBase>) {
    // if (this.tracker.selections.length < 2) {
    //   return;
    // }
    const measureSelections = this.undoTrackerMeasureSelections('create staff modifier');
    const ft = this.tracker.getExtremeSelection(-1);
    const tt = this.tracker.getExtremeSelection(1);
    const ftAlt = this._getEquivalentSelection(ft);
    const ttAlt = this._getEquivalentSelection(tt);
    const modifier = op(ft, tt);
    const altModifier = op(ftAlt!, ttAlt!);
    altModifier.attrs.id = modifier.attrs.id;
    ft.staff.addStaffModifier(modifier);
    ftAlt?.staff.addStaffModifier(altModifier);
    this.undoStaffModifier('add ' + op, modifier, UndoBuffer.bufferSubtypes.ADD);
    this._renderChangedMeasures(measureSelections);
  }
  /**
   * Add a vibrato line over the selected notes
   */
  async addVibrato(): Promise<void> {
    this.lineOperation(SmoOperation.createVibrato);
    return this.renderer.updatePromise();
  }
  /**
   * Add crescendo to selection
   */
  async crescendo(): Promise<void> {
    this.lineOperation(SmoOperation.createCrescendo);
    return this.renderer.updatePromise();
  }
  /**
   * Add crescendo to selection
   */
  async crescendoBracket(): Promise<void> {
    this.lineOperation(SmoOperation.createCrescendoBracket);
    return this.renderer.updatePromise();
  }
  /**
   * Add crescendo to selection
   */
  async dimenuendo(): Promise<void> {
    this.lineOperation(SmoOperation.createDimenuendoBracket);
    return this.renderer.updatePromise();
  }
  /**
   * Add crescendo to selection
   */
  async accelerando(): Promise<void> {
    this.lineOperation(SmoOperation.createAccelerandoBracket);
    return this.renderer.updatePromise();
  }
  /**
   * Add crescendo to selection
   */
  async ritard(): Promise<void> {
    this.lineOperation(SmoOperation.createRitardBracket);
    return this.renderer.updatePromise();
  }
  /**
   * diminuendo hairpin
   * @returns 
   */
  async decrescendo(): Promise<void> {
    this.lineOperation(SmoOperation.createDecrescendo);
    return this.renderer.updatePromise();
  }
  async removeTextBracket(bracket: SmoStaffTextBracket): Promise<void> {
    return this.removeStaffModifier(bracket);
  }
  async addOrReplaceStaffModifier(callback: updateStaffModifierFunc, modifier: StaffModifierBase): Promise<void> {
    const from1 = SmoSelection.noteFromSelector(this.score, modifier.startSelector);
    const to1 = SmoSelection.noteFromSelector(this.score, modifier.endSelector);
    if (from1 === null || to1 === null) {
      return;
    }
    const altFrom = this._getEquivalentSelection(from1);
    const altTo = this._getEquivalentSelection(to1);
    if (altFrom === null || altTo === null) {
      return;
    }
    callback(this.score, from1, to1);
    callback(this.storeScore, altFrom, altTo);
    const redraw = SmoSelection.getMeasuresBetween(this.score, from1.selector, to1.selector);
    this.undoStaffModifier('add repl text bracket', modifier, UndoBuffer.bufferSubtypes.ADD);
    this._renderChangedMeasures(redraw);
    return this.renderer.updatePromise();
  }
  async addOrReplaceTextBracket(modifier: SmoStaffTextBracket) {
    const from1 = SmoSelection.noteFromSelector(this.score, modifier.startSelector);
    const to1 = SmoSelection.noteFromSelector(this.score, modifier.endSelector);
    if (from1 === null || to1 === null) {
      return;
    }
    const altFrom = this._getEquivalentSelection(from1);
    const altTo = this._getEquivalentSelection(to1);
    if (altFrom === null || altTo === null) {
      return;
    }
    SmoOperation.addOrReplaceBracket(modifier, from1, to1);
    SmoOperation.addOrReplaceBracket(modifier, altFrom, altTo);
    const redraw = SmoSelection.getMeasuresBetween(this.score, from1.selector, to1.selector);
    this.undoStaffModifier('add repl text bracket', modifier, UndoBuffer.bufferSubtypes.ADD);
    this._renderChangedMeasures(redraw);
    return this.renderer.updatePromise();
  }
  /**
   * Slur selected notes
   * @returns
   */
  async addSlur(): Promise<void> {
    // In grace note mode: from the first selected grace note to the last, or to the note if only one is selected
    const edit = this._graceEdit();
    if (edit && edit.indices.length) {
      const last = edit.indices[edit.indices.length - 1];
      await this._addGraceSlur(edit, edit.indices[0], edit.indices.length > 1 ? last : -1);
      return;
    }
    const measureSelections = SmoSelection.getMeasureList(this.tracker.selections);
    const ft = this.tracker.getExtremeSelection(-1);
    const tt = this.tracker.getExtremeSelection(1);
    const ftAlt = this._getEquivalentSelection(ft);
    const ttAlt = this._getEquivalentSelection(tt);
    const modifier = SmoOperation.createSlur(this.score, ft, tt);
    ft.staff.addStaffModifier(modifier);
    // make sure score and backup have same ID for undo.
    const altModifier = SmoOperation.createSlur(this.storeScore, ftAlt!, ttAlt!);
    altModifier.attrs.id = modifier.attrs.id;
    ftAlt?.staff.addStaffModifier(altModifier);
    this.undoStaffModifier('add slur', modifier, UndoBuffer.bufferSubtypes.ADD);
    this._renderChangedMeasures(measureSelections);
    return this.renderer.updatePromise();
  }
  /**
   * Add a tab tie (hammer-on, pull-off, slide or tap) between each pair of adjacent selected notes.
   * One undo step removes them all.
   * @param kind the kind of tab tie
   */
  async addTabTies(kind: SmoTabTieKind): Promise<void> {
    const selections = this.tracker.selections.filter((sel) => sel.note !== null);
    const altSelections = this._getEquivalentSelections(selections);
    const measureSelections = SmoSelection.getMeasureList(selections);
    const result = SmoOperation.addTabTies(this.score, selections, kind);
    const altResult = SmoOperation.addTabTies(this.storeScore, altSelections, kind);
    if (result.added.length === 0) {
      return;
    }
    // the score and its backup share ids, so undo finds the same ties in both
    result.added.forEach((tie, ix) => {
      if (altResult.added[ix]) {
        altResult.added[ix].attrs.id = tie.attrs.id;
      }
    });
    this.storeUndo.grouping = true;
    result.replaced.forEach((tie) => {
      this.undoStaffModifier('replace tab tie', tie, UndoBuffer.bufferSubtypes.REMOVE);
    });
    result.added.forEach((tie) => {
      this.undoStaffModifier('add tab tie', tie, UndoBuffer.bufferSubtypes.ADD);
    });
    this.storeUndo.grouping = false;
    // the next note of a pair can be in the next measure
    result.added.forEach((tie) => {
      const end = SmoSelection.measureSelection(this.score, tie.endSelector.staff, tie.endSelector.measure);
      if (end && !measureSelections.find((mm) => SmoSelector.sameMeasure(mm.selector, end.selector))) {
        measureSelections.push(end);
      }
    });
    this._renderChangedMeasures(measureSelections);
    return this.renderer.updatePromise();
  }
  /**
   * tie selected notes
   * @returns 
   */
  async tie(): Promise<void> {
    this.lineOperation(SmoOperation.createTie);
    return this.renderer.updatePromise();
  }
  async updateZoom(zoomFactor: number): Promise<void> {
    const original = this.score.layoutManager!.getGlobalLayout();
    original.zoomScale = zoomFactor;
    this.score.layoutManager!.globalLayout.zoomScale = zoomFactor;
    this.renderer.pageMap.updateZoom(zoomFactor);
    this.renderer.pageMap.updateContainerOffset(this.scroller.scrollState);
  }
  /**
   * Keep text groups in the same visual position when a layout changes: rescale by the
   * svg scale ratio, and by the page width/height ratios.  Groups are de-duplicated by
   * identity, since a part's staves (and the view and store copies, after a part update)
   * can share the same text group objects, and scaling one twice would double-apply it.
   * @param textGroups groups to adjust
   * @param previousLayout layout before the change
   * @param layout layout after the change
   */
  static repositionTextGroups(textGroups: SmoTextGroup[], previousLayout: SmoGlobalLayout, layout: SmoGlobalLayout) {
    const scaleChanged = previousLayout.svgScale !== layout.svgScale;
    const widthChanged = previousLayout.pageWidth !== layout.pageWidth;
    const heightChanged = previousLayout.pageHeight !== layout.pageHeight;
    const scaleRatio = previousLayout.svgScale / layout.svgScale;
    const widthRatio = widthChanged ? layout.pageWidth / previousLayout.pageWidth : 1;
    const heightRatio = heightChanged ? layout.pageHeight / previousLayout.pageHeight : 1;
    const unique = new Set<SmoTextGroup>();
    textGroups.forEach((tg) => unique.add(toRaw(tg)));
    unique.forEach((tg) => {
      if (scaleChanged) {
        tg.scaleText(scaleRatio);
      }
      if (widthChanged || heightChanged) {
        tg.rescalePosition(widthRatio, heightRatio);
      }
    });
  }
  /**
   * set global page for score, zoom etc.
   * @param layout global SVG settings
   * @param previousLayout the layout as it was immediately before this change.  Callers must
   * pass a snapshot taken before `layout` was mutated -- `this.score.layoutManager`'s current
   * value cannot be used for this, because dialogs (e.g. globalLayout.ts) bind directly to that
   * live object, so by the time this method runs it may already equal `layout`.
   * @returns
   */
  async setGlobalLayout(layout: SmoGlobalLayout, previousLayout: SmoGlobalLayout): Promise<void> {
    if (SmoLayoutManager.areLayoutsEqual(previousLayout, layout)) {
      return;
    }
    // Every attribute (note spacing, zoom, measures per system...) goes to both scores; text is
    // moved only when the scale or the page size changes.
    const scaleChanged = previousLayout.svgScale !== layout.svgScale;
    const widthChanged = previousLayout.pageWidth !== layout.pageWidth;
    const heightChanged = previousLayout.pageHeight !== layout.pageHeight;
    const moveText = scaleChanged || widthChanged || heightChanged;
    this._undoScore('Set Global Layout');
    const repositionGroups = (textGroups: SmoTextGroup[]) => {
      if (moveText) {
        SuiScoreViewOperations.repositionTextGroups(textGroups, previousLayout, layout);
      }
    };
    if (this.isPartExposed()) {
      // A part has its own layoutManager/textGroups (see SuiScoreView._mapPartFormatting,
      // which aliases this.score.layoutManager/textGroups to staves[0].partInfo's copies), so
      // only the exposed part's text is repositioned here -- the score's own text groups and
      // other parts' text groups are untouched.
      this.score.staves.forEach((staff, staffIx) => {
        staff.partInfo.layoutManager.updateGlobalLayout(layout);
        repositionGroups(staff.partInfo.textGroups);
        const altStaff = this.storeScore.staves[this.staffMap[staffIx]];
        altStaff.partInfo.layoutManager.updateGlobalLayout(layout);
        repositionGroups(altStaff.partInfo.textGroups);
      });
    } else {
      this.score.layoutManager!.updateGlobalLayout(layout);
      repositionGroups(this.score.textGroups);
      this.storeScore.layoutManager!.updateGlobalLayout(layout);
      repositionGroups(this.storeScore.textGroups);
    }
    this.renderer.rerenderAll();
    return this.renderer.preserveScroll();
  }
  /**
   * Set the layout of a single page
   * @param layout page layout
   * @param pageIndex which page to change
   * @returns 
   */
  async setPageLayout(layout: SmoPageLayout, pageIndex: number) {
    this.score.layoutManager!.updatePage(layout, pageIndex);
    this.storeScore.layoutManager!.updatePage(layout, pageIndex);
    // If we are in part mode, save the page layout in the part so it is there next time
    // the part is exposed.
    if (this.isPartExposed()) {
      this.score.staves.forEach((staff, staffIx) => {
        staff.partInfo.layoutManager.updatePage(layout, pageIndex);
        const altStaff = this.storeScore.staves[this.staffMap[staffIx]];
        altStaff.partInfo.layoutManager.updatePage(layout, pageIndex);
      });
    }
    await this.refreshViewport();
  }
  async setPageLayouts(layout: SmoPageLayout, startIndex: number, endIndex: number) {
    this._undoScore('Set Page Layout');
    let i = 0;
    for (i = startIndex; i <= endIndex; ++i) {
      this.setPageLayout(layout, i);
    }
    this.renderer.rerenderAll();
    return this.renderer.updatePromise();
  }
  /**
   * Update the music font
   * @param family 
   * @returns 
   */
  async setEngravingFontFamily(family: engravingFontType): Promise<void> {
    this.score.engravingFont = family;
    this.storeScore.engravingFont = family;
    this.renderer.notifyFontChange();   
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * Upate global font used for chord changes
   * @param fontInfo
   * @returns 
   */
  async setChordFont(fontInfo: FontInfo): Promise<void> {
    this._undoScore('Set Chord Font');
    this.score.setChordFont(fontInfo);
    this.storeScore.setChordFont(fontInfo);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * Update font used for lyrics
   * @param fontInfo 
   * @returns 
   */
  async setLyricFont(fontInfo: FontInfo): Promise<void> {
    this._undoScore('Set Lyric Font');
    this.score.setLyricFont(fontInfo);
    this.storeScore.setLyricFont(fontInfo);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * @param value if false, lyric widths don't affect measure width
   * @returns 
   */
  async setLyricAdjustWidth(value: boolean): Promise<void> {
    this._undoScore('Set Lyric Adj Width');
    this.score.setLyricAdjustWidth(value);
    this.storeScore.setLyricAdjustWidth(value);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * delete selected measures
   * @returns 
   */
  async deleteMeasure(): Promise<void> {
    this._undoScore('Delete Measure');
    if (this.storeScore.staves[0].measures.length < 2) {
      return;
    }
    const selections = SmoSelection.getMeasureList(this.tracker.selections);
    // THe measures get renumbered, so keep the index at 0
    const index = selections[0].selector.measure;
    for (var i = 0; i < selections.length; ++i) {
      // Unrender the deleted measure
      this.score.staves.forEach((staff) => {
        this.tracker.clearMeasureMap(staff.measures[index]);
        this.renderer.unrenderMeasure(staff.measures[index]);
        this.renderer.unrenderMeasure(staff.measures[staff.measures.length - 1]);
        // A little hacky - delete the modifiers if they start or end on
        // the measure
        staff.renderableModifiers.forEach((modifier) => {
          if (modifier.startSelector.measure === index || modifier.endSelector.measure === index) {
            if (modifier.logicalBox) {
              const context = this.renderer.renderer.getRenderer(modifier.logicalBox);
              if (context) {
                $(context.svg).find('g.' + modifier.attrs.id).remove();
              }
            }
          }
        });
      });
      // Remove the SVG artifacts mapped to this measure.
      this.score.deleteMeasure(index);
      this.storeScore.deleteMeasure(index);
      // Note: index doesn't increment since there are now 1 fewer measures
    };
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * add number of measures, with default notes selections
   * @param append 
   * @param numberToAdd 
   * @returns 
   */
  async addMeasures(append: boolean, numberToAdd: number): Promise<void> {
    let pos = 0;
    let ix = 0;
    this._undoScore('Add Measure');
    for (ix = 0; ix < numberToAdd; ++ix) {
      const measure = this.tracker.getFirstMeasureOfSelection();
      if (measure) {
        const nmeasure = SmoMeasure.getDefaultMeasureWithNotes(measure);
        pos = measure.measureNumber.measureIndex;
        if (append) {
          pos += 1;
        }
        nmeasure.measureNumber.measureIndex = pos;
        nmeasure.setActiveVoice(0);
        this.score.addMeasure(pos);
        this.storeScore.addMeasure(pos);        
      }
    }
    const startMeasure = Math.max(pos - (ix - 1), 0);
    const startSelector = SmoSelector.default;
    const endSelector = SmoSelector.default;
    startSelector.measure = startMeasure;
    endSelector.measure = pos;
    this._renderRectangle(startSelector, endSelector);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * add a single measure before or after selection
   * @param append 
   * @returns 
   */
  async addMeasure(append: boolean): Promise<void> {
    this._undoScore('Add Measure');
    let pos = 0;
    const measure = this.tracker.getFirstMeasureOfSelection();
    if (!measure) {
      return;
    }
    const nmeasure = SmoMeasure.getDefaultMeasureWithNotes(measure);
    pos = measure.measureNumber.measureIndex;
    if (append) {
      pos += 1;
    }
    nmeasure.measureNumber.measureIndex = pos;
    nmeasure.setActiveVoice(0);
    this.score.addMeasure(pos);
    this.storeScore.addMeasure(pos);
    this.renderer.clearLine(measure);
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * remove an entire line of music
   * @returns
   */
  async removeStaff(): Promise<void> {
    this._undoScore('Remove Instrument');
    if (this.storeScore.staves.length < 2 || this.score.staves.length < 2) {
      return;
    }
    // if we are looking at a subset of the score,
    // revert to the full score view before removing the staff.
    const toRemove: number[] = [];
    const selectedStaves: Record<number, boolean>  = {};
    this.tracker.selections.forEach((sel) => {
      const scoreSel = this._getEquivalentSelection(sel);
      if (!selectedStaves[scoreSel!.selector.staff]) {
        selectedStaves[scoreSel!.selector.staff] = true;
        toRemove.push(scoreSel!.selector.staff);
      }
    });
    // Sort in descending order so we don't mess up the staff indices as we remove
    toRemove.sort((a, b) => b - a);
    toRemove.forEach((staffIndex) => {
      SmoOperation.removeStaff(this.storeScore, staffIndex);
    });
    this.viewAll();
    this.renderer.setRefresh();
    return this.renderer.updatePromise();
  }
  /**
   * Add a new staff to an existing score, with default instrument for the staff part.
   * We base the staff parameters on a stave that currently exists in the score.
   * @param instrument 
   * @returns 
   */
  async addStaff(instrument: SmoSystemStaffParams): Promise<void> {
    this._undoScore('Add Instrument');
    // if we are looking at a subset of the score, we won't see the new staff.  So
    // revert to the full view
    const entry = instrument.measureInstrumentMap[0];
    entry.startSelector.measure = 0;
    entry.endSelector.measure = this.storeScore.staves[0].measures.length - 1;
    const staff = SmoOperation.addStaff(this.storeScore, instrument);
    staff.updateInstrumentOffsets();
    this.storeScore.setNoteInstrumentProperties();

    if (instrument.staffId > 0) {
      const selection = SmoSelection.measureSelection(this.storeScore, instrument.staffId - 1, 0);
      const sel = SmoSelector.default;
      sel.staff = instrument.staffId - 1;
      if (selection) {
        let grp = this.storeScore.getSystemGroupForStaff(selection);
        if (grp) {
          grp.endSelector.staff = instrument.staffId;
        } else {
          let grp = new SmoSystemGroup(SmoSystemGroup.defaults);
          grp.startSelector.staff = instrument.staffId - 1;
          grp.endSelector.staff = instrument.staffId;
          this.storeScore.systemGroups.push(grp);
        }
      }
    }
    this.viewAll();
    return this.renderer.updatePromise();
  }
  /**
   * Create a part, with one or two staves, at the requested place in the score.  It is one undo step.
   * See {@link SmoOperation.addPart}.
   * @param params where the part goes, its instrument, name and abbreviation
   */
  async createPart(params: AddPartParams): Promise<void> {
    this._undoScore('Create part');
    // The new staves go in the full score, which may not be what is displayed.
    SmoOperation.addPart(this.storeScore, params);
    this.viewAll();
    return this.renderer.updatePromise();
  }
  /**
   * Update part info assumes that the part is currently exposed - that
   * staff 0 is the first staff in the part prior to editing.
   * @param info
   */
  async updatePartInfo(info: SmoPartInfo): Promise<void> {
    let i: number = 0;
    this._undoScore('Update part info');
    const storeStaff = this.staffMap[0] - info.stavesBefore;
    const partLength = info.stavesBefore + info.stavesAfter + 1;
    const resetView = !SmoLayoutManager.areLayoutsEqual(info.layoutManager.getGlobalLayout(), this.score.layoutManager!.getGlobalLayout());
    const restChange = this.score.staves[0].partInfo.expandMultimeasureRests != info.expandMultimeasureRests;
    const stavesChange = this.score.staves[0].partInfo.stavesAfter !== info.stavesAfter;
    // The displayed part's layout has not been replaced yet, so it is the 'before' value.
    // Reposition the part's text groups the same way setGlobalLayout does for the score.
    const previousLayout = this.score.layoutManager!.getGlobalLayout();
    const newLayout = info.layoutManager.getGlobalLayout();
    if (previousLayout.svgScale !== newLayout.svgScale || previousLayout.pageWidth !== newLayout.pageWidth ||
      previousLayout.pageHeight !== newLayout.pageHeight) {
      const partText: SmoTextGroup[] = [];
      for (i = 0; i < partLength; ++i) {
        partText.push(...(this.storeScore.staves[storeStaff + i]?.partInfo.textGroups ?? []));
        partText.push(...(this.score.staves[i]?.partInfo.textGroups ?? []));
      }
      SuiScoreViewOperations.repositionTextGroups(partText, previousLayout, newLayout);
    }
    this.PartName.value = info.partName;
    for (i = 0; i < partLength; ++i) {
      const nStaffIndex = storeStaff + i;
      const nInfo = new SmoPartInfo(info);
      nInfo.stavesBefore = i;
      nInfo.stavesAfter = partLength - i - 1;
      this.storeScore.staves[nStaffIndex].partInfo = nInfo;
      // Make sure that the next stave in the score has the correct 'staves before' setting
      if (this.storeScore.staves.length > nStaffIndex + 1) {
        if (nInfo.stavesAfter === 0) {
          const nextStaff = this.storeScore.staves[nStaffIndex + 1];
          nextStaff.partInfo.stavesBefore = 0;
          const nextStaffDisplayIndex = this.staffMap.findIndex((x) => x === nStaffIndex + 1);
          if (nextStaffDisplayIndex >= 0) {
            this.score.staves[nextStaffDisplayIndex].partInfo = 
              new SmoPartInfo(nextStaff.partInfo); 
          }
        }
      }
      // If the staff index is currently displayed, 
      const displayedIndex = this.staffMap.findIndex((x) => x === nStaffIndex);
      if (displayedIndex >= 0) {
        this.score.staves[displayedIndex].partInfo = new SmoPartInfo(nInfo);
        this.score.layoutManager = nInfo.layoutManager;
      }
    }
    if (resetView || restChange || stavesChange) {
      SmoOperation.computeMultipartRest(this.score);
      // this.resetPartView();
      this.renderer.rerenderAll()
    }
    return this.renderer.updatePromise();
  }
  /**
   * A simpler API for applications to add a new staff to the score.
   * @param params - the instrument, which determines clef, etc.
   * @returns 
   */
  async addStaffSimple(params: Partial<SmoInstrumentParams>): Promise<void> {
    const instrumentParams = SmoInstrument.defaults;
    instrumentParams.startSelector.staff = instrumentParams.endSelector.staff = this.score.staves.length;
    instrumentParams.clef = params.clef ?? instrumentParams.clef;

    const staffParams = SmoSystemStaff.defaults;
    staffParams.staffId = this.storeScore.staves.length; // add a staff
    staffParams.measureInstrumentMap[0] = new SmoInstrument(instrumentParams);
    this.addStaff(staffParams);
    return this.renderer.updatePromise();
  }
  /**
   * The autosaved snapshots, newest first, for the Recovery dialog.
   * @returns each snapshot, with `available` false if its stored text is missing or damaged
   */
  listSnapshots(): (AutosaveEntry & { available: boolean })[] {
    if (!this.autosaveStore) {
      return [];
    }
    const store = this.autosaveStore;
    return store.list().reverse().map((entry) => {
      return { ...entry, available: store.read(entry.id) !== null };
    });
  }
  /**
   * Replace the open score with an autosaved snapshot.  The snapshot is kept, and the recovered
   * score counts as having unsaved changes.  The caller asks about unsaved changes in the open
   * score first.
   * @param id the snapshot's id, from listSnapshots
   * @throws Error with a message for the user; the open score is left as it was
   */
  async recoverSnapshot(id: number): Promise<void> {
    const text = this.autosaveStore ? this.autosaveStore.read(id) : null;
    if (text === null) {
      throw new Error('That autosave is no longer available.');
    }
    const score = await SmoScoreArchive.load(SmoScoreArchive.fromBase64(text));
    await this.changeScore(score);
    // changeScore treats a new score as saved, but this one has not been saved to a file
    this.markScoreChanged();
  }
  /**
   * Save the score to local storage.
   */
  quickSave() {
    const scoreStr = JSON.stringify(this.storeScore.serialize());
    localStorage.setItem(smoSerialize.localScore, scoreStr);
    this.markScoreSaved();
  }
  /**
   * Called when the user has saved the score to a file.  Only a save in the full Smoosic
   * format counts: other formats (MusicXML, MIDI...) lose information, so the score still
   * has unsaved changes.  The save dialog doesn't know which formats are lossy; we do.
   * @param extension the extension of the file that was saved, e.g. '.json'
   * @returns true if the score is now considered saved
   */
  recordSave(extension: string): boolean {
    if (!isFullSaveFormat(extension)) {
      return false;
    }
    this.markScoreSaved();
    return true;
  }
  updateRepeatCount(count: number) {
    const measureSelections = this.undoTrackerMeasureSelections('repeat bar');
    const symbol = count > 0 ? true : false;    
    measureSelections.forEach((ms) => {
      const store = this._getEquivalentSelection(ms);
      ms.measure.repeatCount = count;
      ms.measure.repeatSymbol = symbol;
      if (store) {
        store.measure.repeatCount = count;
        store.measure.repeatSymbol = symbol;
      }
    });
    this._renderChangedMeasures(measureSelections);
    return this.updatePromise();
  }
  /**
   * Update the measure formatting parameters for the current selection
   * @param format generic measure formatting parameters
   * @returns 
   */
  setMeasureFormat(format: SmoMeasureFormat): Promise<any> {
    const label = 'set measure format';
    const fromSelector = this.tracker.getExtremeSelection(-1).selector;
    const toSelector = this.tracker.getExtremeSelection(1).selector;
    const measureSelections = this.tracker.getSelectedMeasures();
    // If the formatting is on a part, preserve it in the part's info
    const isPart = this.isPartExposed();
    measureSelections.forEach((m) => {
      this._undoColumn(label, m.selector.measure);
      SmoOperation.setMeasureFormat(this.score, m, format);
      if (isPart) {
        m.staff.partInfo.measureFormatting[m.measure.measureNumber.measureIndex] = new SmoMeasureFormat(format);
        const alt = this._getEquivalentSelection(m);
        SmoOperation.setMeasureFormat(this.storeScore, alt!, format);
      } else {
        // If we are seeing some set of staves that is not a part, make sure the whole column in the 
        // score is updated.
        const firstRow = SmoSelection.selectionFromSelector(
          this.storeScore, {
            staff: 0, measure: m.selector.measure, voice: m.selector.voice, tick: m.selector.tick, pitches: [] }
        )
        SmoOperation.setMeasureFormat(this.storeScore, firstRow!, format);
      }
      const alt = this._getEquivalentSelection(m);
      SmoOperation.setMeasureFormat(this.storeScore, alt!, format);
      if (isPart) {
        alt!.staff.partInfo.measureFormatting[m.measure.measureNumber.measureIndex] = new SmoMeasureFormat(format);
      }
    });
    this._renderRectangle(fromSelector, toSelector);
    return this.renderer.updatePromise();
  }
  /**
   * Remove system breaks from the measure formatting for selected measures
   * @returns 
   */
  removeSystemBreaks(): Promise<any> {
    const label = 'set measure format';
    const fromSelector = this.tracker.getExtremeSelection(-1).selector;
    const toSelector = this.tracker.getExtremeSelection(1).selector;
    const measureSelections = this.tracker.getSelectedMeasures();
    // If the formatting is on a part, preserve it in the part's info
    const isPart = this.isPartExposed();
    measureSelections.forEach((m) => {
      this._undoColumn(label, m.selector.measure);
      const format = new SmoMeasureFormat(m.measure.format);
      format.systemBreak = false;
      SmoOperation.setMeasureFormat(this.score, m, format);
      if (isPart) {
        m.staff.partInfo.measureFormatting[m.measure.measureNumber.measureIndex] = new SmoMeasureFormat(format);
      }
      const alt = this._getEquivalentSelection(m);
      SmoOperation.setMeasureFormat(this.storeScore, alt!, format);
      if (isPart) {
        alt!.staff.partInfo.measureFormatting[m.measure.measureNumber.measureIndex] = new SmoMeasureFormat(format);
      }
    });
    this._renderRectangle(fromSelector, toSelector);
    return this.renderer.updatePromise();
  }
  renumberMeasures(measureIndex: number, displayIndex: number) {
    this.score.updateRenumberingMap(measureIndex, displayIndex);
    this.storeScore.updateRenumberingMap(measureIndex, displayIndex);
    const mmsel = SmoSelection.measureSelection(this.score, 0, measureIndex);
    if (mmsel) {
      this._renderChangedMeasures([mmsel]);
    }
    return this.renderer.updatePromise();
  }
  /**
   * Play the music from the starting selection
   * @returns 
   */
  async playFromSelection() {
    var mm = this.tracker.getExtremeSelection(-1);
    if (SuiAudioPlayer.playingInstance && SuiAudioPlayer.playingInstance.paused) {
      SuiAudioPlayer.playingInstance.play();
      return;
    }
    if (SuiAudioPlayer.playing) {
      return;
    }
    new SuiAudioPlayer({ audioAnimation: this.audioAnimation, score: this.score, startIndex: mm.selector.measure, view: this }).play();
  }
  stopPlayer() {
    SuiAudioPlayer.stopPlayer();
  }
  pausePlayer() {
    SuiAudioPlayer.pausePlayer();
  }

  /**
   * Proxy calls to move the tracker parameters according to the
   * rules of the 'Home' key (depending on shift/ctrl/alt)
   * @param ev 
   * @returns 
   */
  async moveHome(ev: KeyEvent): Promise<any> {
    this.tracker.moveHome(ev);
    await this.renderer.updatePromise();
  }
  /**
   * Proxy calls to move the tracker parameters according to the
   * rules of the 'End' key (depending on shift/ctrl/alt)
   * @param ev 
   * @returns 
   */
   async moveEnd(ev: KeyEvent): Promise<any> {
    this.tracker.moveEnd(ev);
    await this.renderer.updatePromise();
  }
  /**
   * Grow the current selection by one to the left, if possible
   * @param ev 
   * @returns 
   */
   async growSelectionLeft(): Promise<any> {
    this.tracker.growSelectionLeft();
    await this.renderer.updatePromise();
  }
  /**
   * Grow the current selection by one to the right, if possible
   * @param ev 
   * @returns 
   */
   async growSelectionRight(): Promise<any> {
    this.tracker.growSelectionRight();
    await this.renderer.updatePromise();
  }
  /**
   * Select the next tabbable modifier near one of the selected notes
   * @param keyEv 
   * @returns 
   */
  async advanceModifierSelection(keyEv: KeyEvent): Promise<any> {
    this.tracker.advanceModifierSelection(keyEv);
    await this.renderer.updatePromise();
  }
  /**
   * Select the next entire measure, if possible
   * @returns 
   */
  async growSelectionRightMeasure(): Promise<any> {
    this.tracker.growSelectionRightMeasure();
    await this.renderer.updatePromise();
  }
  /**
   * Advance cursor forwards, if possible
   * @param ev 
   * @returns 
   */
  async moveSelectionRight(): Promise<any> {
    this.tracker.moveSelectionRight();
    await this.renderer.updatePromise();
  }
  /**
   * Advance cursor backwards, if possible
   * @param ev 
   * @returns 
   */
  async moveSelectionLeft(): Promise<any> {
    this.tracker.moveSelectionLeft();
    await this.renderer.updatePromise();
  }
  /**
   * Advance cursor back entire measure, if possible
   * @returns 
   */
  async moveSelectionLeftMeasure(): Promise<any> {
    this.tracker.moveSelectionLeftMeasure();
    await this.renderer.updatePromise();
  }
  /**
   * Advance cursor forward one measure, if possible
   * @returns 
   */
  async moveSelectionRightMeasure(): Promise<any> {
    this.tracker.moveSelectionRightMeasure();
    await this.renderer.updatePromise();
  }
  /**
   * Move cursor to a higher pitch in the current chord, with wrap
   * @returns 
   */
  async moveSelectionPitchUp(): Promise<any> {
    this.tracker.moveSelectionPitchUp();
    await this.renderer.updatePromise();
  }
  /**
   * Move cursor to a lower pitch in the current chord, with wrap
   */
  async moveSelectionPitchDown(): Promise<any> {
    this.tracker.moveSelectionPitchDown();
    await this.renderer.updatePromise();
  }
  /**
   * Move cursor up a staff in the system, if possible
   * @returns 
   */
  async moveSelectionUp(): Promise<any> {
    this.tracker.moveSelectionUp();
    await this.renderer.updatePromise();
  }
  /**
   * Move cursor down a staff in the system, if possible
   * @returns 
   */
   async moveSelectionDown(): Promise<any> {
    this.tracker.moveSelectionDown();
    await this.renderer.updatePromise();
  }
  /**
   * Set the current suggestions (hover element) as the selection
   * @returns 
   */
   async selectSuggestion(evData: KeyEvent): Promise<any> {
    this.tracker.selectSuggestion(evData);
    await this.renderer.updatePromise();
  }
  /**
   * Find an element at the given box, and make it the current selection
   *  */
  async intersectingArtifact(evData: SvgBox): Promise<any> {
    this.tracker.intersectingArtifact(evData);
    await this.renderer.updatePromise();
  }  
}
