// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
// ## Description:
// This file calls the vexflow routines that actually render a
// measure of music.  If multiple measures are justified in a
// column, the rendering is deferred until all the measures have been
// preformatted.
import { SmoNote } from '../../smo/data/note';
import { SmoMusic } from '../../smo/data/music';
import { layoutDebug } from '../sui/layoutDebug';
import { SmoRepeatSymbol, SmoMeasureText, SmoBarline, SmoMeasureModifierBase } from '../../smo/data/measureModifiers';
import { SourceSerifProFont } from '../../styles/font_metrics/ssp-serif-metrics';
import { SmoOrnament, SmoDynamicText, 
  SmoNoteModifierBase, SmoTabNote } from '../../smo/data/noteModifiers';
import { SmoSelection } from '../../smo/xform/selections';
import { SmoMeasure, MeasureTickmaps } from '../../smo/data/measure';
import { SvgHelpers } from '../sui/svgHelpers';
import { lineClass } from '../sui/layoutSnapshot';
import { Clef, IsClef, ElementLike, Pitch, SvgBox } from '../../smo/data/common';
import { SvgPage } from '../sui/svgPageMap';
import { SmoTabStave, SmoTabTie } from '../../smo/data/staffModifiers';
import { toVexBarlineType, vexBarlineType, vexBarlinePosition, toVexBarlinePosition, toVexSymbol,
  toVexTextJustification, toVexTextPosition, getVexChordBlocks, toVexStemDirection,
  VexTabNotePositions, toVexRepeatBracket } from './smoAdapter';
import { VexFlow, Stave,StemmableNote, Note, Beam, Tuplet, Voice,
  Formatter, Accidental, Annotation, StaveNoteStruct, StaveText, StaveModifier,
  createStaveText, renderDynamics, applyStemDirection,
  getVexNoteParameters, defaultNoteScale, defaultCueScale, getVexTuplets,
  createStave, createVoice, getOrnamentGlyph, getSlashGlyph, getRepeatBar, getMultimeasureRest,
  createTextNote, createStaveNote, TabStave, createTabStave, TabNotePosition, TabNoteStruct,
  CreateVexNoteParams, TabNote, PedalMarking, vexBox, unionBoxes, setDrawnBy, StaveSection
   } from '../../common/vex';

import { VxMeasureIf, VexNoteModifierIf, VxNote } from './vxNote';
import { SmoTuplet } from '../../smo/data/tuplet';
import { vexGlyph } from './glyphDimensions';
const VF = VexFlow;

declare var $: any;
// const VF = eval('Vex.Flow');

/**
 * This is the interface for VexFlow library that actually does the engraving.
 * @category SuiRender
 */
export class VxMeasure implements VxMeasureIf {
  context: SvgPage;
  printing: boolean;
  selection: SmoSelection;
  softmax: number;
  smoMeasure: SmoMeasure;
  smoTabStave?: SmoTabStave;
  tabStave?: TabStave;
  rendered: boolean = false;
  firstInColumn: boolean = false;
  noteToVexMap: Record<string, Note> = {};
  /** the tab note drawn for each note, by note id, when the measure has a tab stave */
  noteToTabMap: Record<string, StemmableNote> = {};
  /** how faint a music stave hidden above a tab stave is drawn on screen */
  static readonly hiddenStaveOpacity = '0.3';
  beamToVexMap: Record<string, Beam> = {};
  tupletToVexMap: Record<string, Tuplet> = {};
  multimeasureRest: any | null = null;
  vexNotes: Note[] = [];
  vexBeamGroups: Beam[] = [];
  vexTuplets: Tuplet[] = [];
  tickmapObject: MeasureTickmaps | null = null;
  stave: Stave | null = null; // vex stave
  voiceNotes: Note[] = []; // notes for current voice, as rendering
  tabNotes: Note[] = [];
  voiceAr: Voice[] = [];
  tabVoice: Voice | null = null;
  formatter: Formatter | null = null;
  /**
   * The part is set to show as cues in the score (partInfo.cueInScore, for a solo part shown above
   * its accompaniment), so every note in the measure is drawn as a cue note.  Never set in a part view.
   */
  allCues: boolean = false;
  modifiersToBox: SmoNoteModifierBase[] = [];
  collisionMap: Record<number, SmoNote[]> = {};
  dbgLeftX: number = 0;
  dbgWidth: number = 0;
  hideAccidentals: boolean = false;
  tiedOverPitches: Pitch[] = [];
  debug: layoutDebug;

