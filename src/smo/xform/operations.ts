// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { Pitch, PitchLetter, Clef, getId } from '../data/common';
import { SmoMusic } from '../data/music';
import { SmoNote } from '../data/note';
import { SmoScore } from '../data/score';
import { SmoMeasureParams, SmoMeasure, SmoVoice } from '../data/measure';
import { SmoSystemStaff, SmoSystemStaffParams } from '../data/systemStaff';
import { SmoArticulation, SmoGraceNote, SmoLyric, SmoMicrotone, SmoOrnament,
  SmoDynamicText, SmoNoteModifierBase,
  SmoTabNote, SmoFretTextEntry, SmoBendStep, SmoFingeringEntry,
  SmoOrnamentOptions} from '../data/noteModifiers';
import {
  SmoRehearsalMark, SmoMeasureText, SmoVolta, SmoMeasureFormat, SmoTempo, SmoBarline,
  SmoTimeSignature, SmoRepeatSymbol
} from '../data/measureModifiers';
import { SmoStaffHairpin, SmoSlur, SmoTie, StaffModifierBase, SmoTieParams, SmoInstrument, SmoStaffHairpinParams,
  SmoSlurParams, SmoInstrumentMeasure, SmoStaffTextBracket, SmoStaffTextBracketParams,
  SmoTabStave, SmoTabTie, SmoTabTieKind, SmoVibrato } from '../data/staffModifiers';
import { SmoSystemGroup } from '../data/scoreModifiers';
import { SmoPartInfo } from '../data/partInfo';
import { SmoTextGroup } from '../data/scoreText';
import { SmoSelection, SmoSelector, ModifierTab } from './selections';
import { SmoContractNoteActor, SmoStretchNoteActor, SmoMakeTupletActor, SmoUnmakeTupletActor, SmoStretchNoteParams, SmoContractNoteParams, SmoMakeTupletParams} from './tickDuration';
import { SmoBeamer } from './beamers';
import { fillRestDurations, MeasureFillType } from './measureFill';
import { rebarMeasures, RebarResult } from './rebar';
import { SmoTupletTree } from '../data/tuplet';
/**
 * supported operations for  {@link SmoOperation.batchSelectionOperation} to change a note's duration
 */
export type BatchSelectionOperation = 'dotDuration' | 'undotDuration' | 'doubleDuration' | 'halveDuration' |
  'doubleGraceNoteDuration' | 'halveGraceNoteDuration' | 'dotGraceNoteDuration' | 'undotGraceNoteDuration';

export interface MakeTupletOperation {
  numNotes: number,
  notesOccupied: number,
  ratioed: boolean,
  bracketed: boolean,
}

export type createStaffModifierType<T> = (fromSelection: SmoSelection, toSelection: SmoSelection) => T;
/**
 * SmoOperation is a collection of static methods that operate on/change/transform the music.  Most methods
 * take the score, a selection or selection array, and the parameters of the operation.
 * @category SmoTransform
 */
/**
 * What is needed to create a part: where it goes, its instrument, and what it is called.
 * @category SmoOperation
 */
export interface AddPartParams {
  /** where the new part goes, counting from 1; N + 1 is after the last of N staves */
  location: number;
  /** the sound, clef, staff lines and transposition of the (first) staff */
  instrument: SmoInstrument;
  /** add a second staff to the part, with the opposite clef */
  twoStaves: boolean;
  /** the name as typed.  If it is blank, instrumentLabel is the name */
  name: string;
  /** the display name of the instrument, e.g. 'Bb Trumpet' */
  instrumentLabel: string;
  /** the abbreviation as typed; blank for none */
  abbreviation: string;
}

/**
 * The kinds of marking attached to notes that Delete Special can remove on their own
 * @category SmoTransform
 */
export type DeleteAttributeKind = 'dynamics' | 'lyrics' | 'annotations' | 'chords' | 'articulations'
  | 'ornaments' | 'graceNotes' | 'arpeggios' | 'microtones';
/** How the markings of one kind are counted on a note and cleared from it */
interface DeleteAttributeHandler {
  count: (note: SmoNote) => number,
  clear: (note: SmoNote) => void
}
const isLyricOfParser = (mod: SmoNoteModifierBase, parser: number) =>
  mod.attrs.type === 'SmoLyric' && (mod as SmoLyric).parser === parser;
/** Lyrics, annotations and chords are all SmoLyric, told apart only by parser */
const lyricHandler = (parser: number): DeleteAttributeHandler => ({
  count: (note) => note.textModifiers.filter((mod) => isLyricOfParser(mod, parser)).length,
  clear: (note) => {
    note.textModifiers = note.textModifiers.filter((mod) => !isLyricOfParser(mod, parser));
  }
});
const deleteAttributeHandlers: Record<DeleteAttributeKind, DeleteAttributeHandler> = {
  dynamics: {
    count: (note) => note.textModifiers.filter((mod) => mod.attrs.type === 'SmoDynamicText').length,
    clear: (note) => {
      note.textModifiers = note.textModifiers.filter((mod) => mod.attrs.type !== 'SmoDynamicText');
    }
  },
  lyrics: lyricHandler(SmoLyric.parsers.lyric),
  annotations: lyricHandler(SmoLyric.parsers.annotation),
  chords: lyricHandler(SmoLyric.parsers.chord),
  articulations: {
    count: (note) => note.articulations.length,
    clear: (note) => { note.articulations = []; }
  },
  ornaments: {
    count: (note) => note.ornaments.length,
    clear: (note) => { note.ornaments = []; }
  },
  graceNotes: {
    count: (note) => note.graceNotes.length,
    clear: (note) => { note.graceNotes = []; }
  },
  arpeggios: {
    count: (note) => note.arpeggio ? 1 : 0,
    clear: (note) => { note.arpeggio = undefined; }
  },
  microtones: {
    count: (note) => note.tones.length,
    clear: (note) => { note.tones = []; }
  }
};

export class SmoOperation {
  /** All the kinds Delete Special can remove, in the order of its dialog */
  static readonly deleteAttributeKinds: DeleteAttributeKind[] = ['dynamics', 'lyrics', 'annotations', 'chords',
    'articulations', 'ornaments', 'graceNotes', 'arpeggios', 'microtones'];
  /**
   * How many markings of the given kinds are on the notes of the selections.  Reads only.  Selections with
   * no note are skipped, and kinds that are not known are ignored.
   * @param selections the selected notes
   * @param kinds the kinds of marking to count
   */
  static countNoteAttributes(selections: SmoSelection[], kinds: DeleteAttributeKind[]): number {
    const handlers = SmoOperation.deleteHandlersFor(kinds);
    let count = 0;
    selections.forEach((selection) => {
      const note = selection.note;
      if (note) {
        handlers.forEach((handler) => {
          count += handler.count(note);
        });
      }
    });
    return count;
  }
  /**
   * Remove every marking of the given kinds from the notes of the selections.  Pitches, durations, ties and
   * the kinds not listed are not changed.  Kinds that are not known are ignored.
   * @param selections the selected notes
   * @param kinds the kinds of marking to remove
   */
  static deleteNoteAttributes(selections: SmoSelection[], kinds: DeleteAttributeKind[]) {
    const handlers = SmoOperation.deleteHandlersFor(kinds);
    selections.forEach((selection) => {
      const note = selection.note;
      if (note) {
        handlers.forEach((handler) => handler.clear(note));
      }
    });
  }
  private static deleteHandlersFor(kinds: DeleteAttributeKind[]): DeleteAttributeHandler[] {
    return kinds.filter((kind) => Object.prototype.hasOwnProperty.call(deleteAttributeHandlers, kind))
      .map((kind) => deleteAttributeHandlers[kind]);
  }

  static setMeasureFormat(score: SmoScore, selection: SmoSelection, value: SmoMeasureFormat) {
    if (!score.formattingManager) {
      return;
    }
    score.staves.forEach((staff: SmoSystemStaff) => {
      staff.measures[selection.selector.measure].format = new SmoMeasureFormat(value);
    });
    score.formattingManager.updateMeasureFormat(value, selection.selector.measure);
  }

