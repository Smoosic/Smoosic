
import { SmoNote } from '../../smo/data/note';
import { SmoMusic } from '../../smo/data/music';
import { layoutDebug } from '../sui/layoutDebug';
import { SmoRepeatSymbol, SmoMeasureText, SmoBarline, SmoMeasureModifierBase, SmoRehearsalMark, SmoMeasureFormat } from '../../smo/data/measureModifiers';
import { SourceSerifProFont } from '../../styles/font_metrics/ssp-serif-metrics';
import { SmoOrnament, SmoArticulation, SmoDynamicText, SmoLyric, 
  SmoArpeggio, SmoNoteModifierBase, VexAnnotationParams, SmoTabNote, SmoBend, SmoGraceNote, SmoFingering } from '../../smo/data/noteModifiers';
import { SmoSelection } from '../../smo/xform/selections';
import { SmoMeasure, MeasureTickmaps } from '../../smo/data/measure';
import { SvgHelpers } from '../sui/svgHelpers';
import { Clef, IsClef, Pitch } from '../../smo/data/common';
import { SvgPage } from '../sui/svgPageMap';
import { toVexBarlineType, vexBarlineType, vexBarlinePosition, toVexBarlinePosition, toVexSymbol,
  toVexTextJustification, toVexTextPosition, getVexChordBlocks, toVexStemDirection, toVexFingeringPosition } from './smoAdapter';
import { VexFlow, Stave,StemmableNote, Note, Beam, Tuplet, Voice,
  Accidental, Annotation, 
   getOrnamentGlyph,
  addChordGlyph, StaveNote, PedalMarking,
  TabNote} from '../../common/vex';

const VF = VexFlow;

/**
 * Two corrections to VexFlow's ornament drawing:
 * - VexFlow centers an ornament's accidentals on the point where it starts drawing the ornament, not on
 *   the ornament, so they show up to its left.  This moves them over the middle of the ornament.
 * - A delayed ornament goes halfway to the next note.  VexFlow measures the next note from the start of
 *   the stave rather than from where the notes start, so after a clef or time signature the ornament
 *   lands before its note.  This measures from where the notes start.
 * @internal
 */
class SmoVexOrnament extends VF.Ornament {
  private accidentalsCentered = false;
  draw(): void {
    const self = this as any;
    if (self.delayed && self.delayXShift === undefined) {
      const note = this.checkAttachedNote();
      const stave = note.checkStave();
      const startX = note.getModifierStartXY(this.getPosition(), this.checkIndex()).x;
      const nextContext = VF.TickContext.getNextContext(note.getTickContext());
      const nextX = nextContext ? stave.getNoteStartX() + nextContext.getX() : stave.getX() + stave.getWidth();
      self.delayXShift = self.glyph.getMetrics().width / 2 + (nextX - startX) * 0.5;
    }
    if (!this.accidentalsCentered && (self.accidentalUpper || self.accidentalLower)) {
      const glyph = self.glyph;
      const center = this.getXShift() + glyph.originShift.x + glyph.getMetrics().width / 2;
      [self.accidentalUpper, self.accidentalLower].forEach((accidental) => {
        if (accidental) {
          accidental.originShift.x += center;
        }
      });
      this.accidentalsCentered = true;
    }
    super.draw();
  }
}
/**
 * @category SuiRender
 */
export interface VxMeasureIf {
  isWholeRest(): boolean;
  noteToVexMap: Record<string, Note>;
  smoMeasure: SmoMeasure;
  tickmapObject: MeasureTickmaps | null
}

/**
 * @category SuiRender
 */
export interface VexNoteModifierIf {
  smoMeasure: SmoMeasure,
  vxMeasure: VxMeasureIf,
  smoNote: SmoNote,
  staveNote: Note,
  voiceIndex: number,
  tickIndex: number,
  tiedOverPitches: Pitch[],
  tabNote?: StemmableNote | TabNote,
  /** the note starts a tapped tab tie */
  tapStart?: boolean,
  hideAccidentals: boolean
}
/**
 * Interpret parameters for StaveNote and other StemmableNotes
 * @category SuiRender
 */
