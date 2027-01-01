// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { Clef, Pitch } from '../data/common';
import { SmoNote } from '../data/note';
import { SmoMusic } from '../data/music';
import { SmoMeasure, SmoVoice } from '../data/measure';
import { SmoSystemStaff } from '../data/systemStaff';
import { SmoScore } from '../data/score';
import { SmoBarline, SmoTimeSignature, SmoRehearsalMark, SmoMeasureModifierBase } from '../data/measureModifiers';
import { SmoStaffHairpin, SmoSlur, SmoTie } from '../data/staffModifiers';
import { SmoArticulation, SmoLyric, SmoOrnament } from '../data/noteModifiers';
import { SmoSelector } from '../xform/selections';
import { SmoTuplet, SmoTupletTree } from '../data/tuplet';

import { XmlHelpers } from './xmlHelpers';
import { smoSerialize } from '../../common/serializationHelpers';
import { SmoTempo } from '../data/measureModifiers';
import { XmlToSmo } from './xmlToSmo';
import { SmoSystemGroup } from '../data/scoreModifiers';
import { SuiSampleMedia } from '../../render/audio/samples';

/**
 * @category serialization
 */
export interface SlurXml {
  startSelector: SmoSelector,
  endSelector: SmoSelector,
  number: number,
  /** the stop is written and the start is still to come, later in the measure */
  stopped?: boolean
}
/**
 * Keep state of the xml document as we are generating it
 * @category serialization
 */
export interface SmoState {
  divisions: number,
  measureNumber: number,
  measureIndex: number,
  transposeOffset: number,
  tickCount: number,
  voiceIndex: number,
  keySignature: string,
  voiceTickIndex: number,
  voice?: SmoVoice,
  partStaves: SmoSystemStaff[],
  staffPartIx: number, // index of staff in part
  slurs: SlurXml[],
  ties: SlurXml[],
  tieds: SlurXml[],
  lyricState: Record<number, string>,
  measureTicks: number,
  /** the time the current voice of the measure has taken so far, in divisions */
  measureDuration: number,
  note?: SmoNote,
  beamState: number,
  beamTicks: number,
  timeSignature?: SmoTimeSignature,
  tempo?: SmoTempo,
  currentTupletLevel: number, // not sure about the name
}

/**
 * A number as a fraction of two integers
 * @category serialization
 */
export interface XmlFraction {
  num: number,
  den: number
}
/**
 * How a note is written and how long it lasts.  The duration is exact: a note of a triplet lasts
 * 2/3 of its written value, which is not a whole number of ticks.
 * @category serialization
 */
export interface XmlNoteTiming {
  /** the written value in ticks, with its dots: a dotted quarter is 6144 */
  written: number,
  /** the MusicXML type of the written value: 'quarter' */
  type: string,
  dots: number,
  /** for a tuplet note, the time-modification: actual notes in the time of normal notes */
  actualNotes: number,
  normalNotes: number,
  /** the MusicXML type the normal notes are counted in, when it isn't the note's own type */
  normalType: string | null,
  /** the duration in ticks, as a fraction */
  duration: XmlFraction
}

/**
 * Convert {@link SmoScore} object into a music XML serialization
 *
 * usage: `xdoc: XmlDocument = SmoToXml.convert(score)`
 * @category serialization
 */