  static addKeySignature(score: SmoScore, selection: SmoSelection, keySignature: string) {
    score.addKeySignature(selection.selector.measure, keySignature);
  }
  static addConnectorDown(score: SmoScore, selections: SmoSelection[], parameters: SmoSystemGroup) {
    const msel = SmoSelection.getMeasureList(selections);
    const len = msel.length - 1;
    if (score.staves.length <= msel[len].selector.staff) {
      return;
    }
    const existing = score.getSystemGroupForStaff(msel[0]);
    if (existing && existing.endSelector.staff < selections[len].selector.staff) {
      existing.endSelector.staff = msel[len].selector.staff + 1;
    } else {
      parameters.startSelector = SmoSelector.default;
      parameters.startSelector.staff = msel[0].selector.staff;
      parameters.startSelector.measure = msel[0].selector.measure;
      parameters.endSelector = SmoSelector.default;
      parameters.endSelector.staff = msel[len].selector.staff + 1;
      parameters.endSelector.measure = msel[len].selector.measure;
      score.addOrReplaceSystemGroup(new SmoSystemGroup(parameters));
    }
  }
  static setActiveVoice(score: SmoScore, voiceIx: number) {
    score.staves.forEach((staff) => {
      staff.measures.forEach((measure) => {
        measure.setActiveVoice(voiceIx);
      });
    });
  }
  /**
   * The staves that make up the part containing the given staff.  A multi-staff part is
   * kept together.
   * @returns the index of the first staff of the part, and the number of staves in it
   */
  static getPartBlock(score: SmoScore, staffIndex: number): { start: number, length: number } {
    const count = score.staves.length;
    const info = score.staves[staffIndex].partInfo;
    const start = Math.max(0, staffIndex - info.stavesBefore);
    const end = Math.min(count - 1, staffIndex + info.stavesAfter);
    return { start, length: end - start + 1 };
  }
  /**
   * Swap the part starting at `start` with the part just before it, keeping the staves
   * of each part together and in order.  A system group of staves of one part stays with the part.
   */
  private static swapPartWithPrevious(score: SmoScore, start: number) {
    const prev = SmoOperation.getPartBlock(score, start - 1);
    const cur = SmoOperation.getPartBlock(score, start);
    const groupsIn = (part: { start: number, length: number }) => score.systemGroups.filter((grp) =>
      grp.startSelector.staff >= part.start && grp.endSelector.staff < part.start + part.length);
    const moves = [{ groups: groupsIn(prev), by: cur.length }, { groups: groupsIn(cur), by: -1 * prev.length }];
    for (let k = 0; k < cur.length; ++k) {
      // bubble each staff of the current part up past the previous part
      for (let j = 0; j < prev.length; ++j) {
        score.swapStaves(start + k - j, start + k - j - 1);
      }
    }
    moves.forEach((move) => move.groups.forEach((grp) => {
      grp.startSelector.staff += move.by;
      grp.endSelector.staff += move.by;
    }));
  }
  /**
   * Move a part up or down one.  A part with 2 staves moves as a unit, so a single-staff part
   * that it passes moves by 2.  If last down, move to first.  If first up, move to last
   * @param score
   * @param selection
   * @param index direction to move, -1 for up and 1 for down
   */
  static moveStaffUpDown(score: SmoScore, selection: SmoSelection, index: number) {
    const count = score.staves.length;
    if (count < 2 || selection.selector.staff >= count) {
      return;
    }
    const block = SmoOperation.getPartBlock(score, selection.selector.staff);
    if (block.length >= count) {
      return;
    }
    let start = block.start;
    if (index < 0) {
      if (start > 0) {
        SmoOperation.swapPartWithPrevious(score, start);
      } else {
        // first part up: it becomes the last, by moving each part after it up past it
        while (start + block.length < count) {
          const next = SmoOperation.getPartBlock(score, start + block.length);
          SmoOperation.swapPartWithPrevious(score, next.start);
          start += next.length;
        }
      }
    } else if (index > 0) {
      if (start + block.length < count) {
        // moving down is the next part moving up
        SmoOperation.swapPartWithPrevious(score, start + block.length);
      } else {
        // last part down: it becomes the first
        while (start > 0) {
          const prev = SmoOperation.getPartBlock(score, start - 1);
          SmoOperation.swapPartWithPrevious(score, start);
          start = prev.start;
        }
      }
    }
  }

  static depopulateVoice(selection: SmoSelection, voiceIx: number) {
    let ix = 0;
    const voices: SmoVoice[] = [];
    const measure = selection.measure;
    measure.voices.forEach((voice) => {
      if (measure.voices.length < 2 || ix !== voiceIx) {
        voices.push(voice);
      }
      ix += 1;
    });
    measure.voices = voices;

    if (measure.getActiveVoice() >= measure.voices.length) {
      measure.setActiveVoice(0);
    }
  }

  static populateVoice(selection: SmoSelection, voiceIx: number) {
    selection.measure.populateVoice(voiceIx);
  }
  static swapVoice(selections: SmoSelection[], voice1: number, voice2: number) {
    const measures = SmoSelection.getMeasureList(selections);
    measures.forEach((ss) => {
      ss.measure.swapVoices(voice1, voice2);
    });
  }

  static setTabStave(score: SmoScore, tabStave: SmoTabStave) {
    score.staves[tabStave.startSelector.staff].updateTabStave(tabStave);
  }
  static removeTabStave(score: SmoScore, tabStaves: SmoTabStave[]) {
    if (tabStaves.length > 0) {
      score.staves[tabStaves[0].startSelector.staff].removeTabStaves(tabStaves);
    }
  }
  /**
   * Re-bar the music of measures firstMeasure to lastMeasure (all staves) into a new time signature, adding
   * measures if the new one holds less time.  See {@link rebarMeasures}.  Unlike {@link setTimeSignature}, no
   * music is lost.
   * @param score the score to change
   * @param firstMeasure the first measure of the range
   * @param lastMeasure the last measure of the range
   * @param timeSignature the new time signature
   */
  static rebarMeasures(score: SmoScore, firstMeasure: number, lastMeasure: number, timeSignature: SmoTimeSignature): RebarResult {
    return rebarMeasures(score, firstMeasure, lastMeasure, timeSignature);
  }
  /**
   * Would setting this time signature on measures firstMeasure to lastMeasure change anything?  True if any
   * of those measures, in any staff, has a time signature that is not equal to this one, display options included.
   * Reads only.
   */
  static timeSignatureChanges(score: SmoScore, firstMeasure: number, lastMeasure: number, timeSignature: SmoTimeSignature): boolean {
    return SmoOperation.rangeMeasures(score, firstMeasure, lastMeasure).some((measure) =>
      !SmoTimeSignature.equalIncludeAttributes(measure.timeSignature, timeSignature));
  }
  /**
   * Is every measure in the range, in every staff, already as long as the new time signature would make it?
   * (2/2 for 4/4, or only a display option changed).  If so the music does not need to move.  The measure
   * k places after the first has part k of a time signature that has several parts.  Reads only.
   */
  static timeSignatureKeepsLength(score: SmoScore, firstMeasure: number, lastMeasure: number, timeSignature: SmoTimeSignature): boolean {
    const measures = SmoOperation.rangeMeasures(score, firstMeasure, lastMeasure);
    if (measures.length < 1) {
      return true;
    }
    const perStaff = lastMeasure - firstMeasure + 1;
    return measures.every((measure, ix) => {
      const k = ix % perStaff;
      const part = timeSignature.times[k % timeSignature.times.length];
      const oldTicks = SmoMusic.timeSignatureToTicks(measure.timeSignature.actualBeats, measure.timeSignature.beatDuration);
      return oldTicks === SmoMusic.timeSignatureToTicks(part.actualBeats, part.beatDuration);
    });
  }
  private static rangeMeasures(score: SmoScore, firstMeasure: number, lastMeasure: number): SmoMeasure[] {
    const rv: SmoMeasure[] = [];
    score.staves.forEach((staff) => {
      for (let m = Math.max(firstMeasure, 0); m <= lastMeasure && m < staff.measures.length; ++m) {
        rv.push(staff.measures[m]);
      }
    });
    return rv;
  }
  static setTimeSignature(score: SmoScore, selections: SmoSelection[], timeSignature: SmoTimeSignature) {
    const selectors: SmoSelector[] = [];
    let i = 0;
    // change the time signature for each stave in the score
    selections.forEach((selection) => {
      for (i = 0; i < score.staves.length; ++i) {
        const measureSel: SmoSelector = SmoSelector.measureSelector(i, selection.selector.measure);
        selectors.push(measureSel);
      }
    });
    selectors.forEach((selector: SmoSelector) => {
      const rowSelection: SmoSelection = (SmoSelection.measureSelection(score, selector.staff, selector.measure) as SmoSelection);
      rowSelection.measure.timeSignature = new SmoTimeSignature(timeSignature);
    });
    // Update for compound time signature before aligning measure lengths.
    score.updateCompoundTimeSignature();
    selectors.forEach((selector: SmoSelector) => {
      const rowSelection: SmoSelection = (SmoSelection.measureSelection(score, selector.staff, selector.measure) as SmoSelection);
      rowSelection.measure.alignNotesWithTimeSignature();
    });
  }

  static batchSelectionOperation(score: SmoScore, selections: SmoSelection[], operation: BatchSelectionOperation) {
    var measureTicks: { selector: SmoSelector, tickOffset: number }[] = [];
    selections.forEach((selection) => {
      const tm = selection.measure.tickmapForVoice(selection.selector.voice);
      const tickOffset = tm.durationMap[selection.selector.tick];
      const selector = JSON.parse(JSON.stringify(selection.selector));
      measureTicks.push({
        selector,
        tickOffset
      });
    });
    measureTicks.forEach((measureTick) => {
      const selection = SmoSelection.measureSelection(score, measureTick.selector.staff, measureTick.selector.measure) as SmoSelection;
      const tickmap = selection.measure.tickmapForVoice(measureTick.selector.voice);
      const ix = tickmap.durationMap.indexOf(measureTick.tickOffset);
      if (ix >= 0) {
        const nsel = SmoSelection.noteSelection(score, measureTick.selector.staff, measureTick.selector.measure,
          measureTick.selector.voice, ix);
        (SmoOperation as any)[operation](nsel);
      }
    });
  }
  // ## doubleDuration
  // ## Description
  // double the duration of a note in a measure, at the expense of the following
  // note, if possible.  Works on tuplets also.
  static doubleDuration(selection: SmoSelection) {
    const note = selection.note;
    const newStemTicks = note!.stemTicks * 2;

    SmoStretchNoteActor.apply({
      startIndex: selection.selector.tick,
      measure: selection.measure,
      voice: selection.selector.voice,
      newStemTicks: newStemTicks
    });

    return true;
  }