  constructor(context: SvgPage, selection: SmoSelection, 
    printing: boolean, softmax: number, tiedOverPitches: Pitch[]) {
    this.context = context;
    this.rendered = false;
    this.selection = selection;
    this.debug = context.debug;
    this.smoMeasure = this.selection.measure;
    this.printing = printing;
    const instrument = selection.staff.getStaffInstrument(selection.selector.measure);
    if (instrument.isPercussion && instrument.usePercussionNoteheads) {
      this.hideAccidentals = true;
    }
    this.allCues = selection.staff.partInfo.displayCues;
    this.tupletToVexMap = {};
    this.vexNotes = [];
    this.vexBeamGroups = [];
    this.vexBeamGroups = [];
    this.beamToVexMap = {};
    this.softmax = softmax;
    this.smoTabStave = selection.staff.getTabStaveForMeasure(selection.selector);
    this.tiedOverPitches = tiedOverPitches;
  }

  static get fillStyle() {
    return '#000';
  }
  setFirstInColumn(val: boolean) {
    this.firstInColumn = val;
  }
  // Treat a rest like a whole rest if there is only a single rest in the measure
  // and the measure length is not a pickup
  isWholeRest() {
    return (this.smoMeasure.voices.length === 1 &&
      this.smoMeasure.voices[0].notes.length === 1 &&
      this.smoMeasure.voices[0].notes[0].isRest() &&
      this.smoMeasure.getMaxTicksVoice() > 4096
      );
  }
  createCollisionTickmap() {
    let i = 0;
    let j = 0;
    if (!this.tickmapObject) {
      return;
    }
    for (i = 0; i < this.smoMeasure.voices.length; ++i) {
      const tm = this.tickmapObject.tickmaps[i];
      for (j = 0; j < tm.durationMap.length; ++j) {
        if (typeof(this.collisionMap[tm.durationMap[j]]) === 'undefined') {
          this.collisionMap[tm.durationMap[j]] = [];
        }
        this.collisionMap[tm.durationMap[j]].push(this.smoMeasure.voices[i].notes[j]);
      }
    }
  }
  isCollision(voiceIx: number, tickIx: number): boolean {
    let i = 0;
    let j = 0;
    let k = 0;
    let staffLines: number[] = [];
    if (!this.tickmapObject) {
      return false;
    }
    const tick = this.tickmapObject.tickmaps[voiceIx].durationMap[tickIx];
    // Just one note, no collision
    if (this.collisionMap[tick].length < 2) {
      return false;
    }
    for (i = 0; i < this.collisionMap[tick].length; ++i) {
      const note = this.collisionMap[tick][i];
      for (j = 0; j < note.pitches.length; ++j) {
        const clef: Clef = IsClef(note.clef) ? note.clef : 'treble';
        const pitch = note.pitches[j];
        const curLine = SmoMusic.pitchToStaffLine(clef, pitch);
        for (k = 0;k < staffLines.length; ++k) {
          if (Math.abs(curLine - staffLines[k]) < 1) {
            return true;
          }
        }
        staffLines.push(curLine);
      }
    }
    return false;
  }