export class SmoToXml {
  /** the name in the encoding element of an exported file */
  static readonly software: string = 'Smoosic';
  static gcd(a: number, b: number): number {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x;
  }
  static lcm(a: number, b: number): number {
    return (a / SmoToXml.gcd(a, b)) * b;
  }
  /**
   * A number as a fraction in lowest terms, for tuplet ratios, which are fractions of small numbers
   */
  static toFraction(value: number, tolerance: number = 1e-6): XmlFraction {
    for (let den = 1; den <= 256; ++den) {
      const num = value * den;
      if (Math.abs(num - Math.round(num)) < tolerance * den) {
        return { num: Math.round(num), den };
      }
    }
    return { num: Math.round(value * 256), den: 256 };
  }
  /**
   * The time a tuplet takes, in its stem value: 2 for a triplet of eighths.  The tuplet's ticks are
   * whole numbers, so one that takes 2/3 of a quarter has 2731.  Allow a couple of ticks, so that
   * is 8 sixteenths in 3, not 2731 in 1024.
   */
  static tupletNormal(tuplet: SmoTuplet): XmlFraction {
    return SmoToXml.toFraction(tuplet.totalTicks / tuplet.stemTicks, 2 / tuplet.stemTicks);
  }
  static reduceFraction(fraction: XmlFraction): XmlFraction {
    const div = SmoToXml.gcd(fraction.num, fraction.den) || 1;
    return { num: fraction.num / div, den: fraction.den / div };
  }
  /**
   * The note value, with dots, nearest to a number of ticks
   */
  static nearestNoteValue(ticks: number): number {
    return Object.keys(SmoMusic.ticksToDuration).map((key) => parseInt(key, 10))
      .reduce((best, value) => Math.abs(value - ticks) < Math.abs(best - ticks) ? value : best);
  }
  /**
   * How a note is written and how long it lasts.  A tuplet note's written value is its duration
   * times the tuplet ratio, which also works for imported tuplet notes, whose durations are fractions.
   * A tuplet holds numNotes notes in the time of totalTicks / stemTicks notes of its stem value.
   * @param note
   * @param measure
   * @param voiceIx
   * @param tickIx the index of the note in the voice
   */
  static noteTiming(note: SmoNote, measure: SmoMeasure, voiceIx: number, tickIx: number): XmlNoteTiming {
    const tuplets: SmoTuplet[] = SmoTupletTree.getTupletHierarchyForNoteIndex(measure.tupletTrees, voiceIx, tickIx);
    if (tuplets.length === 0) {
      const ticks = Math.round(note.tickCount);
      return {
        written: ticks, type: XmlHelpers.closestStemType(ticks), dots: SmoMusic.smoTicksToVexDots(ticks),
        actualNotes: 1, normalNotes: 1, normalType: null, duration: { num: ticks, den: 1 }
      };
    }
    // the product of the ratios of the nested tuplets: actual notes in the time of normal notes.
    // These are the numbers a reader shows (6 in the time of 4), so they are not reduced.
    let actualNotes = 1;
    let normalNotes = 1;
    tuplets.forEach((tuplet) => {
      const normal = SmoToXml.tupletNormal(tuplet);
      actualNotes *= tuplet.numNotes * normal.den;
      normalNotes *= normal.num;
    });
    const written = SmoToXml.nearestNoteValue(note.tickCount * actualNotes / normalNotes);
    const type = XmlHelpers.closestStemType(written);
    const innermost = tuplets[tuplets.length - 1];
    const tupletType = XmlHelpers.ticksToNoteTypeMap[innermost.stemTicks] ?? null;
    return {
      written, type, dots: SmoMusic.smoTicksToVexDots(written),
      actualNotes, normalNotes,
      // the normal notes are counted in the tuplet's stem value; say so when the note's value differs
      normalType: tupletType !== null && tupletType !== type && tuplets.length === 1 ? tupletType : null,
      duration: SmoToXml.reduceFraction({ num: written * normalNotes, den: actualNotes })
    };
  }
  /**
   * The divisions of a quarter note for the score: the fewest that make every duration a whole
   * number.  A score of eighth notes needs 2; triplet eighths need 3.
   */
  static computeDivisions(score: SmoScore): number {
    let divisions = 1;
    score.staves.forEach((staff) => {
      staff.measures.forEach((measure) => {
        measure.voices.forEach((voice, voiceIx) => {
          voice.notes.forEach((note, tickIx) => {
            const timing = SmoToXml.noteTiming(note, measure, voiceIx, tickIx);
            // duration in quarters: num / (den * 4096)
            const quarters = SmoToXml.reduceFraction({ num: timing.duration.num, den: timing.duration.den * 4096 });
            divisions = SmoToXml.lcm(divisions, quarters.den);
          });
        });
      });
    });
    // durations so odd that no reasonable number works: use the divisions Smoosic used before
    return divisions > (1 << 20) ? 4096 : divisions;
  }
  /**
   * A duration in ticks, in divisions
   */
  static durationInDivisions(duration: XmlFraction, divisions: number): number {
    return Math.round((duration.num * divisions) / (duration.den * 4096));
  }
  static get beamStates(): Record<string, number> {
    return {
      none: 1, start: 2, continue: 3, stop: 4
    };
  }
  static get defaultState(): SmoState {
    return JSON.parse(JSON.stringify({
      divisions: 0,
      measureNumber: 0,
      measureIndex: 0,
      transposeOffset: 0,
      tickCount: 0,
      voiceIndex: 0,
      keySignature: 'C',
      voiceTickIndex: 0,
      slurs: [],
      ties: [],
      partStaves: [],
      lyricState: {},
      measureTicks: 0,
      measureDuration: 0,
      beamState: 0,
      beamTicks: 4096,
      currentTupletLevel: 0,
    }));
  }
  /**
   * The name of a part: the one in its part info, which is where the import puts `part-name`.
   * A part that was never named ('Staff 1') is called after its instrument.
   */
  static partName(staff: SmoSystemStaff): string {
    const name = staff.partInfo.partName.trim();
    return name.length === 0 || /^Staff ?\d*$/.test(name) ? staff.measureInstrumentMap[0].instrumentName : name;
  }
  /**
   * see usage
   * @param score
   * @returns 
   */
  static convert(score: SmoScore): XMLDocument {
    let staffIx = 0;
    const nn = XmlHelpers.createTextElementChild;
    const dom = XmlHelpers.createRootElement();    
    const root = dom.children[0];
    const work = nn(root, 'work', null, '');
    nn(work, 'work-title', score.scoreInfo, 'title');
    const identification = nn(root, 'identification', null, '');
    const creator = nn(identification, 'creator', score.scoreInfo, 'composer');
    XmlHelpers.createAttributes(creator, { type: 'composer' });
    const encoding = nn(identification, 'encoding', null, '');
    nn(encoding, 'software', { software: SmoToXml.software }, 'software');
    const today = new Date();
    const dd = (n: number) => n < 10 ? '0' + n.toString() : n.toString()
    const dateString: string = today.getFullYear() + '-' + dd(today.getMonth() + 1) + '-' + dd(today.getDate());
    nn(encoding, 'encoding-date', dateString, 'date');
    const defaults = nn(root, 'defaults', null, '');
    const scaling = nn(defaults, 'scaling', null, '');
    const svgScale = score.layoutManager!.getGlobalLayout().svgScale;

    // music in vexflow is rendered at a font size of 38
    const mm = XmlToSmo.mmPerPixel * 42 * svgScale;
    nn(scaling, 'millimeters', { mm }, 'mm');
    nn(scaling, 'tenths', { tenths: 40 }, 'tenths');
    const pageLayout = nn(defaults, 'page-layout', null, '');
    const musicFont = nn(defaults, 'music-font', null, '');
    const engrave = score.fonts.find((fn) => fn.purpose === SmoScore.fontPurposes.ENGRAVING);
    XmlHelpers.createAttribute(musicFont, 'font-size', 38 * svgScale );
    if (engrave) {
      XmlHelpers.createAttribute(musicFont, 'font-family', engrave.family);
    }
    const tenthConversion = (25.2 / 96) * (40 / mm);
    const pageDims = {
      'page-height': score.layoutManager!.globalLayout.pageHeight * tenthConversion,
      'page-width' : score.layoutManager!.globalLayout.pageWidth * tenthConversion
    };
    Object.keys(pageDims).forEach((dim) => {
      nn(pageLayout, dim, pageDims, dim);
    });
    const margins =  { 'left-margin': score.layoutManager!.pageLayouts[0].leftMargin * tenthConversion,
      'right-margin': score.layoutManager!.pageLayouts[0].rightMargin * tenthConversion,
      'top-margin': score.layoutManager!.pageLayouts[0].topMargin * tenthConversion,
      'bottom-margin': score.layoutManager!.pageLayouts[0].bottomMargin * tenthConversion };
    const pageMargins = nn(pageLayout, 'page-margins', null, '');
    Object.keys(margins).forEach((margin) => {
      nn(pageMargins, margin, margins, margin);
    });
    const partList = nn(root, 'part-list', null, '');
    score.staves.forEach((staff) => {
      // each group has its own number, so a reader can match its start and stop
      score.systemGroups.forEach((sg, groupIx) => {
        if (sg.startSelector.staff === staff.staffId && sg.startSelector.staff < sg.endSelector.staff ) {
          const partGroup = nn(partList, 'part-group', null, '');
          XmlHelpers.createAttributes(partGroup, { number: groupIx + 1, type: 'start' });
          const groupSymbol = nn(partGroup, 'group-symbol', null, '');
          let symbolText = 'line';
          if (sg.leftConnector === SmoSystemGroup.connectorTypes['brace']) {
            symbolText = 'brace';
          } else if (sg.leftConnector === SmoSystemGroup.connectorTypes['bracket']) {
            symbolText = 'bracket';
          } else if (sg.leftConnector === SmoSystemGroup.connectorTypes['double']) {
            symbolText = 'square';
          }
          groupSymbol.textContent = symbolText;
        } else if (sg.endSelector.staff === staff.staffId && sg.startSelector.staff < sg.endSelector.staff ) {
          const partGroup = nn(partList, 'part-group', null, '');
          XmlHelpers.createAttributes(partGroup, { number: groupIx + 1, type: 'stop' });
        }
      });
      if (!staff.partInfo.stavesBefore) {
        const id = 'P' + staff.staffId;
        const scorePart = nn(partList, 'score-part', null, '');
        XmlHelpers.createAttributes(scorePart, { id });
        nn(scorePart, 'part-name', { name: SmoToXml.partName(staff) }, 'name');
        nn(scorePart, 'part-abbreviation', { name: staff.measureInstrumentMap[0].abbreviation }, 'name');
        const staffInsts = staff.getInstrumentList();
        staffInsts.forEach((inst, ix) => {
          const scoreInstrument = nn(scorePart, 'score-instrument', null, '');
          XmlHelpers.createAttributes(scoreInstrument, { id: `${id}-${ix}` });
          const iname = nn(scoreInstrument, 'instrument-name', null, '');
          iname.textContent = inst.instrumentName;
          const iinst = nn(scoreInstrument, 'instrument-sound', null, '');
          // Hack: family is in the sample library, breaks dependency direction
          const family = SuiSampleMedia.getFamilyForInstrument(inst.instrument);
          iinst.textContent = `${family}.${inst.instrument}`;
        });
      }
    });
    const smoState: SmoState = SmoToXml.defaultState;
    const divisions = SmoToXml.computeDivisions(score);
    for (staffIx = 0; staffIx < score.staves.length; ++staffIx) {
      smoState.partStaves = [];
      // If this is the second staff in a part, we've already output the music with the
      // first stave
      if (score.staves[staffIx].partInfo.stavesBefore > 0) {
        continue;
      }
      smoState.partStaves.push(score.staves[staffIx]);
      if (smoState.partStaves[0].partInfo.stavesAfter > 0 && staffIx + 1 < score.staves.length) {
        smoState.partStaves.push(score.staves[staffIx + 1]);
      }      
      const part = nn(root, 'part', null, '');
      const id = 'P' + smoState.partStaves[0].staffId;
      XmlHelpers.createAttributes(part, { id });
      smoState.measureNumber = 1;
      smoState.tickCount = 0;
      smoState.transposeOffset = 0;
      // A reader reads each part on its own, so each part starts with its divisions, key and time
      smoState.divisions = divisions;
      smoState.keySignature = '';
      smoState.timeSignature = undefined;
      smoState.slurs = [];
      smoState.ties = [];
      smoState.tieds = [];
      smoState.lyricState = {};
      for (smoState.measureIndex = 0; smoState.measureIndex < smoState.partStaves[0].measures.length; ++smoState.measureIndex) {
        const measureElement = nn(part, 'measure', null, '');
        for (smoState.staffPartIx = 0; smoState.staffPartIx < smoState.partStaves.length; ++smoState.staffPartIx) {
          smoState.measureTicks = 0;
          // each staff in a part goes in the same measure element.  If this is a subsequent part, we've already 
          SmoToXml.measure(measureElement, smoState);
        }
        smoState.measureNumber += 1;
      }
    }
    
    return XmlHelpers.withDocumentType(smoSerialize.prettifyXml(dom));
  }  
  /**
   * /score-partwise/part/measure
   * @param measureElement 
   * @param smoState 
   * @returns 
   */
  static measure(measureElement: Element, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const measure = smoState.partStaves[smoState.staffPartIx].measures[smoState.measureIndex];
    const firstStaff = smoState.staffPartIx === 0;
    const lastStaff = smoState.staffPartIx === smoState.partStaves.length - 1;
    // The staves of a part share the measure element.  What belongs to the measure (its number,
    // the system break, the left barline) is written with the first staff, the right barline
    // after the last one.
    if (firstStaff) {
      if (smoState.measureNumber === 1 && measure.isPickup()) {
        smoState.measureNumber = 0;
      }
      XmlHelpers.createAttributes(measureElement, { number: smoState.measureNumber });
      if (measure.getForceSystemBreak()) {
        const printElement = nn(measureElement, 'print', null, '');
        XmlHelpers.createAttributes(printElement, { 'new-system': 'yes' });
      }
      SmoToXml.barline(measureElement, smoState, true);
    }
    SmoToXml.attributes(measureElement, measure, smoState);
    smoState.voiceIndex = 1;
    smoState.beamState = SmoToXml.beamStates.none;
    smoState.beamTicks = 0;
    measure.voices.forEach((voice) => {
      smoState.voiceTickIndex = 0;
      smoState.voice = voice;
      smoState.measureDuration = 0;
      voice.notes.forEach((note) => {
        smoState.note = note;
        // Start wedge before note starts
        SmoToXml.direction(measureElement, smoState, true);
        SmoToXml.note(measureElement, measure, note, smoState);
        // End wedge on next tick
        SmoToXml.direction(measureElement, smoState, false);
      });
      // At the end of a voice, back up to the start of the measure for the next voice, or for the
      // next staff of the part
      const moreVoices = measure.voices.length > smoState.voiceIndex;
      if (moreVoices || !lastStaff) {
        const backupElement = nn(measureElement, 'backup', null, '');
        nn(backupElement, 'duration', { duration: smoState.measureDuration }, 'duration');
      }
      if (moreVoices) {
        smoState.voiceIndex += 1;
      } else if (firstStaff) {
        smoState.tickCount += smoState.measureTicks;
      }
      smoState.measureTicks = 0;
      smoState.measureDuration = 0;
    });
    if (lastStaff) {
      SmoToXml.barline(measureElement, smoState, false);
    }
  }
  /**
   * /score-partwise/part/measure/barline
   * A barline element at the left or right of the measure, from the first staff of the part.  Its
   * children are in the order the schema gives: bar-style, ending, repeat.
   * @param measureElement 
   * @param smoState 
   * @param start true for the left barline
   */
  static barline(measureElement: Element, smoState: SmoState, start: boolean) {
    const nn = XmlHelpers.createTextElementChild;
    const staff = smoState.partStaves[0];
    const measure = staff.measures[smoState.measureIndex];
    const measureIndex = measure.measureNumber.measureIndex;
    const voltas = staff.getVoltasForMeasure(measureIndex).filter((volta) => start ?
      volta?.startSelector?.measure === measureIndex : volta?.endSelector?.measure === measureIndex);
    const numbers = voltas.map((volta) => volta.number);
    let style = '';
    let repeat = '';
    if (start) {
      if (measure.getStartBarline().barline === SmoBarline.barlines.startRepeat) {
        style = 'heavy-light';
        repeat = 'forward';
      }
    } else {
      const endBarline = measure.getEndBarline().barline;
      if (endBarline === SmoBarline.barlines.endBar) {
        style = 'light-heavy';
      } else if (endBarline === SmoBarline.barlines.doubleBar) {
        style = 'light-light';
      } else if (endBarline === SmoBarline.barlines.endRepeat) {
        style = 'light-heavy';
        repeat = 'backward';
      }
    }
    if (!style && !repeat && numbers.length === 0) {
      return;
    }
    const barlineElement = nn(measureElement, 'barline', null, '');
    XmlHelpers.createAttributes(barlineElement, { location: start ? 'left' : 'right' });
    if (style) {
      nn(barlineElement, 'bar-style', { style }, 'style');
    }
    if (numbers.length) {
      const numstr = numbers.join(',');
      const endElement = nn(barlineElement, 'ending', null, '');
      XmlHelpers.createAttributes(endElement, { number: numstr, type: start ? 'start' : 'stop' });
      if (start) {
        // the text the ending shows, '1.' or '1, 2.'
        endElement.textContent = numbers.join(', ') + '.';
      }
    }
    if (repeat) {
      const repeatElement = nn(barlineElement, 'repeat', null, '');
      XmlHelpers.createAttributes(repeatElement, { direction: repeat });
    }
  }