  // ## halveDuration
  // ## Description
  // Replace the note with 2 notes of 1/2 duration, if possible
  // Works on tuplets also.
  static halveDuration(selection: SmoSelection) {
    const note = selection.note as SmoNote;
    let divisor = 2;
    const measure = selection.measure;
    const newStemTicks = note.stemTicks / divisor;

    SmoContractNoteActor.apply({
      startIndex: selection.selector.tick,
      measure: measure,
      voice: selection.selector.voice,
      newStemTicks: newStemTicks
    });
    SmoBeamer.applyBeams(measure);
    return true;
  }

  // ## makeTuplet
  // ## Description
  // Makes a non-tuplet into a tuplet of equal value.
  static makeTuplet(selection: SmoSelection, params: MakeTupletOperation) {
    SmoMakeTupletActor.apply({
      measure: selection.measure,
      numNotes: params.numNotes,
      notesOccupied: params.notesOccupied,
      bracketed: params.bracketed,
      ratioed: params.ratioed,
      voice: selection.selector.voice,
      index: selection.selector.tick
    });
  }
  static addStaffModifier(selection: SmoSelection, modifier: StaffModifierBase) {
    selection.staff.addStaffModifier(modifier);
  }
  /**
   * The pairs of adjacent notes a tab tie joins, for a set of selected notes.  Selected notes are
   * grouped by staff and voice; each note and the next selected note make a pair when they are adjacent.
   * A single selected note pairs with the note after it.  Rests have no tab note, so pairs with a rest
   * are left out.
   * @param score the score the selections are in
   * @param selections the selected notes
   * @returns the [first, second] note selections of each pair, in order
   */
  static tabTiePairs(score: SmoScore, selections: SmoSelection[]): SmoSelection[][] {
    const groups: Record<string, SmoSelection[]> = {};
    selections.forEach((sel) => {
      if (sel.note) {
        const key = `${sel.selector.staff}-${sel.selector.voice}`;
        groups[key] = groups[key] ?? [];
        groups[key].push(sel);
      }
    });
    const rv: SmoSelection[][] = [];
    const isNote = (sel: SmoSelection | null) => sel !== null && sel.note !== null && !sel.note.isRest();
    Object.keys(groups).forEach((key) => {
      const group = groups[key].sort((a, b) => SmoSelector.gt(a.selector, b.selector) ? 1 : -1);
      if (group.length === 1) {
        const next = SmoSelection.nextNoteSelectionFromSelector(score, group[0].selector);
        if (isNote(group[0]) && next !== null && isNote(next) && next.selector.voice === group[0].selector.voice) {
          rv.push([group[0], next]);
        }
        return;
      }
      for (let i = 0; i < group.length - 1; ++i) {
        const next = SmoSelection.nextNoteSelectionFromSelector(score, group[i].selector);
        if (next !== null && SmoSelector.eq(next.selector, group[i + 1].selector) && isNote(group[i]) && isNote(group[i + 1])) {
          rv.push([group[i], group[i + 1]]);
        }
      }
    });
    return rv;
  }
  /**
   * Add a tab tie of one kind between each pair of adjacent selected notes, replacing a tab tie
   * already on the same pair.
   * @param score the score the selections are in
   * @param selections the selected notes
   * @param kind hammer-on, pull-off, slide up, slide down or tap
   * @returns the tab ties added, and the ones they replaced
   */
  static addTabTies(score: SmoScore, selections: SmoSelection[], kind: SmoTabTieKind): { added: SmoTabTie[], replaced: SmoTabTie[] } {
    const added: SmoTabTie[] = [];
    const replaced: SmoTabTie[] = [];
    SmoOperation.tabTiePairs(score, selections).forEach((pair) => {
      const params = SmoTabTie.defaults;
      params.startSelector = JSON.parse(JSON.stringify(pair[0].selector));
      params.endSelector = JSON.parse(JSON.stringify(pair[1].selector));
      params.startSelector.pitches = [];
      params.endSelector.pitches = [];
      const tie = new SmoTabTie({ ...params, ...SmoTabTie.paramsForKind(kind) });
      const existing = pair[0].staff.getModifier(tie);
      if (existing) {
        replaced.push(existing as SmoTabTie);
      }
      pair[0].staff.addStaffModifier(tie);
      added.push(tie);
    });
    return { added, replaced };
  }
  static toggleRest(selection: SmoSelection) {
    selection.note?.toggleRest();
  }
  static toggleSlash(selection: SmoSelection) {
    selection.note?.toggleSlash();
  }

  static makeRest(selection: SmoSelection) {
    selection.note?.makeRest();
  }
  static makeNote(selection: SmoSelection) {
    selection.note?.makeNote();
  }
  static setNoteHead(selections: SmoSelection[], noteHead: string) {
    selections.forEach((selection: SmoSelection) => {
      selection.note?.toggleNoteHead(noteHead);
    });
  }

  /**
   * Add a grace note before the note, at the given index among its grace notes.  Slurs that point at
   * the grace notes after it are moved along so they stay on the same grace note.
   * @param selection the note
   * @param g the grace note
   * @param offset where it goes; past the end means at the end
   */
  static addGraceNote(selection: SmoSelection, g: SmoGraceNote, offset: number) {
    const note = selection.note;
    if (!note) {
      return;
    }
    const index = Math.max(0, Math.min(offset, note.graceNotes.length));
    note.addGraceNote(g, index);
    SmoOperation.updateGraceSlurs(selection.staff, selection.selector, index, 1);
  }

  /**
   * Remove one grace note.  A slur on it moves to the note; slurs on the grace notes after it are
   * moved back so they stay on the same grace note.
   * @param selection the note
   * @param offset the index of the grace note
   */
  static removeGraceNote(selection: SmoSelection, offset: number) {
    const note = selection.note;
    if (!note || offset < 0 || offset >= note.graceNotes.length) {
      return;
    }
    note.removeGraceNote(offset);
    SmoOperation.updateGraceSlurs(selection.staff, selection.selector, offset, -1);
  }
  /**
   * Remove several grace notes of one note, by index.
   * @param selection the note
   * @param indices indices of the grace notes, in any order
   */
  static removeGraceNotes(selection: SmoSelection, indices: number[]) {
    const sorted = [...new Set(indices)].sort((a, b) => b - a);
    sorted.forEach((ix) => {
      SmoOperation.removeGraceNote(selection, ix);
    });
  }
  /**
   * The slurs on a staff with an end on one of a note's grace notes (a single `pitches` entry)
   * @param staff
   * @param selector the note
   */
  static graceSlursAt(staff: SmoSystemStaff, selector: SmoSelector): SmoSlur[] {
    const onNote = (sel: SmoSelector) => SmoSelector.sameNote(sel, selector) && Array.isArray(sel.pitches) && sel.pitches.length === 1;
    return staff.modifiers.filter((mod) => mod.ctor === 'SmoSlur' &&
      (onNote(mod.startSelector) || onNote(mod.endSelector))) as SmoSlur[];
  }
  /**
   * Keep slur ends on the same grace note after a grace note is added or removed.
   * @param staff
   * @param selector the note whose grace notes changed
   * @param index the index of the grace note added or removed
   * @param delta 1 if a grace note was added at index, -1 if the one at index was removed
   */
  static updateGraceSlurs(staff: SmoSystemStaff, selector: SmoSelector, index: number, delta: number) {
    const update = (sel: SmoSelector) => {
      if (!SmoSelector.sameNote(sel, selector) || !Array.isArray(sel.pitches) || sel.pitches.length !== 1) {
        return;
      }
      const ix = sel.pitches[0];
      if (delta > 0 && ix >= index) {
        sel.pitches = [ix + 1];
      } else if (delta < 0) {
        if (ix === index) {
          sel.pitches = [];
        } else if (ix > index) {
          sel.pitches = [ix - 1];
        }
      }
    };
    SmoOperation.graceSlursAt(staff, selector).forEach((slur) => {
      update(slur.startSelector);
      update(slur.endSelector);
    });
  }
  /**
   * Dot grace notes.  Grace notes are out of time, so no other note changes.  A grace note that is
   * already dotted is left as it is.
   */
  static dotGraceNoteDuration(selection: SmoSelection, modifiers: SmoGraceNote[] | SmoGraceNote) {
    const ar = Array.isArray(modifiers) ? modifiers : [modifiers];
    ar.forEach((mm) => {
      if (mm.dots === 0 && mm.ticks.numerator >= 256) {
        mm.ticks = { numerator: mm.ticks.numerator * 3 / 2, denominator: 1, remainder: 0 };
      }
    });
  }
  /**
   * Remove the dot from dotted grace notes
   */
  static undotGraceNoteDuration(selection: SmoSelection, modifiers: SmoGraceNote[] | SmoGraceNote) {
    const ar = Array.isArray(modifiers) ? modifiers : [modifiers];
    ar.forEach((mm) => {
      if (mm.dots === 1) {
        mm.ticks = { numerator: mm.ticks.numerator * 2 / 3, denominator: 1, remainder: 0 };
      }
    });
  }
  /**
   * Set the pitch of grace notes from a letter, choosing the octave and accidental nearest the grace note's
   * pitch in the key, as for notes
   */
  static setGraceNotePitch(selection: SmoSelection, modifiers: SmoGraceNote[], letter: PitchLetter) {
    modifiers.forEach((mm) => {
      const hint = mm.pitches[0] ?? selection.note?.pitches[0];
      if (!hint) {
        return;
      }
      mm.pitches = [SmoMusic.getLetterNotePitch(hint, letter, selection.measure.keySignature)];
    });
  }
  /**
   * Add a pitch to grace notes, making chords
   * @param interval steps in the key, up when positive
   */
  static addGraceNoteInterval(selection: SmoSelection, modifiers: SmoGraceNote[], interval: number) {
    modifiers.forEach((mm) => {
      if (!mm.pitches.length) {
        return;
      }
      const from = interval > 0 ? mm.pitches[mm.pitches.length - 1] : mm.pitches[0];
      const pitch = SmoMusic.getIntervalInKey(from, selection.measure.keySignature, interval);
      if (pitch) {
        mm.pitches.push(pitch);
        mm.pitches.sort((x, y) => SmoMusic.smoPitchToInt(x) - SmoMusic.smoPitchToInt(y));
      }
    });
  }
  /**
   * Set the beam state of grace notes (one of SmoGraceNote.beamStates)
   */
  static setGraceBeamState(modifiers: SmoGraceNote[], beamState: number) {
    modifiers.forEach((mm) => {
      mm.beamState = beamState;
    });
  }
  /**
   * Toggle the beam break after grace notes: 'end' becomes 'auto', anything else becomes 'end'
   */
  static toggleGraceBeamBreak(modifiers: SmoGraceNote[]) {
    modifiers.forEach((mm) => {
      mm.beamState = mm.beamState === SmoGraceNote.beamStates.end ? SmoGraceNote.beamStates.auto : SmoGraceNote.beamStates.end;
    });
  }
  /**
   * Beam grace notes together: all but the last continue the beam, and the last ends it
   * @param modifiers grace notes of one note, in order
   */
  static beamGraceNotes(modifiers: SmoGraceNote[]) {
    modifiers.forEach((mm, ix) => {
      mm.beamState = ix === modifiers.length - 1 ? SmoGraceNote.beamStates.end : SmoGraceNote.beamStates.continue;
    });
  }
  /**
   * Create a slur that starts on a grace note.  If toIndex is a grace note index, it ends on that grace
   * note of the same note; if it is -1, it ends on the note itself.
   * @param score
   * @param selection the note
   * @param fromIndex grace note index of the start
   * @param toIndex grace note index of the end, or -1 for the note
   */
  static createGraceSlur(score: SmoScore, selection: SmoSelection, fromIndex: number, toIndex: number): SmoSlur {
    const params = SmoOperation.getDefaultSlurDirection(score, selection.selector, selection.selector);
    const start = JSON.parse(JSON.stringify(selection.selector));
    const end = JSON.parse(JSON.stringify(selection.selector));
    start.pitches = [fromIndex];
    end.pitches = toIndex >= 0 ? [toIndex] : [];
    params.startSelector = start;
    params.endSelector = end;
    return new SmoSlur(params);
  }