export class VxNote {
  noteData: VexNoteModifierIf;
  constructor(noteData: VexNoteModifierIf) {
    this.noteData = noteData;
  }
  createMicrotones(smoNote: SmoNote, vexNote: Note) {
    const tones = smoNote.getMicrotones();
    tones.forEach((tone) => {
      const acc: Accidental = new VF.Accidental(tone.toVex);
      vexNote.addModifier(acc, tone.pitchIndex);
    });
  }
  createDots() {
    for (var i = 0; i < this.noteData.smoNote.dots; ++i) {
      for (var j = 0; j < this.noteData.smoNote.pitches.length; ++j) {
        if (!this.noteData.vxMeasure.isWholeRest()) {
          this.noteData.staveNote.addModifier(new VF.Dot(), j);
          if (this.noteData.tabNote) {
            const tabDot = new VF.Dot();
            if (this.noteData.tabNote.getCategory() === VF.TabNote.CATEGORY && j === 0) {
              tabDot.setDotShiftY(this.noteData.tabNote.glyphProps.dot_shiftY);
            }
            this.noteData.tabNote.addModifier(tabDot, 0);
          }
        }
      }
    }
  }
   /**
   * Create accidentals based on the active key and previous accidentals in this voice
   * @param smoNote 
   * @param vexNote 
   * @param tickIndex 
   * @param voiceIx 
   * @returns 
   */
   createAccidentals() {
    let i = 0;
    if (this.noteData.smoNote.noteType === '/') {
      return;
    }
    if (this.noteData.smoNote.noteType !== 'n') {
      this.createDots();
      return;
    }
    this.noteData.smoNote.accidentalsRendered = [];
    for (i = 0; i < this.noteData.smoNote.pitches.length && this.noteData.vxMeasure.tickmapObject !== null; ++i) {
      const pitch = this.noteData.smoNote.pitches[i];
      const tiedOver = this.noteData.tiedOverPitches.find((pp) => pp.letter === pitch.letter && pp.octave === pitch.octave);
      if (tiedOver) {
        if (tiedOver.accidental === pitch.accidental) {
          // Why do we do this?
          this.noteData.smoNote.accidentalsRendered.push('');
          continue;
        }
        else {
          const acc = new VF.Accidental(pitch.accidental);
          this.noteData.smoNote.accidentalsRendered.push(pitch.accidental);
          this.noteData.staveNote.addModifier(acc, i);
          continue;
        }
      }
      if (!this.noteData.hideAccidentals) {
        const zz = SmoMusic.accidentalDisplay(pitch, this.noteData.smoMeasure.keySignature,
          this.noteData.vxMeasure.tickmapObject.tickmaps[this.noteData.voiceIndex].durationMap[this.noteData.tickIndex], 
          this.noteData.vxMeasure.tickmapObject.accidentalArray);
        if (zz) {
          const acc = new VF.Accidental(zz.symbol);
          if (zz.courtesy) {
            acc.setAsCautionary();
          }
          this.noteData.smoNote.accidentalsRendered.push(pitch.accidental);
          this.noteData.staveNote.addModifier(acc, i);
        } else {
          this.noteData.smoNote.accidentalsRendered.push('');
        }
      }
    }
    this.createDots();
    this.createMicrotones(this.noteData.smoNote, this.noteData.staveNote);
    if (this.noteData.smoNote.arpeggio) {
      this.noteData.staveNote.addModifier(new VF.Stroke(this.noteData.smoNote.arpeggio.typeCode));
    }
  }
  createJazzOrnaments() {
    const smoNote = this.noteData.smoNote;
    const vexNote = this.noteData.staveNote;
    const o = smoNote.getJazzOrnaments();
    o.forEach((ll) => {
      const mod = new VF.Ornament(ll.toVex());
      vexNote.addModifier(mod, 0);
    });
  }
  createOrnaments() {
    const o = this.noteData.smoNote.getOrnaments();
    o.forEach((ll) => {
      if (!SmoOrnament.textNoteOrnaments[ll.ornament]) {
        const ornamentCode = getOrnamentGlyph(ll.ornament);
        const mod = new SmoVexOrnament(ornamentCode);
        if (ll.offset === SmoOrnament.offsets.after) {
          mod.setDelayed(true);
        }
        if (ll.hasOptions()) {
          if (ll.accidentalAbove) {
            mod.setUpperAccidental(ll.accidentalAbove);
          }
          if (ll.accidentalBelow) {
            mod.setLowerAccidental(ll.accidentalBelow);
          }
        }
        this.noteData.staveNote.addModifier(mod, 0);
      }
    });
  }
  addLyricAnnotationToNote(vexNote: Note, lyric: SmoLyric) {
    let classString = 'lyric lyric-' + lyric.verse;
    let text = lyric.getText();
    if (lyric.skipRender) {
      return;
    }
    if (!text.length && lyric.isHyphenated()) {
      text = '-';
    }
    // no text, no hyphen, don't add it.
    if (!text.length) {
      return;
    }
    const vexL: Annotation = new VF.Annotation(text); // .setReportWidth(lyric.adjustNoteWidth);
    vexL.setAttribute('id', lyric.attrs.id); //

    // If we adjusted this note for the lyric, adjust the lyric as well.
    vexL.setFont(lyric.fontInfo.family, lyric.fontInfo.size, lyric.fontInfo.weight);
    vexL.setVerticalJustification(VF.Annotation.VerticalJustify.BOTTOM);
    vexNote.addModifier(vexL);
    if (lyric.isHyphenated()) {
      classString += ' lyric-hyphen';
    }
    vexL.addClass(classString);
  }
  /**
   * The tab note to copy articulations, annotations and bends to: the note's tab note, when it has a
   * tab stave and isn't a rest
   */
  get fretTabNote(): StemmableNote | null {
    const tabNote = this.noteData.tabNote;
    if (tabNote && tabNote.getCategory() === VF.TabNote.CATEGORY) {
      return tabNote;
    }
    return null;
  }
  /**
   * Whether the tab note draws a stem upward.  Marks copied to the tab note go on the side away
   * from its stem, so they don't run into the stem or the music stave above.
   */
  get tabStemUp(): boolean {
    const tabNote = this.fretTabNote as any;
    return tabNote !== null && tabNote.render_options?.draw_stem === true && tabNote.getStemDirection() === VF.Stem.UP;
  }
  addAnnotationToNote(vexNote: Note, annotation: SmoLyric, onTab: boolean = false) {
    const classString = onTab ? 'annotation tab-annotation' : 'annotation annotation-' + annotation.verse;
    const text = annotation.getText();
    if (annotation.skipRender || !text.length) {
      return;
    }
    const vexL: Annotation = new VF.Annotation(text);
    if (!onTab) {
      // the id maps the annotation on the music stave to the score; the copy on the tab has none
      vexL.setAttribute('id', annotation.attrs.id);
    }
    vexL.setFont(annotation.fontInfo.family, annotation.fontInfo.size, annotation.fontInfo.weight,
      annotation.fontInfo.style
    );
    if (onTab) {
      vexL.setVerticalJustification(this.tabStemUp ? VF.Annotation.VerticalJustify.BOTTOM : VF.Annotation.VerticalJustify.TOP);
    } else {
      vexL.setVerticalJustification(annotation.verticalJustify);
    }
    vexL.setReportWidth(false);  // ignore width for formatting
    vexNote.addModifier(vexL);
    vexL.addClass(classString);
  }
  addChordChangeToNote(vexNote: Note, lyric: SmoLyric) {
    const cs = new VF.ChordSymbol();
    cs.setAttribute('id', lyric.attrs.id);
    const blocks = getVexChordBlocks(lyric);
    blocks.forEach((block) => {
      if (block.glyph) {
        // Vex 5 broke this, does not distinguish between glyph and text
        // the reverse is for vex4 which expects the non-mangled identifier here,
        // e.g. 'diminished' and not 'csymDiminished'
        addChordGlyph(cs, block.glyph);
      } else {
        cs.addGlyphOrText(block.text ?? '', block);
      }
    });
    cs.setFont(lyric.fontInfo.family, lyric.fontInfo.size).setReportWidth(lyric.adjustNoteWidth);
    vexNote.addModifier(cs, 0);
    const classString = 'chord chord-' + lyric.verse;
    cs.addClass(classString);
  }
  createLyric() {
    const lyrics = this.noteData.smoNote.getTrueLyrics();
    if (this.noteData.smoNote.noteType !== '/') {
      lyrics.forEach((bll) => {
        const ll = bll as SmoLyric;
        this.addLyricAnnotationToNote(this.noteData.staveNote, ll);
      });
    }
    const chords = this.noteData.smoNote.getChords();
    chords.forEach((chord) => {
      this.addChordChangeToNote(this.noteData.staveNote, chord);
    });
    const annotations = this.noteData.smoNote.getAnnotations();
    const tabNote = this.fretTabNote;
    annotations.forEach((annotation) => {
      this.addAnnotationToNote(this.noteData.staveNote, annotation as SmoLyric);
      // Text annotations are drawn on the tab note as well
      if (tabNote) {
        this.addAnnotationToNote(tabNote, annotation as SmoLyric, true);
      }
    });
  }
  /**
   * Beam a note's grace notes in runs.  A grace note of a quarter or longer is never beamed and ends
   * the run before it.  A grace note whose beamState is 'end' ends the run after itself, and
   * 'secondary' breaks the secondary beams after it.  Runs of two or more are beamed.
   * @param grace the VexFlow group
   * @param smoGrace the grace notes
   * @param vexGrace the VexFlow grace notes, in the same order
   */
  static beamGraceNotes(grace: any, smoGrace: SmoGraceNote[], vexGrace: StemmableNote[]) {
    let run: StemmableNote[] = [];
    let secondary: number[] = [];
    const closeRun = () => {
      if (run.length > 1) {
        grace.beamNotes(run);
        const beams = (grace as any).beams as Beam[];
        if (secondary.length && beams.length) {
          beams[beams.length - 1].breakSecondaryAt(secondary);
        }
      }
      run = [];
      secondary = [];
    };
    smoGrace.forEach((g, ix) => {
      if (g.tickCount() >= 4096) {
        closeRun();
        return;
      }
      run.push(vexGrace[ix]);
      if (g.beamState === SmoGraceNote.beamStates.end) {
        closeRun();
      } else if (g.beamState === SmoGraceNote.beamStates.secondary) {
        secondary.push(run.length - 1);
      }
    });
    closeRun();
  }
  createGraceNotes() {
    const smoNote = this.noteData.smoNote;
    const vexNote = this.noteData.staveNote;
    let i = 0;
    const gar = smoNote.getGraceNotes();
    if (gar && gar.length) {
      const group: any[] = [];
      gar.forEach((g) => {
        const gr = new VF.GraceNote(g.toVexGraceNote());
        gr.setAttribute('id', g.attrs.id);
        for (let d = 0; d < g.dots; ++d) {
          for (let k = 0; k < g.pitches.length; ++k) {
            gr.addModifier(new VF.Dot(), k);
          }
        }
        for (i = 0; i < g.pitches.length; ++i) {
          const pitch = g.pitches[i];
          if (!pitch.accidental) {
            console.warn('no accidental in grace note');
          }
          if (pitch.accidental && pitch.accidental !== 'n' || pitch.cautionary) {
            const accidental = new VF.Accidental(pitch.accidental);
            if (pitch.cautionary) {
              accidental.setAsCautionary();
            }
            gr.addModifier(accidental, i);
          }
        }
        gr.addClass('grace-note'); // note: this doesn't work :(

        g.renderId = gr.getAttribute('id');
        g.vexGraceNote = gr;
        group.push(gr);
      });
      const grace = new VF.GraceNoteGroup(group);
      VxNote.beamGraceNotes(grace, gar, group);
      vexNote.addModifier(grace, 0);
    }
  }
  addArticulations() {
    const smoNote = this.noteData.smoNote;
    smoNote.articulations.forEach((art) => {
      if (smoNote.noteType === 'n' || smoNote.noteType === 'r') {
        const vx = this.noteData.staveNote;
        let smoPosition = art.position;
        if (art.position === SmoArticulation.positions.auto) {
          smoPosition = SmoMusic.positionFromStaffLine(smoNote);
        }
        const position = SmoArticulation.positionToVex[smoPosition];
        const vexArt = SmoArticulation.articulationToVex[art.articulation];
        const vxArt = new VF.Articulation(vexArt).setPosition(position);
        vx.addModifier(vxArt, this.noteData.voiceIndex);
        // The same articulation on the tab note, on the side away from its stem
        const tabNote = this.fretTabNote;
        if (tabNote && smoNote.noteType === 'n') {
          const tabPosition = this.tabStemUp ? SmoArticulation.positions.below : SmoArticulation.positions.above;
          const tabArt = new VF.Articulation(vexArt).setPosition(SmoArticulation.positionToVex[tabPosition]);
          tabNote.addModifier(tabArt, 0);
        }
      }
    });
  }