  /**
   * /score-partwise/part/measure/note/tie
   * @param notationsElement 
   * @param smoState 
   */
  static tied(notationsElement: Element, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const staff = smoState.partStaves[smoState.staffPartIx];
    const measure = staff.measures[smoState.measureIndex];
    const getNumberForTie = ((ties: SlurXml[]) => {
      let rv = 1;
      const hash: Record<number, boolean> = {};
      ties.forEach((ss) => {
        hash[ss.number] = true;
      });
      while (rv < 100) {
        if (typeof(hash[rv]) === 'undefined') {
          break;
        }
        rv += 1;
      }
      return rv;
    });
    const selector: SmoSelector = {
      staff: staff.staffId,
      measure: measure.measureNumber.measureIndex,
      voice: smoState.voiceIndex - 1,
      tick: smoState.voiceTickIndex,
      pitches: []
    };
    const starts = staff.getTiesStartingAt(selector) as SmoTie[];
    const ends = staff.getTiesEndingAt(selector) as SmoTie[];
    const remove: SlurXml[] = [];
    const newTies: SlurXml[] = [];
    ends.forEach((tie) => {
      const match = smoState.tieds.find((ss: any) => SmoSelector.eq(ss.startSelector, tie.startSelector) &&
        SmoSelector.eq(ss.endSelector, tie.endSelector));
      if (match) {
        remove.push(match);
        const tieElement = nn(notationsElement, 'tied', null, '');
        XmlHelpers.createAttributes(tieElement, { type: 'stop' });
      }
    });
    smoState.tieds.forEach((tie: any) => {
      if (remove.findIndex((rr) => rr.number === tie.number) < 0) {
        newTies.push(tie);
      }
    });
    smoState.tieds = newTies;
    starts.forEach((tie) => {
      const number = getNumberForTie(smoState.ties);
      smoState.tieds.push({
        startSelector: tie.startSelector,
        endSelector: tie.endSelector,
        number
      });
      const tieElement = nn(notationsElement, 'tied', null, '');
      XmlHelpers.createAttributes(tieElement, { type: 'start' });
    });
  }
  /**
   * /score-partwise/part/measure/note/tie
   * @param noteElement
   * @param smoState 
   */
  static tie(noteElement: Element, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const staff = smoState.partStaves[smoState.staffPartIx];
    const measure = staff.measures[smoState.measureIndex];
    const getNumberForTie = ((ties: SlurXml[]) => {
      let rv = 1;
      const hash: Record<number, boolean> = {};
      ties.forEach((ss) => {
        hash[ss.number] = true;
      });
      while (rv < 100) {
        if (typeof(hash[rv]) === 'undefined') {
          break;
        }
        rv += 1;
      }
      return rv;
    });
    const selector: SmoSelector = {
      staff: staff.staffId,
      measure: measure.measureNumber.measureIndex,
      voice: smoState.voiceIndex - 1,
      tick: smoState.voiceTickIndex,
      pitches: []
    };
    const starts = staff.getTiesStartingAt(selector) as SmoTie[];
    const ends = staff.getTiesEndingAt(selector) as SmoTie[];
    const remove: SlurXml[] = [];
    const newTies: SlurXml[] = [];
    ends.forEach((tie) => {
      const match = smoState.ties.find((ss: any) => SmoSelector.eq(ss.startSelector, tie.startSelector) &&
        SmoSelector.eq(ss.endSelector, tie.endSelector));
      if (match) {
        remove.push(match);
        const tieElement = nn(noteElement, 'tie', null, '');
        XmlHelpers.createAttributes(tieElement, { type: 'stop' });
      }
    });
    smoState.ties.forEach((tie: any) => {
      if (remove.findIndex((rr) => rr.number === tie.number) < 0) {
        newTies.push(tie);
      }
    });
    smoState.ties = newTies;
    starts.forEach((tie) => {
      const number = getNumberForTie(smoState.ties);
      smoState.ties.push({
        startSelector: tie.startSelector,
        endSelector: tie.endSelector,
        number
      });
      const tieElement = nn(noteElement, 'tie', null, '');
      XmlHelpers.createAttributes(tieElement, { type: 'start' });
    });
  }
    /**
   * /score-partwise/part/measure/note/notations/slur
   * @param notationsElement 
   * @param smoState 
   */
  static slur(notationsElement: Element, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const staff = smoState.partStaves[smoState.staffPartIx];
    const measure = staff.measures[smoState.measureIndex];
    // MusicXML numbers slurs 1 to 6.  Take the lowest free number; if all are taken, a slur whose
    // end was never reached gives up its number.
    const getNumberForSlur = ((slurs: SlurXml[]) => {
      for (let rv = 1; rv <= 6; ++rv) {
        if (slurs.findIndex((ss) => ss.number === rv) < 0) {
          return rv;
        }
      }
      const oldest = slurs.shift()!;
      return oldest.number;
    });
    const selector: SmoSelector = {
      staff: staff.staffId,
      measure: measure.measureNumber.measureIndex,
      voice: smoState.voiceIndex - 1,
      tick: smoState.voiceTickIndex,
      pitches: []
    };
    const starts = staff.getSlursStartingAt(selector) as SmoSlur[];
    // a slur can end in the other staff of the part, and it belongs to the staff it starts in
    const ends: SmoSlur[] = [];
    smoState.partStaves.forEach((partStaff) => {
      partStaff.modifiers.forEach((mod) => {
        if (mod.attrs.type === 'SmoSlur' && SmoSelector.sameNote(mod.endSelector, selector) &&
          ends.indexOf(mod as SmoSlur) < 0) {
          ends.push(mod as SmoSlur);
        }
      });
    });
    const remove: SlurXml[] = [];
    const newSlurs: SlurXml[] = [];
    ends.forEach((slur) => {
      const match = smoState.slurs.find((ss: any) => SmoSelector.eq(ss.startSelector, slur.startSelector) &&
        SmoSelector.eq(ss.endSelector, slur.endSelector));
      if (match) {
        remove.push(match);
        const slurElement = nn(notationsElement, 'slur', null, '');
        XmlHelpers.createAttributes(slurElement, { number: match.number, type: 'stop' });
      } else {
        // The slur ends before it starts in the document: it starts in a later staff of the part,
        // in this measure.  A reader matches the start to the stop by its number.
        const number = getNumberForSlur(smoState.slurs);
        smoState.slurs.push({ startSelector: slur.startSelector, endSelector: slur.endSelector, number, stopped: true });
        const slurElement = nn(notationsElement, 'slur', null, '');
        XmlHelpers.createAttributes(slurElement, { number, type: 'stop' });
      }
    });
    smoState.slurs.forEach((slur: any) => {
      if (remove.findIndex((rr) => rr.number === slur.number) < 0) {
        newSlurs.push(slur);
      }
    });
    smoState.slurs = newSlurs;
    starts.forEach((slur) => {
      const stopped = smoState.slurs.find((ss) => ss.stopped && SmoSelector.eq(ss.startSelector, slur.startSelector) &&
        SmoSelector.eq(ss.endSelector, slur.endSelector));
      if (stopped) {
        smoState.slurs = smoState.slurs.filter((ss) => ss !== stopped);
        const slurElement = nn(notationsElement, 'slur', null, '');
        XmlHelpers.createAttributes(slurElement, { number: stopped.number, type: 'start' });
        return;
      }
      const number = getNumberForSlur(smoState.slurs);
      smoState.slurs.push({
        startSelector: slur.startSelector,
        endSelector: slur.endSelector,
        number
      });
      const slurElement = nn(notationsElement, 'slur', null, '');
      XmlHelpers.createAttributes(slurElement, { number: number, type: 'start' });
    });
  }
  /**
   * /score-partwise/measure/note/time-modification
   * /score-partwise/measure/note/tuplet
   */
  static tupletTime(noteElement: Element, timing: XmlNoteTiming) {
    const nn = XmlHelpers.createTextElementChild;
    const timeModification = nn(noteElement, 'time-modification', null, '');
    nn(timeModification, 'actual-notes', { actualNotes: timing.actualNotes.toString() }, 'actualNotes');
    nn(timeModification, 'normal-notes', { normalNotes: timing.normalNotes.toString() }, 'normalNotes');
    if (timing.normalType) {
      nn(timeModification, 'normal-type', timing.normalType, '');
    }
  }
  /**
   * /score-partwise/measure/note/notations/tuplet
   * The bracket of each tuplet that starts or stops on the note.  A tuplet shows numNotes notes of
   * its stem value in the time of totalTicks / stemTicks of them.
   */
  static tupletNotation(notationsElement: Element, note: SmoNote, measure: SmoMeasure, smoState: SmoState) {
    const tuplets: SmoTuplet[] = SmoTupletTree.getTupletHierarchyForNoteIndex(measure.tupletTrees, smoState.voiceIndex - 1, smoState.voiceTickIndex);
    const nn = XmlHelpers.createTextElementChild;
    for (let i = 0; i < tuplets.length; i++) {
      const tuplet: SmoTuplet = tuplets[i];
      if (tuplet.startIndex === smoState.voiceTickIndex) {//START
        const tupletElement = nn(notationsElement, 'tuplet', null, '');
        smoState.currentTupletLevel++;
        XmlHelpers.createAttributes(tupletElement, {
          number: smoState.currentTupletLevel, type: 'start', bracket: tuplet.bracketed ? 'yes' : 'no'
        });
        const tupletType = XmlHelpers.ticksToNoteTypeMap[tuplet.stemTicks] ?? XmlHelpers.closestStemType(tuplet.stemTicks);
        const normal = SmoToXml.tupletNormal(tuplet);
        const tupletActual = nn(tupletElement, 'tuplet-actual', null, '');
        nn(tupletActual, 'tuplet-number', (tuplet.numNotes * normal.den).toString(), '');
        nn(tupletActual, 'tuplet-type', tupletType, '');
        const tupletNormal = nn(tupletElement, 'tuplet-normal', null, '');
        nn(tupletNormal, 'tuplet-number', normal.num.toString(), '');
        nn(tupletNormal, 'tuplet-type', tupletType, '');
      }
    }
    // stops are written inner tuplet first
    for (let i = tuplets.length - 1; i >= 0; i--) {
      const tuplet: SmoTuplet = tuplets[i];
      if (tuplet.endIndex === smoState.voiceTickIndex && smoState.currentTupletLevel > 0) {//STOP
        const tupletElement = nn(notationsElement, 'tuplet', null, '');
        XmlHelpers.createAttributes(tupletElement, {
          number: smoState.currentTupletLevel, type: 'stop'
        });
        smoState.currentTupletLevel--;
      }
    }
  }