  static doubleGraceNoteDuration(selection: SmoSelection, modifiers: SmoGraceNote[]) {
    if (!Array.isArray(modifiers)) {
      modifiers = [modifiers];
    }
    modifiers.forEach((mm) => {
      mm.ticks.numerator = mm.ticks.numerator * 2;
    });
  }
  static halveGraceNoteDuration(selection: SmoSelection, modifiers: SmoGraceNote[]) {
    if (!Array.isArray(modifiers)) {
      modifiers = [modifiers];
    }
    modifiers.forEach((mm) => {
      mm.ticks.numerator = mm.ticks.numerator / 2;
    });
  }

  static toggleGraceNoteCourtesy(selection: any, modifiers: SmoGraceNote[]) {
    if (!Array.isArray(modifiers)) {
      modifiers = [modifiers];
    }
    modifiers.forEach((mm: SmoGraceNote) => {
      mm.pitches.forEach((pitch: Pitch) => {
        // eslint-disable-next-line
        pitch.cautionary = pitch.cautionary ? false : true;
      });
    });
  }
  static toggleGraceNoteEnharmonic(selection: SmoSelection, modifiers: SmoGraceNote[]) {
    if (!Array.isArray(modifiers)) {
      modifiers = [modifiers];
    }
    modifiers.forEach((mm) => {
      mm.pitches.forEach((pitch) => {
        SmoNote.toggleEnharmonic(pitch);
      });
    });
  }

  /**
   * Transpose grace notes
   * @param offset half steps
   * @param pitchIndex if a pitch of a grace chord is selected, only that pitch moves
   */
  static transposeGraceNotes(selection: SmoSelection, modifiers: SmoGraceNote[], offset: number, pitchIndex: number = -1) {
    if (!Array.isArray(modifiers)) {
      modifiers = [modifiers];
    }
    modifiers.forEach((mm: SmoGraceNote) => {
      const par: Pitch[] = [];
      if (!mm) {
        console.warn('bad modifier grace note');
        return;
      }
      const onePitch = pitchIndex >= 0 && pitchIndex < mm.pitches.length && mm.pitches.length > 1;
      mm.pitches.forEach((pitch, ix) => {
        if (onePitch && ix !== pitchIndex) {
          par.push(pitch);
          return;
        }
        par.push(SmoMusic.smoIntToPitch(SmoMusic.smoPitchToInt(pitch) + offset));
      });
      mm.pitches = par;
    });
  }

  static slashGraceNotes(selections: ModifierTab[] | ModifierTab) {
    if (!Array.isArray(selections)) {
      selections = [selections];
    }
    // TODO: modifiers on artifacts should be typed
    selections.forEach((mm: any) => {
      if (mm.modifier && mm.modifier.ctor === 'SmoGraceNote') {
        mm.modifier.slash = !mm.modifier.slash;
      }
    });
  }

  // ## unmakeTuplet
  // ## Description
  // Makes a tuplet into a single with the duration of the whole tuplet
  static unmakeTuplet(selection: SmoSelection) {
    const selector = selection.selector;
    const measure = selection.measure;

    const tuplets = SmoTupletTree.getTupletHierarchyForNoteIndex(measure.tupletTrees, selector.voice, selector.tick);
    if (!tuplets.length) {
      return;
    }
    const tuplet = tuplets[0];

    SmoUnmakeTupletActor.apply({
      startIndex: tuplet.startIndex,
      endIndex: tuplet.endIndex,
      measure: measure,
      voice: selector.voice
    });
  }

  // ## dotDuration
  // ## Description
  // Add a dot to a note, if possible, and make the note ahead of it shorter
  // to compensate.
  static dotDuration(selection: SmoSelection) {
    const note = selection.note as SmoNote;
    const measure = selection.measure;
    const newStemTicks = SmoMusic.getNextDottedLevel(note.stemTicks);
    if (newStemTicks === note.stemTicks) {
      return;
    }
    // Don't dot if the thing on the right of the . is too small
    const dotCount = SmoMusic.smoTicksToVexDots(newStemTicks);
    const multiplier = Math.pow(2, dotCount);
    const baseDot = SmoMusic.closestDurationTickLtEq(newStemTicks) / (multiplier * 2);
    if (baseDot <= 128) {
      return;
    }
    // If this is the ultimate note in the measure, we can't increase the length
    if (selection.selector.tick + 1 === selection.measure.voices[selection.selector.voice].notes.length) {
      return;
    }
    if (selection.measure.voices[selection.selector.voice].notes[selection.selector.tick + 1].stemTicks > note.stemTicks) {
      console.log('too long');
      return;
    }
    // is dot too short?
    if (!SmoMusic.validDurations[selection.measure.voices[selection.selector.voice].notes[selection.selector.tick + 1].stemTicks / 2]) {
      return;
    }

    SmoStretchNoteActor.apply({
      startIndex: selection.selector.tick,
      measure: measure,
      voice: selection.selector.voice,
      newStemTicks: newStemTicks
    });
  }

  // ## undotDuration
  // ## Description
  // Add the value of the last dot to the note, increasing length and
  // reducing the number of dots.
  static undotDuration(selection: SmoSelection) {
    const note = selection.note as SmoNote;
    const measure = selection.measure;
    const newStemTicks = SmoMusic.getPreviousDottedLevel(note.stemTicks);
    if (newStemTicks === note.stemTicks) {
      return;
    }

    SmoContractNoteActor.apply({
      startIndex: selection.selector.tick,
      measure: measure,
      voice: selection.selector.voice,
      newStemTicks: newStemTicks
    });
  }