  /**
   * convert a smoNote into a vxNote so it can be rasterized
   * @param smoNote 
   * @param tickIndex - used to calculate accidental
   * @param voiceIx 
   * @returns 
   */
  createVexNote(smoNote: SmoNote, tickIndex: number, voiceIx: number) {
    let vexNote: Note | null = null;
    let smoTabNote: SmoTabNote | null = null;
    let timestamp = new Date().valueOf();
    const stemTicks = SmoMusic.ticksToDuration[smoNote.stemTicks];
    let tabNote: StemmableNote | null = null;
    const noteHead = smoNote.isRest() ? 'r' : smoNote.noteHead;
    const isCue = smoNote.isCue || this.allCues;
    const keys = SmoMusic.smoPitchesToVexKeys(smoNote.pitches, 0, noteHead);
    const smoNoteParams = {
      isTuplet: smoNote.isTuplet,
      measureIndex: this.smoMeasure.measureNumber.measureIndex,
      clef: smoNote.clef,
      stemTicks,
      keys,
      noteType: smoNote.noteType,
      isCue
    };
    const { noteParams, duration } = getVexNoteParameters(smoNoteParams);
    if (this.tabStave && this.smoTabStave) {
      smoTabNote = this.smoTabStave.getTabNoteFromNote(smoNote, this.smoMeasure.transposeIndex);
      if (smoTabNote) {
        const positions: TabNotePosition[] = VexTabNotePositions(this.smoTabStave, smoTabNote, smoNote);
        if (positions.length) {
          if (!smoNote.isRest()) {
            tabNote = new VF.TabNote({ positions, duration: duration });
            if (this.smoTabStave.showStems) {
              tabNote.renderOptions.drawStem = true;
              tabNote.renderOptions.drawDots = true;
              tabNote.renderOptions.drawStemThroughStave = smoTabNote.flagThrough;
            }
          } else {
            tabNote = createStaveNote(noteParams);
          }
        }
      }
    }
    if (smoNote.noteType === '/') {
      // vexNote = new VF.GlyphNote('\uE504', { duration });
      vexNote = getSlashGlyph();
      smoNote.renderId = 'vf-' + vexNote.getAttribute('id'); // where does 'vf' come from?
    } else {
      const smoVexStemParams = {
        voiceCount: this.smoMeasure.voices.length,
        voiceIx,
        isAuto: smoNote.flagState === SmoNote.flagStates.auto,
        isUp: smoNote.flagState === SmoNote.flagStates.up
      }
      applyStemDirection(smoVexStemParams, noteParams);
      if (smoTabNote && tabNote) {
        tabNote.setStemDirection(noteParams.stemDirection);
      }
      this.debug.setTimestamp(layoutDebug.codeRegions.PREFORMATA, new Date().valueOf() - timestamp);
      timestamp = new Date().valueOf();
      vexNote = createStaveNote(noteParams, isCue);
      if (voiceIx > 0 && this.isCollision(voiceIx, tickIndex)) {
        vexNote.setXShift(-10);
      }
      if (this.isWholeRest()) {
        noteParams.duration = 'wr';
        vexNote = createStaveNote(noteParams, isCue);
        vexNote.setCenterAlignment(true);
      }
      this.debug.setTimestamp(layoutDebug.codeRegions.PREFORMATB, new Date().valueOf() - timestamp);
      timestamp = new Date().valueOf();
      if (smoNote.fillStyle && !this.printing) {
        vexNote.setStyle({ fillStyle: smoNote.fillStyle });
      } else if (voiceIx > 0 && !this.printing) {
        const voiceFill = ['#115511','#555511','#883344']
        vexNote.setStyle({ fillStyle: voiceFill[voiceIx - 1] });
      } else if (smoNote.isHidden() && this.printing) {
        vexNote.setStyle({ fillStyle: "#ffffff00" });
      }
      smoNote.renderId = 'vf-' + vexNote.getAttribute('id'); // where does 'vf' come from?
      if (this.stave) {
        vexNote.setStave(this.stave);
      }
    }
    smoNote.vexNote = vexNote;
    const tiedOverPitches = tickIndex === 0 ? this.tiedOverPitches : [];
    const noteData: VexNoteModifierIf = {
      smoMeasure: this.smoMeasure,
      vxMeasure: this,
      smoNote: smoNote,
      staveNote: vexNote,
      voiceIndex: voiceIx,
      tiedOverPitches,
      tickIndex: tickIndex,
      hideAccidentals: this.hideAccidentals
    }
    if (tabNote) {
      noteData.tabNote = tabNote;
      noteData.tapStart = this.selection.staff.modifiers.some((mod) => mod.ctor === 'SmoTabTie' && (mod as SmoTabTie).isTap &&
        mod.startSelector.measure === this.smoMeasure.measureNumber.measureIndex &&
        mod.startSelector.voice === voiceIx && mod.startSelector.tick === tickIndex);
      this.tabNotes.push(tabNote);
      this.noteToTabMap[smoNote.attrs.id] = tabNote;
    }
    const modObj = new VxNote(noteData);
    modObj.addModifiers();
    this.debug.setTimestamp(layoutDebug.codeRegions.PREFORMATC, new Date().valueOf() - timestamp);

    return modObj;
  }

  renderDynamicsForNote(smoNote: SmoNote, textObj: SmoDynamicText) {
    var x = this.noteToVexMap[smoNote.attrs.id].getAbsoluteX() + textObj.xOffset;
    // the -3 is copied from vexflow textDynamics
    var y = this.stave!.getYForLine(textObj.yOffsetLine - 3) + textObj.yOffsetPixels;
    let maxh = 0;
    const minx = x;
    var group: ElementLike = this.context.getContext().openGroup();
    group.classList.add(textObj.attrs.id + '-' + smoNote.attrs.id);
    group.classList.add(textObj.attrs.id);
    // const duration = SmoMusic.closestVexDuration(smoNote.tickCount);
    for (var i = 0; i < textObj.text.length; i += 1 ) {
      const ch = textObj.text[i];
      const { width , height } = renderDynamics(this.context.getContext(), VF.TextDynamics.GLYPHS[ch],
        textObj.fontSize, x, y);
      if (ch === 'f') {
        x += width * 0.6;
      } else {
        x += width;
      }
      maxh = Math.max(height, maxh);      
    }
    textObj.logicalBox = SvgHelpers.boxPoints(minx, y + this.context.box.y, x - minx, maxh);
    // Smoosic draws the dynamic, so its box is the one worked out here (specs/053-vexflow-5)
    setDrawnBy(textObj, [{ box: textObj.logicalBox }]);
    textObj.element = group;
    this.modifiersToBox.push(textObj);
    this.context.getContext().closeGroup();
  }