  /**
   * /score-partwise/measure/note/pitch
   * @param pitch 
   * @param noteElement 
   */
  static pitch(pitch: Pitch, noteElement: Element) {
    const nn = XmlHelpers.createTextElementChild;
    const accidentalOffset = ['bb', 'b', 'n', '#', '##'];
    const alter = accidentalOffset.indexOf(pitch.accidental) - 2;
    const pitchElement = nn(noteElement, 'pitch', null, '');
    nn(pitchElement, 'step', { letter: pitch.letter.toUpperCase() }, 'letter');
    nn(pitchElement, 'alter', { alter }, 'alter');
    nn(pitchElement, 'octave', pitch, 'octave');
  }
  /**
   * /score-partwise/measure/beam
   * @param noteElement 
   * @param smoState 
   * @returns 
   */
  static beamNote(noteElement: Element, smoState: SmoState) {
    if (!smoState.note) {
      return;
    }
    if (!smoState.voice) {
      return;
    }
    const nn = XmlHelpers.createTextElementChild;
    const note = smoState.note;
    const nextNote = (smoState.voiceTickIndex + 1) >= smoState.voice.notes.length ?
      null : smoState.voice.notes[smoState.voiceTickIndex + 1];
    const exceedTicks = smoState.beamTicks + note.tickCount >= note.beamBeats;
    // don't start a beam on a rest
    if (note.isRest() && smoState.beamState === SmoToXml.beamStates.none) {
      return;
    }
    let toBeam = SmoToXml.beamStates.none;
    if (note.tickCount <= 2048 && !exceedTicks) {
      // Explicit end beam, or no more notes to beam, so stop beam
      if (note.beamState === SmoNote.beamStates.end || nextNote === null) {
        if (smoState.beamState !== SmoToXml.beamStates.none) {
          toBeam = SmoToXml.beamStates.stop;
        }
      } else {
        // else if the next note is beamable, start or continue the beam
        if (nextNote.tickCount <= 2048) {
          toBeam = smoState.beamState === SmoToXml.beamStates.continue ?
            SmoToXml.beamStates.continue : SmoToXml.beamStates.start;
        }
      }
    }
    if (toBeam === SmoToXml.beamStates.start || toBeam === SmoToXml.beamStates.continue) {
      smoState.beamTicks += smoState.note.tickCount;
    } else {
      smoState.beamTicks = 0;
    }
    // slur is start/stop, beam is begin, end, gf
    if (toBeam === SmoToXml.beamStates.start) {
      const beamElement = nn(noteElement, 'beam', { type: 'begin' }, 'type');
      XmlHelpers.createAttributes(beamElement, { number: 1 });
      smoState.beamState = SmoToXml.beamStates.continue;
    } else if (toBeam === SmoToXml.beamStates.continue) {
      const beamElement = nn(noteElement, 'beam', { type: 'continue' }, 'type');
      XmlHelpers.createAttributes(beamElement, { number: 1 });
    } else if ((toBeam === SmoToXml.beamStates.stop) ||
      (toBeam === SmoToXml.beamStates.none && smoState.beamState !== SmoToXml.beamStates.none)) {
      const beamElement = nn(noteElement, 'beam', { type: 'end' }, 'type');
      XmlHelpers.createAttributes(beamElement, { number: 1 });
      smoState.beamState = SmoToXml.beamStates.none;
    }
  }
  /**
   * /score-partwise/measure/direction/direction-type
   * @param measureElement 
   * @param smoState 
   * @param beforeNote 
   */
  static direction(measureElement: Element, smoState: SmoState, beforeNote: boolean) {
    let addDirection = false;
    const nn = XmlHelpers.createTextElementChild;
    const directionElement = measureElement.ownerDocument.createElement('direction');
    const staff = smoState.partStaves[smoState.staffPartIx];
    const measure = staff.measures[smoState.measureIndex];
    const directionChildren: Element[] = [];
    const tempo = measure.getTempo();
    let displayTempo = false;
    if (smoState.tempo) {
      if (tempo.display && measure.measureNumber.measureIndex === 0 && smoState.measureTicks === 0) {
        displayTempo = true;
      } else if (tempo.display && !SmoTempo.eq(smoState.tempo, tempo)) {
        displayTempo = true;
      }
    } else {
      displayTempo = true;
    }
    smoState.tempo = new SmoTempo(tempo);
    if (beforeNote === true && smoState.staffPartIx === 0 && smoState.measureTicks === 0 && smoState.partStaves[0].staffId === 0) {
      const mark: SmoMeasureModifierBase | undefined = measure.getRehearsalMark();
      if (mark) {
        const rmtype = nn(directionElement, 'direction-type', null, '');
        const xmark = (mark as SmoRehearsalMark);
        const rElement = nn(rmtype, 'rehearsal', { mark: measure.getRehearsalMarkText() ?? xmark.symbol }, 'mark');
        XmlHelpers.createAttribute(rElement, 'enclosure', 'square');
        XmlHelpers.createAttribute(directionElement, 'placement', 'above');
        addDirection = true;
      }
    }
    if (beforeNote === true && displayTempo) {
      addDirection = true;
      const tempoBpm = Math.round(tempo.bpm * tempo.beatDuration / 4096);
      const tempoElement = nn(directionElement, 'direction-type', null, '');
      XmlHelpers.createAttribute(directionElement, 'placement', 'above');
      let tempoText = tempo.tempoText;
      if (tempo.tempoMode === SmoTempo.tempoModes.customMode) {
        tempoText = tempo.customText;
      }
      if (tempo.tempoMode === SmoTempo.tempoModes.textMode) {
        nn(tempoElement, 'words', { words: tempoText }, 'words');
      } else if (tempo.tempoMode === SmoTempo.tempoModes.customMode || tempo.tempoMode === SmoTempo.tempoModes.durationMode) {
        const metronomeElement = nn(tempoElement, 'metronome', null, '');
        // the beat is the tempo's beat duration: a dotted quarter in 6/8
        const durationType = XmlHelpers.closestStemType(tempo.beatDuration) ?? 'quarter';
        const beatDots = SmoMusic.smoTicksToVexDots(tempo.beatDuration);
        nn(metronomeElement, 'beat-unit', { beatUnit: durationType}, 'beatUnit');
        for (let dd = 0; dd < beatDots; ++dd) {
          nn(metronomeElement, 'beat-unit-dot', null, '');
        }
        nn(metronomeElement, 'per-minute', { tempo }, 'bpm');
      }
      // Sound is supposed to come last under 'direction' element
      const soundElement = measureElement.ownerDocument.createElement('sound');
      soundElement.setAttribute('tempo', tempoBpm.toString());
      directionChildren.push(soundElement);
    }
    const selector: SmoSelector = {
      staff: staff.staffId,
      measure: measure.measureNumber.measureIndex,
      voice: smoState.voiceIndex - 1,
      tick: smoState.voiceTickIndex,
      pitches: []
    };
    if (!beforeNote) {
      selector.tick -= 1;
    }
    const startWedge = staff.modifiers.find((mod) =>
      SmoSelector.sameNote(mod.startSelector, selector) &&
      (mod.attrs.type === 'SmoStaffHairpin')) as SmoStaffHairpin;
    const endWedge = staff.modifiers.find((mod) =>
      SmoSelector.sameNote(mod.endSelector, selector) &&
      (mod.attrs.type === 'SmoStaffHairpin')) as SmoStaffHairpin;
    // in a part with two staves, a direction says which staff it belongs to
    const directionStaff = (direction: Element) => {
      if (smoState.partStaves.length > 1) {
        nn(direction, 'staff', { staffIx: smoState.staffPartIx + 1 }, 'staffIx');
      }
    };
    if (endWedge && !beforeNote) {
      const wedgeDirection = nn(measureElement, 'direction', null, '');
      const dtype = nn(wedgeDirection, 'direction-type', null, '');
      const wedgeElement = nn(dtype, 'wedge', null, '');
      XmlHelpers.createAttributes(wedgeElement, { type: 'stop', spread: '20' });
      directionStaff(wedgeDirection);
    }
    if (startWedge && beforeNote) {
      const wedgeDirection = nn(measureElement, 'direction', null, '');
      const dtype = nn(wedgeDirection, 'direction-type', null, '');
      const wedgeElement = nn(dtype, 'wedge', null, '');
      const wedgeType = startWedge.hairpinType === SmoStaffHairpin.types.CRESCENDO ?
        'crescendo' : 'diminuendo';
      XmlHelpers.createAttributes(wedgeElement, { type: wedgeType });
      directionStaff(wedgeDirection);
    }
    if (addDirection) {
      measureElement.appendChild(directionElement);
      // the staff comes before the sound element
      directionStaff(directionElement);
      directionChildren.forEach((el) => {
        directionElement.appendChild(el);
      })
    }
  }
  /**
   * /score-partwise/measure/note/lyric
   * @param noteElement 
   * @param smoState 
   */
  static lyric(noteElement: Element, smoState: SmoState) {
    const smoNote = smoState.note!;
    const nn = XmlHelpers.createTextElementChild;
    const lyrics = smoNote.getTrueLyrics() as SmoLyric[];
    lyrics.forEach((lyric) => {
      let syllabic = 'single';
      if (lyric.isHyphenated() === false && lyric.isDash() === false) {
        if (smoState.lyricState[lyric.verse] === 'begin') {
          syllabic = 'end';
        } // else stays single
      } else {
        if (lyric.isHyphenated()) {
          syllabic = smoState.lyricState[lyric.verse] === 'begin' ?
            'middle' : 'begin';
        } else if (lyric.isDash()) {
          syllabic = 'middle';
        }
      }
      smoState.lyricState[lyric.verse] = syllabic;
      const lyricElement = nn(noteElement, 'lyric', null, '');
      XmlHelpers.createAttribute(lyricElement, 'number', lyric.verse + 1);
      XmlHelpers.createAttribute(lyricElement, 'placement', 'below');
      XmlHelpers.createAttribute(lyricElement, 'default-y',
        -80 - 10 * lyric.verse);
      nn(lyricElement, 'syllabic', syllabic, '');
      nn(lyricElement, 'text', lyric.getText(), '');
    });
  }
  /**
   * /score-partwise/measure/note
   * @param measureElement 
   * @param smoState 
   */
  /**
   * /score-partwise/measure/note/accidental
   * Only a courtesy accidental is written; a reader works out the others from the key and the
   * alter of the pitch.
   */
  static accidental(pitch: Pitch, noteElement: Element) {
    if (!pitch.cautionary) {
      return;
    }
    const names: Record<string, string> = {
      'bb': 'flat-flat', 'b': 'flat', 'n': 'natural', '#': 'sharp', '##': 'double-sharp'
    };
    const name = names[pitch.accidental] ?? 'natural';
    const accidentalElement = XmlHelpers.createTextElementChild(noteElement, 'accidental', name, '');
    XmlHelpers.createAttributes(accidentalElement, { cautionary: 'yes' });
  }
  /**
   * /score-partwise/measure/note/grace
   * The grace notes of a note come before it, and take no time.
   */
  static graceNotes(measureElement: Element, note: SmoNote, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const graceNotes = note.getGraceNotes();
    graceNotes.forEach((graceNote, graceIx) => {
      const ticks = graceNote.tickCount();
      const type = XmlHelpers.closestStemType(ticks);
      graceNote.pitches.forEach((pitch, pitchIx) => {
        const noteElement = nn(measureElement, 'note', null, '');
        const graceElement = nn(noteElement, 'grace', null, '');
        if (graceNote.slash) {
          XmlHelpers.createAttributes(graceElement, { slash: 'yes' });
        }
        if (pitchIx > 0) {
          nn(noteElement, 'chord', null, '');
        }
        SmoToXml.pitch(pitch, noteElement);
        nn(noteElement, 'voice', { voice: smoState.voiceIndex }, 'voice');
        nn(noteElement, 'type', type, '');
        for (let j = 0; j < graceNote.dots; ++j) {
          nn(noteElement, 'dot', null, '');
        }
        SmoToXml.accidental(pitch, noteElement);
        if (smoState.partStaves.length > 1) {
          nn(noteElement, 'staff', { staffIx: smoState.staffPartIx + 1 }, 'staffIx');
        }
        // several eighth grace notes, or shorter, share a beam
        if (pitchIx === 0 && graceNotes.length > 1 && ticks <= 2048) {
          const beamType = graceIx === 0 ? 'begin' : (graceIx === graceNotes.length - 1 ? 'end' : 'continue');
          const beamElement = nn(noteElement, 'beam', beamType, '');
          XmlHelpers.createAttributes(beamElement, { number: 1 });
        }
      });
    });
  }
  /**
   * /score-partwise/measure/note
   * One note element for each pitch of the note; the pitches after the first are the chord.
   * @param measureElement 
   * @param measure 
   * @param note 
   * @param smoState 
   */
  static note(measureElement: Element, measure: SmoMeasure, note: SmoNote, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    let i = 0;
    SmoToXml.graceNotes(measureElement, note, smoState);
    const timing = SmoToXml.noteTiming(note, measure, smoState.voiceIndex - 1, smoState.voiceTickIndex);
    const duration = SmoToXml.durationInDivisions(timing.duration, smoState.divisions);
    const tuplet = SmoTupletTree.getTupletForNoteIndex(measure.tupletTrees, smoState.voiceIndex - 1, smoState.voiceTickIndex);
    // the note takes its time once, not once for each pitch of a chord
    smoState.measureTicks += note.tickCount;
    smoState.measureDuration += duration;
    // a slash shows the rhythm only: one head on the middle line of the staff, without a stem
    const isSlash = note.isSlash();
    const pitchCount = isSlash ? 1 : note.pitches.length;
    const headStemTicks = XmlHelpers.noteTypesToSmoMap[timing.type] ?? note.stemTicks;
    const noteHead = isSlash ? { value: 'slash' } : XmlHelpers.noteHeadToXml(note.noteHead, headStemTicks);
    for (i = 0; i < pitchCount; ++i) {
      let j = 0;
      const noteElement = nn(measureElement, 'note', null, '');
      const isChord = i > 0;
      if (note.isHidden()) {
        XmlHelpers.createAttributes(noteElement, { 'print-object': 'no' });
      }
      if (isChord) {
        nn(noteElement, 'chord', null, '');
      }
      if (note.isRest()) {
        const restElement = nn(noteElement, 'rest', null, '');
        const step = { letter: note.pitches[i].letter.toUpperCase() };
        nn(restElement, 'display-step', step, 'letter');
        nn(restElement, 'display-octave', { ...note.pitches[i] }, 'octave');
      } else if (isSlash) {
        SmoToXml.pitch(SmoMeasure.defaultPitchForClef[measure.clef] ?? note.pitches[0], noteElement);
      } else {
        SmoToXml.pitch(note.pitches[i], noteElement);
      }
      nn(noteElement, 'duration', { duration }, 'duration');
      SmoToXml.tie(noteElement, smoState);
      nn(noteElement, 'voice', { voice: smoState.voiceIndex }, 'voice');
      nn(noteElement, 'type', { type: timing.type }, 'type');
      for (j = 0; j < timing.dots; ++j) {
        nn(noteElement, 'dot', null, '');
      }
      if (note.noteType === 'n') {
        SmoToXml.accidental(note.pitches[i], noteElement);
      }
      // time modification (tuplet) comes before notations which have tuplet beaming rules
      // also before stem
      if (tuplet) {
        SmoToXml.tupletTime(noteElement, timing);
      }
      if (isSlash) {
        nn(noteElement, 'stem', { direction: 'none' }, 'direction');
      } else if (note.flagState === SmoNote.flagStates.up) {
        nn(noteElement, 'stem', { direction: 'up' }, 'direction');
      } else if (note.flagState === SmoNote.flagStates.down) {
        nn(noteElement, 'stem', { direction: 'down' }, 'direction');
      }
      if (noteHead && !note.isRest()) {
        const headElement = nn(noteElement, 'notehead', noteHead, 'value');
        if (noteHead.filled) {
          XmlHelpers.createAttributes(headElement, { filled: noteHead.filled });
        }
      }
      // stupid musicxml requires beam to be last.
      const notationsElement = noteElement.ownerDocument.createElement('notations');
      // If a multi-part staff, we need to include 'staff' element
      if (smoState.partStaves.length > 1) {
        nn(noteElement, 'staff', { staffIx: smoState.staffPartIx + 1 }, 'staffIx');
      }
      if (!isChord) {
        SmoToXml.beamNote(noteElement, smoState);
      }
      if (!isChord) {
        SmoToXml.slur(notationsElement, smoState);
      }
      SmoToXml.tied(notationsElement, smoState);
      // a chord starts or ends a tuplet once, on its first note
      if (tuplet && !isChord) {
        SmoToXml.tupletNotation(notationsElement, note, measure, smoState);
      }
      const ornaments = note.getOrnaments();
      if (ornaments.length) {
        const ornamentsElement = noteElement.ownerDocument.createElement('ornaments');
        ornamentsElement.textContent = '\n';
        ornaments.forEach((ornament) => {
          if (SmoOrnament.xmlOrnaments[ornament.ornament]) {
            const sub = nn(ornamentsElement, SmoOrnament.xmlOrnaments[ornament.ornament], null, '');
            XmlHelpers.createAttribute(sub, 'placement', 'above');
          }
        });
        if (ornamentsElement.children.length) {
          notationsElement.appendChild(ornamentsElement);
        }
      }
      const position = note.tabNote?.positions[i];
      if (!note.isRest() && position && note.tabNote?.positions.length === note.pitches.length) {
        const technical = nn(notationsElement, 'technical', null, '');
        nn(technical, 'string', position, 'string');
        nn(technical, 'fret', position, 'fret');
      }
      const jazzOrnaments = note.getJazzOrnaments();
      const articulations = note.articulations;
      if (jazzOrnaments.length || articulations.length) {
        const articulationsElement = noteElement.ownerDocument.createElement('articulations');
        jazzOrnaments.forEach((ornament) => {
          if (SmoOrnament.xmlJazz[ornament.ornament]) {
            nn(articulationsElement, SmoOrnament.xmlJazz[ornament.ornament], null, '');
          }
        });
        articulations.forEach((articulation) => {
          if (SmoArticulation.xmlArticulations[articulation.articulation]) {
            nn(articulationsElement, SmoArticulation.xmlArticulations[articulation.articulation], null, '');
          }
        });
        if (articulationsElement.children.length) {
          notationsElement.append(articulationsElement);
        }
      }
      if (notationsElement.children.length) {
        noteElement.appendChild(notationsElement);
      }
      // stupid musicxml requires beam to be laster.
      if (!isChord) {
        SmoToXml.lyric(noteElement, smoState);
      }
    }
    smoState.voiceTickIndex += 1;
  }
  /**
   * /score-partwise/measure/attributes/key
   * @param attributesElement 
   * @param smoState 
   * @returns 
   */
  static key(attributesElement: Element, measure: SmoMeasure, smoState: SmoState) {
    let fifths = 0;
    if (smoState.keySignature && measure.keySignature === smoState.keySignature) {
      return; // no key change
    }
    const flats = SmoMusic.getFlatsInKeySignature(measure.keySignature);
    const nn = XmlHelpers.createTextElementChild;
    if (flats > 0) {
      fifths = -1 * flats;
    } else {
      fifths = SmoMusic.getSharpsInKeySignature(measure.keySignature);
    }
    const keyElement = nn(attributesElement, 'key', null, '');
    nn(keyElement, 'fifths', { fifths }, 'fifths');
    nn(keyElement, 'mode', { mode: 'major' }, 'major');
    smoState.keySignature = measure.keySignature;
  }
  /**
   * /score-partwise/part/measure/attributes/time
   * @param attributesElement 
   * @param smoState 
   * @returns 
   */
  static time(attributesElement: Element, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const staff = smoState.partStaves[smoState.staffPartIx];
    const measure = staff.measures[smoState.measureIndex];
    const currentTs = (smoState.timeSignature as SmoTimeSignature) ?? null;
    if (currentTs !== null && SmoTimeSignature.equal(currentTs, measure.timeSignature)) {
      return;
    }
    smoState.timeSignature = measure.timeSignature;
    const time = { beats: measure.timeSignature.actualBeats, beatType: measure.timeSignature.beatDuration };
    const timeElement = nn(attributesElement, 'time', null, '');
    nn(timeElement, 'beats', time, 'beats');
    nn(timeElement, 'beat-type', time, 'beatType');
    smoState.timeSignature = measure.timeSignature;
  }
  /**
   * /score-partwise/part/measure/attributes/clef
   * @param attributesElement 
   * @param smoState 
   * @returns 
   */
  static clef(attributesElement: Element, smoState: SmoState) {
    smoState.partStaves.forEach((staff, staffIx) => {
      const measure = staff.measures[smoState.measureIndex];
      let clefChange: Clef | null = null;
      if (smoState.measureIndex === 0) {
        // all the part's clefs are given once, with the first staff
        if (smoState.staffPartIx === 0) {
          clefChange = measure.clef;
        }
      } else if (staffIx === smoState.staffPartIx) {
        // a clef change, with its own staff
        const prevMeasure = staff.measures[smoState.measureIndex - 1];
        if (prevMeasure.clef !== measure.clef) {
          clefChange = measure.clef;
        }
      }
      if (clefChange) {
        const nn = XmlHelpers.createTextElementChild;
        const xmlClef = SmoMusic.clefSigns[clefChange] ?? SmoMusic.clefSigns['treble'];
        const clefElement = nn(attributesElement, 'clef', null, '');
        nn(clefElement, 'sign', xmlClef.sign, 'sign');
        if (typeof(xmlClef.line) !== 'undefined') {
          nn(clefElement, 'line', xmlClef, 'line');
        }
        if (typeof(xmlClef.octave) !== 'undefined') {
          nn(clefElement, 'clef-octave-change', xmlClef, 'octave');
        }
        if (smoState.partStaves.length > 1) {
          XmlHelpers.createAttribute(clefElement,  'number', (staffIx + 1).toString());
        }
      }
    });
  }
  /**
   * /score-partwise/part/measure/attributes
   * @param measureElement 
   * @param smoState 
   */
  static attributes(measureElement: Element, measure: SmoMeasure, smoState: SmoState) {
    const nn = XmlHelpers.createTextElementChild;
    const attributesElement = measureElement.ownerDocument.createElement('attributes');
    // each part gives its divisions at its start
    if (smoState.measureIndex === 0 && smoState.staffPartIx === 0) {
      nn(attributesElement, 'divisions', { divisions: smoState.divisions }, 'divisions');
    }
    SmoToXml.key(attributesElement, measure, smoState);
    SmoToXml.time(attributesElement, smoState);
    // only call out number of staves in a part at the beginning of the part
    if (smoState.measureIndex === 0 && smoState.staffPartIx === 0) {
      SmoToXml.staves(attributesElement, smoState);
    }
    SmoToXml.clef(attributesElement, smoState);
    // transposition is for the whole part
    if (smoState.staffPartIx === 0) {
      SmoToXml.transpose(attributesElement, smoState);
    }
    if (attributesElement.children.length > 0) {
      // don't add an empty attributes element
      measureElement.appendChild(attributesElement);
    }
  }
  static staves(attributesElement: Element, smoState: SmoState) {
    const staff = smoState.partStaves[smoState.staffPartIx];
    const staffCount = staff.partInfo.stavesAfter > 0 ? 2 : 1;
    const nn = XmlHelpers.createTextElementChild;
    nn(attributesElement, 'staves', { staffCount: staffCount.toString() }, 'staffCount');
  }
  /**
   * /score-partwise/part/measure/attributes/transpose
   * @param attributesElement
   * @param smoState 
   * @returns 
   */
  /**
   * The diatonic steps of a transposition of some semitones, for the commonly used intervals: a Bb
   * instrument sounds a major second (2 semitones, 1 step) below its written pitch, an Eb alto saxophone
   * a major sixth (9 semitones, 5 steps).  The tritone is an augmented fourth.
   */
  static diatonicSteps(semitones: number): number {
    const steps = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
    const sign = semitones < 0 ? -1 : 1;
    const abs = Math.abs(semitones);
    return sign * (steps[abs % 12] + 7 * Math.floor(abs / 12));
  }
  static transpose(attributesElement: Element, smoState: SmoState) {
    const staff = smoState.partStaves[smoState.staffPartIx];
    const measure = staff.measures[smoState.measureIndex];
    if (measure.transposeIndex !== smoState.transposeOffset) {
      smoState.transposeOffset = measure.transposeIndex;
      const nn = XmlHelpers.createTextElementChild;
      const xposeElement = nn(attributesElement, 'transpose', null, '');
      // the written pitch is transposeIndex semitones above the sounding pitch.  Readers like Finale
      // spell the sounding pitches from the diatonic steps.  More than an octave is an octave change.
      const semitones = measure.transposeIndex * -1;
      const octaves = Math.trunc(semitones / 12);
      const within = semitones - 12 * octaves;
      nn(xposeElement, 'diatonic', { steps: SmoToXml.diatonicSteps(within).toString() }, 'steps');
      nn(xposeElement, 'chromatic', { offset: within.toString() }, 'offset');
      if (octaves !== 0) {
        nn(xposeElement, 'octave-change', { octaves: octaves.toString() }, 'octaves');
      }
    }
  }
}