  /**
   * Transpose the whole score by a number of half steps.  The destination key of each measure is
   * computed from its current key, and each pitch is spelled so that its distance from the new key
   * matches its distance from the old key (e.g. e natural in Eb becomes g# in G).
   * @param score
   * @param offset half steps, may be negative
   */
  static transposeScore(score: SmoScore, offset: number) {
    if (offset === 0) {
      return;
    }
    score.staves.forEach((staff) => {
      staff.measures.forEach((measure) => {
        const originalKey = measure.keySignature;
        const destinationKey = SmoMusic.keyForOffset(originalKey, offset);
        measure.voices.forEach((voice) => {
          voice.notes.forEach((note) => {
            SmoNote.transpose(note, [], offset, originalKey, destinationKey);
            note.getGraceNotes().forEach((graceNote) => {
              SmoNote.transpose(graceNote, [], offset, originalKey, destinationKey);
            });
          });
        });
        measure.setKeySignature(destinationKey);
      });
      Object.keys(staff.keySignatureMap).forEach((measureIndex) => {
        const ix = parseInt(measureIndex, 10);
        staff.keySignatureMap[ix] = SmoMusic.keyForOffset(staff.keySignatureMap[ix], offset);
      });
    });
  }
  static updateTabNote(selections: SmoSelection[], tabNote: SmoTabNote) {
    selections.forEach((sel) => {
      if (sel.note) {
        sel.note.setTabNote(tabNote);
      }
    });
  }
  /**
   * Set the text drawn on the tab stave instead of fret numbers, on each selected note.  An empty list removes it.
   * @param selections the notes
   * @param texts text for each pitch position that has some
   */
  static setFretText(selections: SmoSelection[], texts: SmoFretTextEntry[]) {
    selections.forEach((sel) => {
      if (sel.note) {
        sel.note.setFretText(texts);
      }
    });
  }
  /**
   * Set the accidentals above and below, and delayed (offset 'after'), on the trills, mordents and
   * turns of the selected notes.  Other ornaments are left alone.
   * @param selections the notes
   * @param options the fields to set; fields left out are unchanged
   */
  static setOrnamentOptions(selections: SmoSelection[], options: SmoOrnamentOptions) {
    selections.forEach((sel) => {
      if (!sel.note) {
        return;
      }
      sel.note.ornaments.forEach((ornament) => {
        if (!ornament.hasOptions()) {
          return;
        }
        if (typeof (options.accidentalAbove) === 'string' && SmoOrnament.accidentals.indexOf(options.accidentalAbove) >= 0) {
          ornament.accidentalAbove = options.accidentalAbove;
        }
        if (typeof (options.accidentalBelow) === 'string' && SmoOrnament.accidentals.indexOf(options.accidentalBelow) >= 0) {
          ornament.accidentalBelow = options.accidentalBelow;
        }
        if (options.offset === SmoOrnament.offsets.on || options.offset === SmoOrnament.offsets.after) {
          ornament.offset = options.offset;
        }
      });
    });
  }
  /**
   * Set the finger and string numbers on each selected note, by pitch position.  Entries for pitches
   * a note doesn't have are skipped.  An empty list removes them.
   * @param selections the notes
   * @param entries one entry per pitch position
   */
  static setFingering(selections: SmoSelection[], entries: Partial<SmoFingeringEntry>[]) {
    selections.forEach((sel) => {
      if (sel.note) {
        const count = sel.note.pitches.length;
        sel.note.setFingering(entries.filter((entry) => typeof (entry.pitchIndex) === 'number' && entry.pitchIndex < count));
      }
    });
  }
  /**
   * Set the guitar bend on each selected note.  An empty phrase removes it.
   * @param selections the notes
   * @param phrase the steps of the bend
   */
  static setBend(selections: SmoSelection[], phrase: SmoBendStep[]) {
    selections.forEach((sel) => {
      if (sel.note) {
        sel.note.setBend(phrase);
      }
    });
  }
  static removeTabNote(selections: SmoSelection[]) {
    selections.forEach((sel) => {
      if (sel.note) {
        sel.note.clearTabNote();
      }
    });
  }
  // ## transpose
  // ## Description
  // Transpose the selected note, trying to find a key-signature friendly value
  static transpose(selection: SmoSelection, offset: number) {
    let trans: Pitch;
    let transInt: number = 0;
    let i: number = 0;
    if (typeof (selection.selector.pitches) === 'undefined') {
      selection.selector.pitches = [];
    }
    const measure = selection.measure;
    const note = selection.note;
    if (measure && note) {
      const pitchar: Pitch[] = [];
      const tabStave: SmoTabStave | undefined = selection.staff.getTabStaveForMeasure(selection.selector);
      note.pitches.forEach((opitch, pitchIx) => {
        // Only translate selected pitches
        const shouldXpose = selection.selector.pitches.length === 0 ||
          selection.selector.pitches.indexOf(pitchIx) >= 0;

        // Translate the pitch, ignoring enharmonic
        trans = shouldXpose ? SmoMusic.getKeyOffset(opitch, offset)
          : JSON.parse(JSON.stringify(opitch));
        if (shouldXpose) {
          trans = SmoMusic.getEnharmonicInKey(trans, measure.keySignature);
          if (!trans.accidental) {
            trans.accidental = 'n';
          }
          transInt = SmoMusic.smoPitchToInt(trans);

          // Look through the earlier notes in the measure and try
          // to find an equivalent note, and convert it if it exists.
          measure.voices.forEach((voice) => {
            for (i = 0; i < selection.selector.tick
              && i < voice.notes.length; ++i) {
              const prevNote = voice.notes[i];
              // eslint-disable-next-line
              prevNote.pitches.forEach((prevPitch: Pitch) => {
                const prevInt = SmoMusic.smoPitchToInt(prevPitch);
                if (prevInt === transInt) {
                  trans = JSON.parse(JSON.stringify(prevPitch));
                }
              });
            }
          });
        }
        pitchar.push(trans as Pitch);
      });
      note.pitches = pitchar;
      // If this note has a tab stave, try to preserve the assigned string.
      // If not possible, find the default string/fret for the note
      if (note.tabNote) {
        note.tabNote.positions.forEach((pp, ix) => {
          if (pp.fret + offset > 0) {
            pp.fret = pp.fret + offset;
          } else if (tabStave && note.pitches.length > ix) {
            const position = SmoTabStave.getDefaultPositionForStaff(note.pitches[ix], tabStave.stringPitches, offset);
            pp.fret = position.fret;
            pp.string = position.string;
          } else {
            pp.fret = 0;          
          }
        });
      }
      return true;
    }
    return false;
  }

  // ## setPitch
  // ## Description:
  // pitches can be either an array, a single pitch, or a letter.  In the latter case,
  // the letter value appropriate for the key signature is used, e.g. c in A major becomes
  // c#
  static setPitch(selection: SmoSelection, pitches: Pitch[]) {
    let i = 0;
    const measure = selection.measure;
    const note = selection.note as SmoNote;
    if (typeof (note) === 'undefined') {
      console.warn('set Pitch on invalid note');
      return;
    }
    note.makeNote();
    // TODO allow hint for octave
    const octave = note.pitches[0].octave;
    note.pitches = [];
    if (!Array.isArray(pitches)) {
      pitches = [pitches];
    }
    const earlierAccidental = (pitch: Pitch) => {
      selection.measure.voices.forEach((voice) => {
        for (i = 0; i < selection.selector.tick
          && i < voice.notes.length; ++i) {
          const prevNote = voice.notes[i];
          if (prevNote === null || prevNote.pitches === null) {
            console.log('this will die null');
          }
          prevNote.pitches.forEach((prevPitch: Pitch) => {
            if (prevNote.noteType === 'n' && prevPitch.letter === pitch.letter) {
              pitch.accidental = prevPitch.accidental;
            }
          });
        }
      });
    };
    pitches.forEach((pitch) => {
      if (typeof (pitch) === 'string') {
        const letter = SmoMusic.getKeySignatureKey(pitch[0], measure.keySignature);
        pitch = {
          letter: letter[0] as PitchLetter,
          accidental: letter.length > 1 ? letter.substring(1) : '',
          octave
        };
      }
      earlierAccidental(pitch);
      note.pitches.push(pitch);
    });
  }

  static toggleCourtesyAccidental(selection: SmoSelection) {
    let toBe: boolean = false;
    const note = selection.note as SmoNote;
    if (!selection.selector.pitches || selection.selector.pitches.length === 0) {
      const ps: Pitch[] = [];
      note.pitches.forEach((pitch) => {
        const p = JSON.parse(JSON.stringify(pitch));
        ps.push(p);
        p.cautionary = !(pitch.cautionary);
      });
      note.pitches = ps;
    } else {
      toBe = !(note.pitches[selection.selector.pitches[0]].cautionary);
    }
    SmoOperation.courtesyAccidental(selection, toBe);
  }

  static courtesyAccidental(pitchSelection: SmoSelection, toBe: boolean) {
    pitchSelection.selector.pitches.forEach((pitchIx) => {
      (pitchSelection.note as SmoNote).pitches[pitchIx].cautionary = toBe;
    });
  }

  static toggleEnharmonic(pitchSelection: SmoSelection) {
    if (pitchSelection.selector.pitches.length === 0) {
      pitchSelection.selector.pitches.push(0);
    }
    const pitch = (pitchSelection.note as SmoNote).pitches[pitchSelection.selector.pitches[0]];
    SmoNote.toggleEnharmonic(pitch);
  }

  static addDynamic(selection: SmoSelection, dynamic: SmoDynamicText) {
    (selection.note as SmoNote).addDynamic(dynamic);
  }

  static removeDynamic(selection: SmoSelection, dynamic: SmoDynamicText) {
    (selection.note as SmoNote).removeDynamic(dynamic);
  }