  renderDynamicsForMeasure() {
    this.smoMeasure.voices.forEach((voice) => {
      voice.notes.forEach((smoNote) => {
        const mods = smoNote.textModifiers.filter((mod) =>
          mod.attrs.type === 'SmoDynamicText'
        );
        mods.forEach((btm) => {
          const tm = btm as SmoDynamicText;
          this.renderDynamicsForNote(smoNote, tm);
        });
      });
    });
  }
  createRepeatSymbol() {
    this.voiceNotes = [];
    // const vexNote = new VF.GlyphNote('\uE500', { duration: 'w' }, { line: 2 });
    const vexNote = getRepeatBar();
    vexNote.setCenterAlignment(true);
    this.vexNotes.push(vexNote);
    this.voiceNotes.push(vexNote);
  }
  /**
   * create an a array of VF.StaveNote objects to render the active voice.
   * @param voiceIx 
   */
  createVexNotes(voiceIx: number) {
    let i = 0;
    this.voiceNotes = [];
    const voice = this.smoMeasure.voices[voiceIx];
    let clefNoteAdded = false;

    for (i = 0;
      i < voice.notes.length; ++i) {
      const smoNote = voice.notes[i];
      const textNotes = smoNote.getTextOrnaments();
      const vexNote = this.createVexNote(smoNote, i, voiceIx);
      this.noteToVexMap[smoNote.attrs.id] = vexNote.noteData.staveNote;
      this.vexNotes.push(vexNote.noteData.staveNote);

      if (vexNote.noteData.smoNote.clefNote && !clefNoteAdded) {
        const cf = new VF.ClefNote(vexNote.noteData.smoNote.clefNote.clef, 'small');
        this.voiceNotes.push(cf);
        clefNoteAdded = true; // ignore 2nd in a measure
      }
      this.voiceNotes.push(vexNote.noteData.staveNote);
      textNotes.forEach((tn) => {
        this.voiceNotes.push(createTextNote(SmoOrnament.textNoteOrnaments[tn.ornament]));
      });
      if (isNaN(smoNote.ticks.numerator) || isNaN(smoNote.ticks.denominator)
        || isNaN(smoNote.ticks.remainder)) {
        throw ('vxMeasure: NaN in ticks');
      }
    }
  }

  /**
   * Group the notes for beaming and create Vex beam objects
   * @param vix - voice index
   * @returns 
   */
  createVexBeamGroups(vix: number) {
    let keyNoteIx = -1;
    let i = 0;
    let j = 0;
    let stemDirection = VF.Stem.DOWN;
    for (i = 0; i < this.smoMeasure.beamGroups.length; ++i) {
      const bg = this.smoMeasure.beamGroups[i];
      if (bg.voice !== vix) {
        continue;
      }
      const vexNotes: StemmableNote[] = [];
      keyNoteIx = bg.notes.findIndex((nn) => nn.noteType === 'n');

      // Fix stem bug: key off first non-rest note.
      keyNoteIx = (keyNoteIx >= 0) ? keyNoteIx : 0;
      for (j = 0; j < bg.notes.length; ++j) {
        const note = bg.notes[j];
        if (note.noteType === '/') {
          continue;
        }
        const vexNote = this.noteToVexMap[note.attrs.id];
        // some type of redraw condition?
        if (!(vexNote instanceof VF.StaveNote || vexNote instanceof VF.GraceNote)) {
          return;
        }
        if (note.tickCount >= 4096 || vexNote.getIntrinsicTicks() >= 4096) {
          console.warn('bad length in beam group');
          return;
        }
        if (keyNoteIx === j) {
          stemDirection = note.flagState === SmoNote.flagStates.auto ?
            vexNote.getStemDirection() : toVexStemDirection(note);
        }
        vexNote.setStemDirection(stemDirection);
        vexNotes.push(vexNote);  
      }
      const vexBeam = new VF.Beam(vexNotes);
      vexBeam.breakSecondaryAt(bg.secondaryBeamBreaks);
      this.beamToVexMap[bg.attrs.id] = vexBeam;
      this.vexBeamGroups.push(vexBeam);
    }
  }

  createVexTuplets(vix: number) {
    this.vexTuplets = [];
    this.tupletToVexMap = {};
    for (let i = 0; i < this.smoMeasure.tupletTrees.length; ++i) {
      const tupletTree = this.smoMeasure.tupletTrees[i];
      if (tupletTree.voice !== vix) {
        continue;
      }
      const traverseTupletTree = ( parentTuplet: SmoTuplet): void => {
        const vexNotes: Note[] = [];
        for (let smoNote of this.smoMeasure.tupletNotes(parentTuplet)) {
          vexNotes.push(this.noteToVexMap[smoNote.attrs.id]);
        }
        // If the tuplet has been deleted, the measure might not be updated.
        if (vexNotes.length < 2) {
          return;
        }
        const location = this.smoMeasure.getStemDirectionForTuplet(parentTuplet) === SmoNote.flagStates.up ?
          VF.Tuplet.LOCATION_TOP : VF.Tuplet.LOCATION_BOTTOM;
        const smoTupletParams = {
          vexNotes,
          numNotes: parentTuplet.numNotes,
          notesOccupied: parentTuplet.notesOccupied,
          ratioed: parentTuplet.ratioed,
          bracketed: parentTuplet.bracketed,
          location
        }
        const vexTuplet = getVexTuplets(smoTupletParams);

        this.tupletToVexMap[parentTuplet.attrs.id] = vexTuplet;
        this.vexTuplets.push(vexTuplet);
        for (let i = 0; i < parentTuplet.childrenTuplets.length; i++) {
          const tuplet = parentTuplet.childrenTuplets[i];
          traverseTupletTree(tuplet);
        }
      }
      traverseTupletTree(tupletTree.tuplet);
    }
  }