  /**
   * A guitar bend is drawn on the tab note only
   */
  addBend() {
    const bend = this.noteData.smoNote.bend;
    const tabNote = this.fretTabNote;
    if (!bend || !bend.phrase.length || !tabNote) {
      return;
    }
    const phrase = bend.phrase.map((step) => ({
      type: step.type === SmoBend.bendTypes.DOWN ? VF.Bend.DOWN : VF.Bend.UP,
      text: step.text
    }));
    tabNote.addModifier(new VF.Bend('', false, phrase), 0);
  }

  /**
   * A tap is marked with a 'T' over its first tab note, as in VexFlow's example
   */
  addTapMark() {
    const tabNote = this.fretTabNote;
    if (!tabNote || !this.noteData.tapStart) {
      return;
    }
    const tap = new VF.Annotation('T');
    tap.setVerticalJustification(this.tabStemUp ? VF.Annotation.VerticalJustify.BOTTOM : VF.Annotation.VerticalJustify.TOP);
    tap.setReportWidth(false);
    tap.addClass('tab-tap');
    tabNote.addModifier(tap, 0);
  }

  /**
   * Finger numbers above or below are stacked text, like piano fingering; left or right they sit
   * beside the note head.  String numbers are circled.  Numbers on pitches the note doesn't have, and
   * on rests, aren't drawn.
   */
  addFingering() {
    const smoNote = this.noteData.smoNote;
    const fingering = smoNote.fingering;
    if (!fingering || smoNote.noteType !== 'n') {
      return;
    }
    const vexNote = this.noteData.staveNote;
    const positions = SmoFingering.positions;
    const entries = fingering.entries.filter((ee) => ee.pitchIndex < smoNote.pitches.length);
    // auto: above the top voice, below the others
    const autoFinger = this.noteData.voiceIndex > 0 ? positions.below : positions.above;
    const fingerPosition = (ee: { fingerPosition: number }) => ee.fingerPosition === positions.auto ? autoFinger : ee.fingerPosition;
    // Stacked text grows away from the note: above, the lowest pitch's number goes nearest; below,
    // the highest pitch's
    const above = entries.filter((ee) => ee.finger.length && fingerPosition(ee) === positions.above);
    const below = entries.filter((ee) => ee.finger.length && fingerPosition(ee) === positions.below).reverse();
    const stack = (ee: { pitchIndex: number, finger: string }, justify: number) => {
      const text = new VF.Annotation(ee.finger);
      text.setFont('Arial', 9, 'bold');
      text.setVerticalJustification(justify);
      text.addClass('fingering');
      vexNote.addModifier(text, ee.pitchIndex);
    };
    above.forEach((ee) => stack(ee, VF.Annotation.VerticalJustify.TOP));
    below.forEach((ee) => stack(ee, VF.Annotation.VerticalJustify.BOTTOM));
    entries.forEach((ee) => {
      const pos = fingerPosition(ee);
      if (ee.finger.length && (pos === positions.left || pos === positions.right)) {
        const finger = new VF.FretHandFinger(ee.finger);
        finger.setPosition(toVexFingeringPosition(pos));
        vexNote.addModifier(finger, ee.pitchIndex);
      }
    });
    entries.forEach((ee) => {
      if (ee.stringNumber > 0) {
        const stringNumber = new VF.StringNumber(String(ee.stringNumber));
        stringNumber.setPosition(toVexFingeringPosition(ee.stringPosition));
        vexNote.addModifier(stringNumber, ee.pitchIndex);
      }
    });
  }

  addModifiers() {
    this.createAccidentals();
    this.createLyric();
    this.createOrnaments();
    this.createJazzOrnaments();
    this.createGraceNotes();
    this.addArticulations();
    this.addFingering();
    this.addBend();
    this.addTapMark();
  }
}