  static unbeamSelections(noteSelection: SmoSelection) {
    if (!noteSelection.note) {
      return;
    }
    noteSelection.note.beamState = SmoNote.beamStates.end;
  }
  static beamSelections(score: SmoScore, selections: SmoSelection[]) {
    const start = selections[0].selector;
    let cur = selections[0].selector;
    const beamGroup: SmoNote[] = [];
    let ticks = 0;
    selections.forEach((selection) => {
      const note = selection.note as SmoNote;
      if (SmoSelector.sameNote(start, selection.selector) ||
        (SmoSelector.sameMeasure(selection.selector, cur) &&
          cur.tick === selection.selector.tick - 1)) {
        ticks += note.tickCount;
        cur = selection.selector;
        beamGroup.push(note);
      }
    });
    if (beamGroup.length) {
      beamGroup.forEach((note) => {
        note.beamBeats = ticks;
        if (note.beamState !== SmoNote.beamStates.continue) {
          note.beamState = SmoNote.beamStates.auto;
        }
      });
      // In a measure with its own beam grouping, every note of a hand beam except the last is marked
      // 'continue' so that a group boundary does not break the beam after it.  Otherwise the beam
      // is as it always was.
      if (selections[0].measure.getBeamGroups().length > 0) {
        for (let i = 0; i < beamGroup.length - 1; ++i) {
          beamGroup[i].beamState = SmoNote.beamStates.continue;
        }
      }
      const sn = beamGroup[beamGroup.length - 1];
      sn.beamState = SmoNote.beamStates.end;
      // Make sure the last note of the previous beam is the end of this beam group.
      if (selections[0].selector.tick > 0) {
        const ps = JSON.parse(JSON.stringify(selections[0].selector));
        ps.tick -= 1;
        const previous: SmoSelection | null = SmoSelection.noteFromSelector(score, ps);
        if (previous?.note && previous.note.tickCount < 4096) {
          previous.note.beamState = SmoNote.beamStates.end;
        }
      }
    }
  }
  /**
   * Set the beam grouping of the measures in the selections, or clear it with an empty list.
   * Only the staves and measures in the selections change.
   * @param score the score the selections belong to
   * @param selections the notes or measures to change; every measure they touch is changed
   * @param groups the longest beam group for each group in turn, whole numbers from 1 to 4
   */
  static setBeamGroups(score: SmoScore, selections: SmoSelection[], groups: number[]) {
    selections.forEach((selection) => {
      selection.measure.setBeamGroups(groups);
    });
  }
  /**
   * Set the beam grouping of every measure in every staff of the score, or clear it with
   * an empty list.
   */
  static setAllBeamGroups(score: SmoScore, groups: number[]) {
    score.staves.forEach((staff) => {
      staff.measures.forEach((measure) => {
        measure.setBeamGroups(groups);
      });
    });
  }
  /**
   * Fill the measures in the selections with rests, removing all the notes and voices in them.  See
   * {@link fillRestDurations} for which rests.  Everything attached to the removed notes goes with them:
   * staff modifiers that start or end in the measure (slurs, ties, hairpins) and text attached to its notes.
   * Only the staves and measures in the selections change.
   * @param score the score the selections belong to
   * @param selections the notes or measures; every measure they touch is filled
   * @param fill which rests
   */
  static fillMeasures(score: SmoScore, selections: SmoSelection[], fill: MeasureFillType) {
    const done: Record<string, boolean> = {};
    selections.forEach((selection) => {
      const staffIndex = selection.selector.staff;
      const measure = selection.measure;
      const measureIndex = measure.measureNumber.measureIndex;
      const key = `${staffIndex}-${measureIndex}`;
      if (done[key]) {
        return;
      }
      done[key] = true;
      // A pickup measure is filled to the length it has
      const total = measure.isPickup() ? measure.getTicksFromVoice(0) : undefined;
      const durations = fillRestDurations(measure.timeSignature, fill, total);
      const triple = measure.timeSignature.actualBeats % 3 === 0;
      const beamBeats = triple ? score.preferences.defaultTripleDuration : score.preferences.defaultDupleDuration;
      selection.staff.removeModifiersInMeasure(measureIndex);
      score.removeTextAttachedToMeasure(staffIndex, measureIndex);
      measure.fillWithRests(durations, beamBeats);
    });
  }
  static clearAllBeamGroups(score: SmoScore) {    
    score.staves.forEach((ss) => {
      ss.measures.forEach((mm) => {
        mm.voices.forEach((vv) => {
          const triple = mm.timeSignature.actualBeats % 3 === 0;
          vv.notes.forEach((note) => {
            note.beamBeats = triple ? score.preferences.defaultTripleDuration : score.preferences.defaultDupleDuration;
            note.endBeam = false;
          });
        });
      });
    });
  }
  static clearBeamGroups(score: SmoScore, selections: SmoSelection[])  {
    selections.forEach((ss) => {
      if (ss.note) {
        const triple = ss.measure.timeSignature.actualBeats % 3 === 0;
        const note = ss.note;
        note.beamBeats = triple ? score.preferences.defaultTripleDuration : score.preferences.defaultDupleDuration;
        note.beamState = SmoNote.beamStates.end;
      }
    });
  }

  /**
   * Put the selected notes back to automatic beaming: no hand-placed beam break or join, and the
   * beam length for the meter from the score preferences.  In a measure with its own beam grouping,
   * that grouping applies.
   */
  static autoBeamSelections(score: SmoScore, selections: SmoSelection[]) {
    selections.forEach((selection) => {
      const note = selection.note;
      if (note) {
        const triple = selection.measure.timeSignature.actualBeats % 3 === 0;
        note.beamBeats = triple ? score.preferences.defaultTripleDuration : score.preferences.defaultDupleDuration;
        note.beamState = SmoNote.beamStates.auto;
        note.endBeam = false;
      }
    });
  }
  /**
   * Set the stem direction of the selected notes
   * @param flagState one of {@link SmoNote.flagStates}: auto, up or down
   */
  static setStemDirection(selections: SmoSelection[], flagState: number) {
    selections.forEach((selection) => {
      if (selection.note) {
        selection.note.flagState = flagState;
      }
    });
  }

  static toggleBeamDirection(selections: SmoSelection[]) {
    const note0 = selections[0].note as SmoNote;
    note0.toggleFlagState();
    selections.forEach((selection) => {
      const note = selection.note as SmoNote;
      note.flagState = note0.flagState;
    });
  }

  static addEnding(score: SmoScore, parameters: SmoVolta) {
    let m = 0;
    let s = 0;
    const startMeasure = parameters.startBar;
    const endMeasure = parameters.endBar;

    // Ending ID ties all the instances of an ending across staves
    parameters.endingId = getId().toString();
    score.staves.forEach((staff) => {
      m = 0;
      staff.measures.forEach((measure) => {
        if (m === startMeasure) {
          const pp = JSON.parse(JSON.stringify(parameters));
          pp.startSelector = {
            staff: s,
            measure: startMeasure
          };
          pp.endSelector = {
            staff: s,
            measure: endMeasure
          };
          const ending = new SmoVolta(pp);
          measure.addNthEnding(ending);
        }
        m += 1;
      });
      s += 1;
    });
  }

  static removeEnding(score: SmoScore, ending: SmoVolta) {
    let i = 0;
    score.staves.forEach((staff) => {
      // bug
      // Due to deleted measures, volta might not match up so look through all measures.
      for (i = 0; i < staff.measures.length; ++i) {
        staff.measures[i].removeNthEnding(ending);
      }
    });
  }

  static addTextGroup(score: SmoScore, textGroup: SmoTextGroup) {
    score.addTextGroup(textGroup);
  }

  static removeTextGroup(score: SmoScore, textGroup: SmoTextGroup) {
    score.removeTextGroup(textGroup);
  }

  static addMeasureText(score: SmoScore, selection: SmoSelection, measureText: SmoMeasureText) {
    const current = selection.measure.getMeasureText();
    // TODO: should we allow multiples per position
    current.forEach((mod) => {
      selection.measure.removeMeasureText(mod.attrs.id);
    });
    selection.measure.addMeasureText(measureText);
  }

  static removeMeasureText(score: SmoScore, selection: SmoSelection, mt: SmoMeasureText) {
    selection.measure.removeMeasureText(mt.attrs.id);
  }

  static removeRehearsalMark(score: SmoScore, selection: SmoSelection) {
    score.staves.forEach((staff) => {
      staff.removeRehearsalMark(selection.selector.measure);
    });
  }

  static addRehearsalMark(score: SmoScore, selection: SmoSelection, rehearsalMark: SmoRehearsalMark) {
    score.staves.forEach((staff) => {
      const mt = new SmoRehearsalMark(rehearsalMark.serialize());
      // Keep the id on the selected staff's copy so a caller that holds on to 'rehearsalMark' (the
      // properties dialog) can find it again for later edits.  Other staves keep unique ids.
      if (staff.staffId === selection.selector.staff) {
        mt.attrs.id = rehearsalMark.attrs.id;
      }
      staff.addRehearsalMark(selection.selector.measure, mt);
    });
  }

  static addTempo(score: SmoScore, selection: SmoSelection, tempo: SmoTempo) {
    score.staves.forEach((staff) => {
      staff.addTempo(tempo, selection.selector.measure);
    });
  }

  static setMeasureBarline(score: SmoScore, selection: SmoSelection, barline: SmoBarline) {
    const mm = selection.selector.measure;
    let ix = 0;
    score.staves.forEach(() => {
      const s2: SmoSelection | null = SmoSelection.measureSelection(score, ix, mm);
      s2?.measure.setBarline(barline);
      ix += 1;
    });
  }

  static setRepeatSymbol(score: SmoScore, selection: SmoSelection, sym: SmoRepeatSymbol) {
    let ix = 0;
    const mm = selection.selector.measure;
    score.staves.forEach(() => {
      const s2 = SmoSelection.measureSelection(score, ix, mm);
      s2?.measure.setRepeatSymbol(sym);
      ix += 1;
    });
  }