  /**
   * create the modifiers for the stave itself, bar lines etc.
   */
  createMeasureModifiers() {
    const sb = this.smoMeasure.getStartBarline();
    const eb = this.smoMeasure.getEndBarline();
    const sym = this.smoMeasure.getRepeatSymbol();
    if (!this.stave) {
      return;
    }

    // don't create a begin bar for any but the 1st measure.
    if (this.smoMeasure.measureNumber.systemIndex !== 0 && sb.barline === SmoBarline.barlines.singleBar
      && this.smoMeasure.format.padLeft === 0) {
      this.stave.setBegBarType(VF.Barline.type.NONE);
    } else {
      this.stave.setBegBarType(toVexBarlineType(sb), toVexRepeatBracket(sb.repeatBracket));
    }
    if (this.smoMeasure.svg.multimeasureLength > 0 && !this.smoMeasure.svg.hideMultimeasure) {
      this.stave.setEndBarType(vexBarlineType[this.smoMeasure.svg.multimeasureEndBarline], toVexRepeatBracket(sb.repeatBracket));
    } else if (eb.barline !== SmoBarline.barlines.singleBar) {
      this.stave.setEndBarType(toVexBarlineType(eb), toVexRepeatBracket(eb.repeatBracket));
    }
    if (sym && sym.symbol !== SmoRepeatSymbol.symbols.None && this.firstInColumn) {
      let yOff = sym.yOffset;
      if (this.smoMeasure.getRehearsalMark()) {
        yOff -= 30;
      }
      const rep = new VF.Repetition(toVexSymbol(sym), sym.xOffset + this.smoMeasure.staffX, yOff);
      this.stave.getModifiers().push(rep);
    }
    // A multimeasure rest ends at its last measure, which is hidden, so its D.S., D.C., To Coda or Fine
    // symbol is carried here and drawn over the rest.
    const endSym = this.smoMeasure.svg.multimeasureEndSymbol;
    if (endSym && endSym.symbol !== SmoRepeatSymbol.symbols.None && this.smoMeasure.svg.multimeasureLength > 0 && this.firstInColumn) {
      let yOff = endSym.yOffset;
      if (this.smoMeasure.getRehearsalMark()) {
        yOff -= 30;
      }
      const rep = new VF.Repetition(toVexSymbol(endSym), endSym.xOffset + this.smoMeasure.staffX, yOff);
      this.stave.getModifiers().push(rep);
    }
    const tms = this.smoMeasure.getMeasureText();
    // TODO: set font
    tms.forEach((tmb: SmoMeasureModifierBase) => {
      const tm = tmb as SmoMeasureText;
      const offset = tm.position === SmoMeasureText.positions.left ? this.smoMeasure.format.padLeft : 0;
      const staveText = createStaveText(tm.text, toVexTextPosition(tm), 
      {
        shiftX: tm.adjustX + offset, shiftY: tm.adjustY, justification: toVexTextJustification(tm)
      }
      );
      // the measure text's own font.  (The stave's last modifier isn't always this text in VexFlow 5,
      // so the font is set on the text itself, before it's added.)
      staveText.setFont(tm.fontInfo);
      this.stave?.addModifier(staveText);
    });
    if (this.smoMeasure.svg.rowInSystem === 0) {
      const rmText = this.smoMeasure.getRehearsalMarkText();
      if (rmText !== undefined) {
        this.stave.setSection(rmText, 0);
      }
    }

    const tempo = this.smoMeasure.getTempo();
    if (tempo && this.smoMeasure.svg.forceTempo) {
      this.stave.setTempo(tempo.toVexTempo(), -1 * tempo.yOffset);
      const vexTempo = this.stave.getModifiers().find((mod: StaveModifier) => mod.getAttribute('type') === 'StaveTempo');
      if (vexTempo) {
        vexTempo.setFont({ family: SourceSerifProFont.fontFamily, size: 13, weight: 'bold' });
      }
    }
  }