  // ## interval
  // Add a pitch at the specified interval to the chord in the selection.
  static interval(selection: SmoSelection, interval: number) {
    const measure = selection.measure;
    const note = selection.note as SmoNote;
    let pitch: Pitch = {} as Pitch;

    // TODO: figure out which pitch is selected
    pitch = note.pitches[0];
    if (interval > 0) {
      pitch = note.pitches[note.pitches.length - 1];
    }
    pitch = SmoMusic.getIntervalInKey(pitch, measure.keySignature, interval);
    if (pitch) {
      note.pitches.push(pitch);
      note.pitches.sort((x, y) =>
        SmoMusic.smoPitchToInt(x) - SmoMusic.smoPitchToInt(y)
      );
      return true;
    }
    return false;
  }
  static addOrReplaceBracket(modifier: SmoStaffTextBracket, fromSelection: SmoSelection, toSelection: SmoSelection) {
    fromSelection.staff.addTextBracket(modifier);
  }
  static createTextBracket(fromSelection: SmoSelection, toSelection: SmoSelection, text: string) {
  const params: SmoStaffTextBracketParams = SmoStaffTextBracket.defaults;
    params.startSelector = JSON.parse(JSON.stringify(fromSelection.selector));
    params.endSelector = JSON.parse(JSON.stringify(toSelection.selector));
    params.text = text;
    const modifier = new SmoStaffTextBracket(params);
    return modifier;
  }
  static createTextBracketGeneric(fromSelection: SmoSelection, toSelection: SmoSelection) {
    return SmoOperation.createTextBracket(fromSelection, toSelection, "Text");
  }
  static createRitardBracket(fromSelection: SmoSelection, toSelection: SmoSelection) {
    return SmoOperation.createTextBracket(fromSelection, toSelection, SmoStaffTextBracket.RITARD);
  }
  static createAccelerandoBracket(fromSelection: SmoSelection, toSelection: SmoSelection) {
    return SmoOperation.createTextBracket(fromSelection, toSelection, SmoStaffTextBracket.ACCEL);
  }
  static createCrescendoBracket(fromSelection: SmoSelection, toSelection: SmoSelection) {
    return SmoOperation.createTextBracket(fromSelection, toSelection, SmoStaffTextBracket.CRESCENDO);
  }
  static createDimenuendoBracket(fromSelection: SmoSelection, toSelection: SmoSelection) {
    return SmoOperation.createTextBracket(fromSelection, toSelection, SmoStaffTextBracket.DIMENUENDO);
  }
  /**
   * A vibrato line from the first note to the last
   */
  static createVibrato(fromSelection: SmoSelection, toSelection: SmoSelection) {
    const params = SmoVibrato.defaults;
    params.startSelector = JSON.parse(JSON.stringify(fromSelection.selector));
    params.endSelector = JSON.parse(JSON.stringify(toSelection.selector));
    params.startSelector.pitches = [];
    params.endSelector.pitches = [];
    return new SmoVibrato(params);
  }
  static createCrescendo(fromSelection: SmoSelection, toSelection: SmoSelection) {
    const params: SmoStaffHairpinParams = SmoStaffHairpin.defaults;
    params.startSelector = JSON.parse(JSON.stringify(fromSelection.selector));
    params.endSelector = JSON.parse(JSON.stringify(toSelection.selector));
    params.hairpinType = SmoStaffHairpin.types.CRESCENDO;
    const modifier = new SmoStaffHairpin(params);
    return modifier;
  }

  static createDecrescendo(fromSelection: SmoSelection, toSelection: SmoSelection) {
    const params: SmoStaffHairpinParams = SmoStaffHairpin.defaults;
    params.startSelector = JSON.parse(JSON.stringify(fromSelection.selector));
    params.endSelector = JSON.parse(JSON.stringify(toSelection.selector));
    params.hairpinType = SmoStaffHairpin.types.DECRESCENDO;
    const modifier = new SmoStaffHairpin(params);
    return modifier;
  }
  static createTie(fromSelection: SmoSelection, toSelection: SmoSelection) {
    // By default, just tie all the pitches to all the other pitches in order
    const lines = SmoTie.createLines(fromSelection.note as SmoNote, toSelection.note as SmoNote);
    const params: SmoTieParams = SmoTie.defaults;
    params.startSelector = fromSelection.selector;
    params.endSelector = toSelection.selector;
    params.lines = lines;
    const modifier = new SmoTie(params);
    return modifier;
  }

  static getSlurDefaultParameters(selections: SmoSelection[]) {
    const lastIndex = selections.length - 1;
    const note1 = selections[0].note;
    const note2 = selections[lastIndex].note;
    const inners: SmoSelection[] = [];
    let minLine = -1;
    let maxLine = 0;
    if (selections.length > 2) {
      for (var i = 1; i < selections.length - 1; ++i) {
        inners.push(selections[i]);
      }
    }
    if (note1 === null || note2 === null) {
      throw('no note in slur selections');
    }    
  }
  /**
   * Heuristically determine how a slur should be formatted based on the notes.  Determine control points,
   * offset, and alignment
   * 
   * ## Note: Vexflow slurs consider `top` to mean the furthest point from the note head, which could be the top
   * or the bottom of the note.  It also considers yoffset to be negative if inverted is set.  Head means close to the
   * note head.
   * @param score 
   * @param fromSelection 
   * @param toSelection 
   * @returns 
   */
  static getDefaultSlurDirection(score: SmoScore, fromSelector: SmoSelector, toSelector: SmoSelector):SmoSlurParams {
    const params: SmoSlurParams = SmoSlur.defaults;
    const sels = SmoSelector.order(fromSelector, toSelector);
    params.startSelector = JSON.parse(JSON.stringify(sels[0]));
    params.endSelector = JSON.parse(JSON.stringify(sels[1]));
    // A single pitches entry on a slur means a grace note, so don't keep the pitch that happened to be selected
    params.startSelector.pitches = [];
    params.endSelector.pitches = [];
    const fromSelection = SmoSelection.noteFromSelector(score, fromSelector);
    if (!fromSelection) {
      return params;
    }
    // Get all selections within the slur
    const selections = SmoSelection.innerSelections(score, params.startSelector, params.endSelector).filter((ff) => ff.selector.voice === fromSelection.selector.voice);
    const dirs: Record<number, boolean> = {};
    const beamGroups: Record<string, boolean> = {};
    let startDir = SmoNote.flagStates.up;
    let mixed = false;
    let endDir = SmoNote.flagStates.up;
    let firstGap = 0;
    let lastGap = 0;
    if (selections.length < 1) {
      return new SmoSlur(params);
    }
    
    selections.forEach((selection, selectionIx) => {
      const note = selection.note!;
      if (note.beam_group) {
        beamGroups[note.beam_group.id] = true;
      } else {
        beamGroups[note.attrs.id] = true;
      }
      // Find the gap between the first and second note, and also between last 2.  If they are far apart,
      // increase the control points so the slurs don't run into the notes
      if (selectionIx === 1) {
        const lastNote = selections[0].note!;
        firstGap = Math.abs(SmoMusic.pitchToStaffLine(note.clef as Clef, note.pitches[0]) - 
          SmoMusic.pitchToStaffLine(lastNote.clef as Clef, lastNote.pitches[0]));
      }
      if (selectionIx === selections.length - 2 && selections.length > 2) {
        const nextNote = selections[selectionIx + 1].note!;
        lastGap = Math.abs(SmoMusic.pitchToStaffLine(note.clef as Clef, note.pitches[0]) - 
          SmoMusic.pitchToStaffLine(nextNote.clef as Clef, nextNote.pitches[0]));
      }
      const fstate = SmoMusic.flagStateFromNote(note.clef as Clef, note);
      // Keep track of the number of stem directions, so we can determine if the flags are mixed direction
      // the rules are a little different for mixed - we always try to put the slur on (the real) top of the staff.
      dirs[fstate] = true;
      if (selectionIx === 0) {
        startDir = fstate;
      }
      if (selectionIx === selections.length - 1) {
        endDir = fstate;
      }
    });
    params.orientation = SmoSlur.orientations.AUTO;
    params.position = SmoSlur.positions.AUTO;
    params.position_end = SmoSlur.positions.AUTO;
    mixed = Object.keys(dirs).length > 1;
    // If the notes are beamed together, we assume the beams point in the same direction
    if (mixed) {
      // special case: slur 2 notes, note heads close, connect the note heads
      // to keep a flat arc
      if (selections.length === 2 && firstGap < 3) {
        params.xOffset = 5;
      } else {
        if (firstGap >= 3 || lastGap >= 3) {
          params.cp1y = 45;
          params.cp2y = 45;
        }
      }
    } else {
      if (firstGap >= 2 || lastGap >= 2) {
        params.cp1y = 45;
        params.cp2y = 45;
        params.yOffset += 10;
      } else {
        params.yOffset += 10;
      }      
    }
    if (selections.length === 2) {
      params.xOffset = 0;
    }
    return params;
  }
  static createSlur(score: SmoScore, fromSelection: SmoSelection, toSelection: SmoSelection): SmoSlur {
    const params = SmoOperation.getDefaultSlurDirection(score, fromSelection.selector, toSelection.selector);
    const modifier: SmoSlur = new SmoSlur(params);
    return modifier;
  }
  static addStaff(score: SmoScore, parameters: SmoSystemStaffParams): SmoSystemStaff {
    return score.addStaff(parameters);
  }
  /**
   * Create a part with one or two staves.  The part goes at the requested location, but never
   * inside an existing part with more than one staff.  Staves below it move down, and anything
   * that refers to them moves too.  The new part keeps its text groups (preserveTextGroups), which
   * is not the default for a part.
   * @param score the full score
   * @param params where to put the part and what it is called
   * @returns the index of the first new staff
   */
  static addPart(score: SmoScore, params: AddPartParams): number {
    const index = score.resolveNewPartIndex(params.location);
    const lastMeasure = score.staves[0].measures.length - 1;
    const typedName = (params.name ?? '').trim();
    const partName = typedName.length > 0 ? typedName : params.instrumentLabel;
    const abbreviation = (params.abbreviation ?? '').trim();
    const stavesInPart = params.twoStaves ? 2 : 1;
    const newStaves: SmoSystemStaff[] = [];
    for (let ix = 0; ix < stavesInPart; ++ix) {
      const instrument = new SmoInstrument(params.instrument);
      if (ix === 1) {
        instrument.clef = params.instrument.clef === 'treble' ? 'bass' : 'treble';
      }
      // the selectors are shared with the instrument we copied, and with the other new staff
      instrument.startSelector = JSON.parse(JSON.stringify(params.instrument.startSelector));
      instrument.endSelector = JSON.parse(JSON.stringify(params.instrument.endSelector));
      instrument.startSelector.measure = 0;
      instrument.endSelector.measure = lastMeasure;
      const partInfo = new SmoPartInfo(SmoPartInfo.defaults);
      partInfo.partName = partName;
      partInfo.partAbbreviation = abbreviation;
      partInfo.preserveTextGroups = true;
      partInfo.stavesBefore = ix;
      partInfo.stavesAfter = stavesInPart - ix - 1;
      const staffParams: SmoSystemStaffParams = SmoSystemStaff.defaults;
      staffParams.staffId = index + ix;
      staffParams.measureInstrumentMap[0] = instrument;
      staffParams.partInfo = partInfo;
      newStaves.push(score.addStaff(staffParams));
    }
    newStaves.forEach((staff) => {
      staff.updateInstrumentOffsets();
    });
    score.setNoteInstrumentProperties();
    // As for any added staff, group the new staves with the staff above them, so they are justified
    // and bracketed together.  A group that already spans the new staff has grown to hold it.
    for (let ix = 0; ix < stavesInPart; ++ix) {
      const staffId = index + ix;
      if (staffId > 0) {
        const selection = SmoSelection.measureSelection(score, staffId - 1, 0);
        const grp = selection ? score.getSystemGroupForStaff(selection) : undefined;
        if (grp) {
          grp.endSelector.staff = Math.max(grp.endSelector.staff, staffId);
        } else {
          const newGroup = new SmoSystemGroup(SmoSystemGroup.defaults);
          newGroup.startSelector.staff = staffId - 1;
          newGroup.endSelector.staff = staffId;
          score.systemGroups.push(newGroup);
        }
      }
    }
    return index;
  }
  static removeStaff(score: SmoScore, index: number) {
    score.removeStaff(index);
  }