  /**
   * Create all Vex notes and modifiers.  We defer the format and rendering so
   * we can align across multiple staves
   */
  preFormat() {
    var j = 0;
    if (this.smoMeasure.svg.element !== null) {
      this.smoMeasure.svg.element.remove();
      this.smoMeasure.svg.element = null;
      if (this.smoMeasure.svg.tabElement) {
        this.smoMeasure.svg.tabElement.remove();
        this.smoMeasure.svg.tabElement = undefined;
      }
    }
    if (this.smoMeasure.svg.hideEmptyMeasure) {
      return;
    }
    // Note: need to do this to get it into VEX KS format
    const startX = this.context.box.x;
    const staffX = (this.smoMeasure.staffX - startX) + this.smoMeasure.format.padLeft;
    const staffY = this.smoMeasure.staffY - this.context.box.y;
    const key = SmoMusic.vexKeySignatureTranspose(this.smoMeasure.keySignature, 0);
    const canceledKey = SmoMusic.vexKeySignatureTranspose(this.smoMeasure.canceledKeySignature, 0);
    const smoVexStaveParams = {
      x: staffX,
      y: staffY,
      padLeft: this.smoMeasure.format.padLeft,
      id: this.smoMeasure.id,
      staffY: this.smoMeasure.staffY,
      staffWidth: this.smoMeasure.staffWidth,
      forceClef: this.smoMeasure.svg.forceClef,
      clef: this.smoMeasure.clef,
      forceKey: this.smoMeasure.svg.forceKeySignature,
      key,
      canceledKey,
      startX: this.smoMeasure.svg.maxColumnStartX,
      adjX: this.smoMeasure.svg.adjX,
      lines: this.smoMeasure.lines
    }
    this.stave = createStave(smoVexStaveParams);
    if (this.smoMeasure.svg.forceTimeSignature) {
      const ts = this.smoMeasure.timeSignature;
      
      if (this.smoMeasure.timeSignature.useSymbol && ts.actualBeats === 4 && ts.beatDuration === 4) {
        this.stave.addTimeSignature('C');
      } else if (this.smoMeasure.timeSignature.useSymbol && ts.actualBeats === 2 && ts.beatDuration === 4) {
        this.stave.addTimeSignature('C|');
      } else  {
        let tsString = this.smoMeasure.timeSignature.displayString.length ? this.smoMeasure.timeSignature.displayString : ts.timeSignature;
        const tsStrings = tsString.split('+');  
        for (let i = 0; i < tsStrings.length; i++) {
          const tsString = tsStrings[i].trim();
          if (tsString.length) {
            this.stave.addTimeSignature(tsStrings[i].trim());
          }
        }
      }
    }
    // Connect it to the rendering context and draw!
    this.stave.setContext(this.context.getContext());
    if (this.smoTabStave && this.smoMeasure.svg.tabStaveBox?.width) {
      // Place the stave from a copy.  The measure keeps the box the formatter gave it, in score
      // coordinates, so it can be drawn again without a new layout.
      const tab = this.smoMeasure.svg.tabStaveBox;
      const box = { x: staffX - this.context.box.x, y: tab.y - this.context.box.y,
        width: this.smoMeasure.staffWidth, height: tab.height };
      let tabWidth = 0;
      this.tabStave = createTabStave(box, this.smoTabStave.spacing, this.smoTabStave.numLines);
      if (this.smoMeasure.svg.forceClef) {
        this.tabStave.addTabGlyph();
        tabWidth = vexGlyph.dimensions['tab'].width;
      }
      this.tabStave.setNoteStartX(this.tabStave.getNoteStartX() + this.smoMeasure.svg.adjX - tabWidth);
      this.tabStave.setContext(this.context.getContext());
    }

    this.createMeasureModifiers();

    this.tickmapObject = this.smoMeasure.createMeasureTickmaps();
    this.createCollisionTickmap();

    this.voiceAr = [];
    this.vexNotes = [];
    this.noteToVexMap = {};
    this.noteToTabMap = {};

    // If there are multiple voices, add them all to the formatter at the same time so they don't collide
    for (j = 0; j < this.smoMeasure.voices.length; ++j) {
      const smoVexVoiceParams = {
        actualBeats: this.smoMeasure.timeSignature.actualBeats,
        beatDuration: this.smoMeasure.timeSignature.beatDuration,
        notes: this.vexNotes
      }
    if (!this.smoMeasure.svg.multimeasureLength && !this.smoMeasure.repeatSymbol) {
        this.createVexNotes(j);
        smoVexVoiceParams.notes = this.voiceNotes;
        this.createVexTuplets(j);
        this.createVexBeamGroups(j);

        // Create a voice in 4/4 and add above notes
        const voice = createVoice(smoVexVoiceParams);
        this.voiceAr.push(voice);
      }
      if (this.smoMeasure.repeatSymbol) {
        this.createRepeatSymbol();
        // Create a voice in 4/4 and add above notes
        const voice = createVoice(smoVexVoiceParams);
        this.voiceAr.push(voice);
      }
    }
    // Need to format for x position, then set y position before drawing dynamics.
    this.formatter = new VF.Formatter({ softmaxFactor: this.softmax, globalSoftmax: false });
    this.formatter.joinVoices(this.voiceAr);
    if (this.tabStave) {
      this.tabVoice = createVoice({
        actualBeats: this.smoMeasure.timeSignature.actualBeats,
        beatDuration: this.smoMeasure.timeSignature.beatDuration,
        notes: this.tabNotes
      });
      this.formatter.joinVoices([this.tabVoice]);
    }
  }
  /**
   * Create the Vex formatter that calculates the X and Y positions of the notes.  A formatter
   * may actually span multiple staves for justified staves.  The notes are drawn in their
   * individual vxMeasure objects but formatting is done once for all justified staves
   * @param voices Voice objects from VexFlow
   * @returns 
   */
  format(voices: Voice[]) {
    if (this.smoMeasure.svg.hideEmptyMeasure) {
      return;
    }

    if (this.smoMeasure.svg.multimeasureLength > 0) {
      this.multimeasureRest = getMultimeasureRest(this.smoMeasure.svg.multimeasureLength);
      this.multimeasureRest.setContext(this.context.getContext());
      this.multimeasureRest.setStave(this.stave);
      return;
    }
    if (!this.formatter) {
      return;
    }
    const timestamp = new Date().valueOf();
    this.dbgLeftX = this.smoMeasure.staffX +  this.smoMeasure.format.padLeft + this.smoMeasure.svg.adjX;
    this.dbgWidth = this.notesWidth;
    this.formatter.format(voices, this.notesWidth);
    this.debug.setTimestamp(layoutDebug.codeRegions.FORMAT, new Date().valueOf() - timestamp);
  }
  /**
   * Calculate the X positions of the notes on the tab stave, if there is one.  Unlike {@link format},
   * this is done for every measure, not once for all justified staves: each tab stave has notes of its own.
   */
  formatTabNotes() {
    if (!this.formatter || !this.tabVoice || !this.tabNotes.length || this.smoMeasure.svg.multimeasureLength > 0) {
      return;
    }
    this.formatter.format([this.tabVoice], this.notesWidth);
  }
  /** The width of the part of the measure that has the notes */
  private get notesWidth(): number {
    return this.smoMeasure.staffWidth -
      (this.smoMeasure.svg.maxColumnStartX + this.smoMeasure.svg.adjRight + this.smoMeasure.format.padLeft) - 10;
  }
  /**
   * VexFlow places text below a note as if the stave had 5 lines 10 pixels apart, which puts it
   * inside a tab stave.  Move the annotations below each tab note (copies of the note's
   * annotations, and the 'T' of a tap) to just below the tab stave's last line.
   * @param tabStave the measure's tab stave
   */
  placeTabBottomText(tabStave: TabStave) {
    const lineDistance = 10; // VexFlow's Tables.STAVE_LINE_DISTANCE, which Annotation.draw uses
    const bottomY = tabStave.getYForLine(tabStave.getNumLines() - 1);
    this.tabNotes.forEach((note) => {
      if (note.getCategory() !== VF.TabNote.CATEGORY) {
        return;
      }
      const tabNote = note as TabNote;
      const lowestString = Math.max(...tabNote.getPositions().map((pos) => Number(pos.str)));
      const lowestY = tabStave.getYForLine(lowestString - 1);
      // the first line below the stave is left for articulations
      let line = Math.max(0, Math.ceil((bottomY - lowestY) / lineDistance)) + 1.5;
      tabNote.getModifiersByType(VF.Annotation.CATEGORY).forEach((mod) => {
        const annotation = mod as Annotation;
        if ((annotation as any).verticalJustification === VF.Annotation.VerticalJustify.BOTTOM) {
          annotation.setTextLine(line);
          line += 1.5;
        }
      });
    });
  }
  /**
   * render is called after format.  Actually draw the things.
   */
  /** The stave modifiers VexFlow 5 gives a box of their own (see vexBox) */
  static readonly boxedStaveModifiers = [VF.Clef, VF.KeySignature, VF.TimeSignature, StaveSection];
  /**
   * The measure's box from VexFlow's geometry: the staff lines (widened left by the padding), its clef,
   * key and time signatures and rehearsal mark, the notes with all their modifiers, beams, tuplets and
   * the dynamics.  null if VexFlow gives no box for the stave
   * (specs/053-vexflow-5, research D8).
   * - The stave's own box is its layout band, which reaches 4 line spaces above the top line and below
   *   the bottom line, so only the lines are used, as the SVG group measured.
   * - Of the stave modifiers, only those VexFlow 5 works out a box for are used: clef, key and time
   *   signatures and rehearsal marks (StaveSection).  Barline, Repetition, StaveTempo, StaveText and
   *   Volta have no getBoundingBox of their own, and Element's gives the right x but a y near the top of
   *   the page.  Barlines are drawn on the staff lines anyway, and the text of the others is left out.
   * - A multi-measure rest is left out for the same reason: MultiMeasureRest has no getBoundingBox, and
   *   Element's is at x 0 above the page.  Its bar is on the staff lines and its number just above them.
   * - A part with no height adds nothing, so another empty box can't stretch the measure.
   */
  vexBox(): SvgBox | null {
    if (!this.stave) {
      return null;
    }
    const page = this.context;
    const staveBox = vexBox(this.stave, page);
    if (!staveBox) {
      return null;
    }
    const top = this.stave.getTopLineTopY();
    const bottom = this.stave.getBottomLineBottomY();
    if (Number.isFinite(top) && Number.isFinite(bottom) && bottom >= top) {
      staveBox.y = top + page.box.y;
      staveBox.height = bottom - top;
    }
    // the padding left of the stave is part of the measure
    const padLeft = staveBox.x - (this.smoMeasure.svg.staffX + page.box.x);
    if (padLeft > 0) {
      staveBox.x -= padLeft;
      staveBox.width += padLeft;
    }
    const parts: (SvgBox | null)[] = [];
    this.stave.getModifiers().forEach((mod) => {
      if (VxMeasure.boxedStaveModifiers.some((ctor) => mod instanceof ctor)) {
        parts.push(vexBox(mod, page));
      }
    });
    this.vexNotes.forEach((note) => parts.push(vexBox(note, page)));
    this.vexBeamGroups.forEach((beam) => parts.push(vexBox(beam, page)));
    this.vexTuplets.forEach((tuplet) => parts.push(vexBox(tuplet, page)));
    this.modifiersToBox.forEach((mod) => parts.push(mod.logicalBox));
    return unionBoxes([staveBox, ...parts.filter((box) => box && box.height > 0)]);
  }
  render() {
    if (this.smoMeasure.svg.hideEmptyMeasure) {
      return;
    }

    var group = this.context.getContext().openGroup() as SVGSVGElement;
    var mmClass = this.smoMeasure.getClassId();
    var j = 0;
    try {
      // bound each measure in its own SVG group for easy deletion and mapping to screen coordinate
      group.classList.add(this.smoMeasure.id);
      group.classList.add(mmClass);
      group.classList.add(lineClass(this.smoMeasure.svg.lineIndex));
      group.id = this.smoMeasure.id;
      // A music stave hidden above a tab stave is drawn faint, so it can still be selected and
      // edited, and isn't printed.  It is still drawn when printing so the tab notes line up with it.
      if (this.smoTabStave && this.smoTabStave.hideMusicStave) {
        if (this.printing) {
          group.setAttribute('visibility', 'hidden');
        } else {
          group.setAttribute('opacity', VxMeasure.hiddenStaveOpacity);
          group.classList.add('hidden-music-stave');
        }
      }
      this.stave!.draw();
      this.smoMeasure.svg.element = group;

      for (j = 0; j < this.voiceAr.length; ++j) {
        this.voiceAr[j].draw(this.context.getContext(), this.stave!);
      }
      this.vexBeamGroups.forEach((b) => {
        b.setContext(this.context.getContext()).draw();
      });

      this.vexTuplets.forEach((tuplet) => {
        tuplet.setContext(this.context.getContext()).draw();
      });
      if (this.multimeasureRest) {
        this.multimeasureRest.draw();
      }
      // this._updateLyricDomSelectors();
      this.renderDynamicsForMeasure();
      // this.smoMeasure.adjX = this.stave.start_x - (this.smoMeasure.staffX);

      this.context.getContext().closeGroup();
      if (this.tabStave) {
        const tabStaveId = `${this.smoMeasure.id}-tab`;
        const tabGroup = this.context.getContext().openGroup() as SVGSVGElement;
        tabGroup.classList.add(tabStaveId);
        tabGroup.classList.add(lineClass(this.smoMeasure.svg.lineIndex));
        this.placeTabBottomText(this.tabStave);
        this.tabStave.draw();
        this.tabVoice?.draw(this.context.getContext(), this.tabStave);
        this.context.getContext().closeGroup();
        this.smoMeasure.svg.tabElement = tabGroup;
      }
      // layoutDebug.setTimestamp(layoutDebug.codeRegions.RENDER, new Date().valueOf() - timestamp);

      this.rendered = true;
      if (this.debug.mask & layoutDebug.values['adjust']) {
        SvgHelpers.debugBoxNoText(this.context.getContext().svg,
        SvgHelpers.boxPoints(this.dbgLeftX, 
          this.smoMeasure.svg.staffY, this.dbgWidth, 40), 'render-x-dbg', 0);
      }
    } catch (exc) {
      console.warn('unable to render measure ' + this.smoMeasure.measureNumber.measureIndex);
      this.context.getContext().closeGroup();
    }
  }
}