  static transposeChords(smoNote: SmoNote, offset: number, key: string) {
    const chords = smoNote.getModifiers('SmoLyric');
    chords.forEach((ll) => {
      const lyric = ll as SmoLyric;
      if (lyric.parser === SmoLyric.parsers.chord) {
        const tx = lyric.getText();
        // Look for something that looks like a key name
        if (tx.length >= 1 && (tx[0].toUpperCase() >= 'A'
          && tx[0].toUpperCase() <= 'G')) {
          // toffset is 2 if the key has b or # in it
          let toffset = 1;
          let newText = tx[0];
          if (tx.length > 0 && tx[1] === 'b' || tx[1] === '#') {
            newText += tx[1];
            toffset = 2;
          }
          // Transpose the key, as if it were a key signature (octave has no meaning)
          let nkey = SmoMusic.smoIntToPitch(SmoMusic.smoPitchToInt(
            SmoMusic.pitchKeyToPitch(SmoMusic.vexToSmoKey(newText))) + offset);
          nkey = JSON.parse(JSON.stringify(SmoMusic.getEnharmonicInKey(nkey, key)));
          newText = nkey.letter.toUpperCase();

          // new key may have different length, e.g. Bb to B natural
          if (nkey.accidental !== 'n') {
            newText += nkey.accidental;
          }
          newText += tx.substr(toffset, tx.length - toffset);
          lyric.setText(newText);
        }
      }
    });
  }
  /**
   * Compute new map based on current instrument selections, adjusting existing instruments as required
   * @param instrument
   * @param selections
   */
  static changeInstrument(instrument: SmoInstrument, score: SmoScore, selections: SmoSelection[]) {
    selections[0].staff.consolidateInstruments();
    const measureSel = SmoSelection.getMeasureList(selections);
    const measureIndex = measureSel[0].selector.measure;
    const measureEnd = measureIndex + (measureSel.length - 1);
    instrument.startSelector = JSON.parse(JSON.stringify(measureSel[0].selector));
    instrument.endSelector = JSON.parse(JSON.stringify(measureSel[measureSel.length - 1].selector));
    const instMap: Record<number, SmoInstrument> = {};
    const staffArray: SmoInstrumentMeasure[] = SmoSystemStaff.getStaffInstrumentArray(measureSel[0].staff.measureInstrumentMap);
    instMap[measureIndex] = instrument;
    staffArray.forEach((ar) => {
      if (ar.instrument.endSelector.measure < measureIndex || ar.instrument.startSelector.measure > measureEnd) {
        // No overlap, juse use the original instrument
        instMap[ar.instrument.startSelector.measure] = new SmoInstrument(ar.instrument);
      } else if (ar.instrument.startSelector.measure < measureIndex) {
        // overlap on left
        const split1 = new SmoInstrument(ar.instrument);
        split1.startSelector.measure = ar.instrument.startSelector.measure;
        instMap[split1.startSelector.measure] = split1;
        split1.endSelector.measure = measureIndex - 1;
        if (ar.instrument.endSelector.measure > measureEnd) {
          // overlap on left and right
          const split2 = new SmoInstrument(ar.instrument);
          split2.startSelector.measure = measureEnd + 1;
          split2.endSelector.measure = ar.instrument.endSelector.measure;
          instMap[split2.startSelector.measure] = split2;
        }
      } else if (ar.instrument.endSelector.measure > measureEnd) {
        // overlap on right only
        const split1 = new SmoInstrument(ar.instrument);
        split1.startSelector.measure = measureEnd + 1;
        instMap[split1.startSelector.measure] = split1;
      }
    });
    selections[0].staff.measureInstrumentMap = instMap;
    // Don't update transpositions if everything is in concert key.
    if (!score.preferences.transposingScore){
      selections[0].staff.updateInstrumentOffsets();
    }
    score.setNoteInstrumentProperties();
  }
  /**
   * Group runs of empty measures into multimeasure rests, for parts that show them.  A landmark splits a run:
   * a start landmark (rehearsal mark, key, time or tempo change, Segno, Coda, instrument change, repeat
   * or double barline at the start of the measure) ends the rest before its measure and that measure
   * starts the next rest; an end landmark (D.S., D.C., To Coda, Fine, repeat or double barline at the end of
   * the measure) ends the rest after its measure.  Measures under a volta ending are never grouped.
   * The result is recorded in each measure's svg record: the first measure of a rest has its length, end
   * barline and end symbol, the others are hidden; every other measure is reset.
   * @param score the score being displayed
   */
  static computeMultipartRest(score: SmoScore) {
    const measureCount = score.staves[0].measures.length;
    if (score.staves[0].partInfo.expandMultimeasureRests === true) {
      return;
    }
    const isRestMeasure = (m: number) => {
      return score.staves[0].measures[m].format.forceRest || score.staves.every((staff) => staff.isRest(m));
    };
    const reset = (m: number, hide: boolean) => {
      score.staves.forEach((staff) => {
        const svg = staff.measures[m].svg;
        svg.multimeasureLength = 0;
        svg.multimeasureEndBarline = SmoBarline.barlines.singleBar;
        svg.multimeasureEndSymbol = null;
        svg.hideMultimeasure = hide;
      });
    };
    let i = 0;
    while (i < measureCount) {
      if (score.isMultimeasureBlocked(i) || !isRestMeasure(i)) {
        reset(i, false);
        i += 1;
        continue;
      }
      // measure i starts a block; it may carry start landmarks.  An end landmark closes the block.
      let j = i + 1;
      let closed = score.isMultimeasureEndLandmark(i);
      while (!closed && j < measureCount && isRestMeasure(j) && !score.isMultimeasureBlocked(j)
        && !score.staves[0].measures[j].format.restBreak && !score.isMultimeasureStartLandmark(j)) {
        closed = score.isMultimeasureEndLandmark(j);
        j += 1;
      }
      if (j - i >= 2) {
        const last = j - 1;
        reset(i, false);
        score.staves.forEach((staff) => {
          const svg = staff.measures[i].svg;
          svg.multimeasureLength = j - i;
          svg.multimeasureEndBarline = staff.measures[last].getEndBarline().barline;
          const symbol = staff.measures[last].getRepeatSymbol();
          svg.multimeasureEndSymbol = (symbol && SmoScore.isEndRepeatSymbol(symbol.symbol)) ? symbol : null;
        });
        for (let k = i + 1; k < j; ++k) {
          reset(k, true);
        }
      } else {
        reset(i, false);
      }
      i = j;
    }
  }
}

