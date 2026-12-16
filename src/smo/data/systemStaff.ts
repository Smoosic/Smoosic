// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
/**
 * Classes to support a {@link SmoSystemStaff}, which is a container for measures and
 * staff modifiers.
 * @module /smo/data/systemStaff
 * **/
import { SmoObjectParams, SmoAttrs, MeasureNumber, getId, 
   Pitch, ElementLike, measureMapForAddDelete } from './common';
import { SmoMusic } from './music';
import { SmoMeasure, SmoMeasureParamsSer } from './measure';
import { SmoMeasureFormat, SmoRehearsalMark, SmoRehearsalMarkParams, SmoTempoParams, SmoVolta, SmoBarline } from './measureModifiers';
import { SmoInstrumentParams, StaffModifierBase, SmoInstrument, SmoInstrumentMeasure, SmoInstrumentStringParams, SmoInstrumentNumParams, 
  SmoTie, SmoPedalMarking, SmoStaffTextBracket, SmoStaffTextBracketParamsSer, 
  StaffModifierBaseSer, SmoTabStave, SmoStaffHairpin, TieLine,
  SmoInstrumentBooleanParams } from './staffModifiers';
import { SmoPartInfo, SmoPartInfoParamsSer } from './partInfo';
import { SmoTextGroup } from './scoreText';
import { SmoSelector } from '../xform/selections';
import { SmoBeamer } from '../xform/beamers';
import { smoSerialize } from '../../common/serializationHelpers';
import { FontInfo } from '../../common/vex';
/**
 * indicate that we need to serialize the key signature, etc.
 * maps beause we are going to be deserializing again in a different score
 * @category SmoObject
 */
export interface SmoStaffSerializationOptions {
  skipMaps: boolean,
  preserveIds: boolean,
  transposeInstruments: boolean
}
/**
 * Constructor parameters for {@link SmoSystemStaff}.
 * Usually you will call
 * {@link SmoSystemStaff.defaults}, and modify the parameters you need to change,
 * or get the defaults from an existing staff
 * @param renumberingMap For alternate number, pickups, etc.
 * @param keySignatureMap map of keys to measures
 * @param measureInstrumentMap map of instruments to staves
 * @param measures array of {@link SmoMeasure}
 * @param modifiers slurs and such
 * @param partInfo 
 * @category SmoObject
 */
export interface SmoSystemStaffParams {
  /* the index of the staff in the score */
  staffId: number,
  /**
   *   For alternate number, pickups, etc.
   * */ 
  renumberingMap: Record<number, number>,
  /**
   * map of keys to measures 
   */
  keySignatureMap: Record<number, string>,
  /* map of instruments to staves */
  measureInstrumentMap: Record<number, SmoInstrumentParams>,
  /**
   * array of {@link SmoMeasure})
   */
  measures: SmoMeasure[],
  /** 
   * modifiers slurs and such
   * */ 
  modifiers: StaffModifierBase[],
  /**
   * information about the part
   */
  partInfo?: SmoPartInfo;
  /**
   * text lines
   */
  textBrackets?: SmoStaffTextBracket[];
  /**
   *guitar tablature
   */
  tabStaves: SmoTabStave[]
}
/**
 * Serialized components of a stave
 * @category serialization
 */
export interface SmoSystemStaffParamsSer {  
  /**
   * class name
   */
  ctor: string,
  /**
   * index of the staff
   */
  staffId: number,
  /**
   * map of measure numbers vs. indices of measures
   */
  renumberingMap?: Record<number, number>,
  /**
   * locations of key signature changes
   */
  keySignatureMap?: Record<number, string>,
  /**
   * map of measures to instruments (clef, transpose, sounds)
   */
  measureInstrumentMap: Record<number, SmoInstrumentParams>,
  /**
   * measure container
   */
  measures: SmoMeasureParamsSer[],
  /**
   * array of modifiers like slurs
   */
  modifiers: StaffModifierBaseSer[],
  /**
   * Associated part information for this stave
   */
  partInfo: SmoPartInfoParamsSer;
  /**
   * text brackets are another kind of modifier
   */
  textBrackets: SmoStaffTextBracketParamsSer[];
  /**
   * guitar tablature
   */
  tabStaves: SmoTabStave[];
}

function isSmoSystemStaffParamsSer(params: Partial<SmoSystemStaffParamsSer>):params is SmoSystemStaffParamsSer {
  if (!(typeof(params.ctor) === 'string' && params.ctor === 'SmoSystemStaff')) {
    return false;
  }
  if (!(Array.isArray(params.measures))) {
    return false;
  }
  return true;
}
/**
 * A staff is a line of music that can span multiple measures.
 * A system is a line of music for each staff in the score.  So a staff
 * spans multiple systems.
 * A staff modifier connects 2 points in the staff.
 * @category SmoObject
 * */
export class SmoSystemStaff implements SmoObjectParams {
  /**
   * Gets the instrument assigned to a given measure
   * @param measureInstrumentMap
   * @param measureIndex 
   * @returns 
   */
  static getStaffInstrument(measureInstrumentMap: Record<number, SmoInstrument>, measureIndex: number) {
    const keyar: string[] = Object.keys(measureInstrumentMap);
    let fit = 0;
    keyar.forEach((key) => {
      const numkey = parseInt(key, 10);
      if (numkey <= measureIndex && numkey > fit) {
        fit = numkey;
      }
    });
    return measureInstrumentMap[fit];
  }
  static getStaffInstrumentArray(measureInstrumentMap: Record<number, SmoInstrumentParams>): SmoInstrumentMeasure[] {
    const rv: SmoInstrumentMeasure[] = [];
    const keyar: string[] = Object.keys(measureInstrumentMap);
    keyar.forEach((key) => {
      const measureIndex = parseInt(key, 10);
      rv.push({ measureIndex, instrument: measureInstrumentMap[measureIndex] });
    });
    return rv;
  }
  staffId: number = 0;
  renumberingMap: Record<number, number> = {};
  keySignatureMap: Record<number, string> = {};
  partInfo: SmoPartInfo;
  measureInstrumentMap: Record<number, SmoInstrument> = {};
  measures: SmoMeasure[] = [];
  modifiers: StaffModifierBase[] = [];
  textBrackets: SmoStaffTextBracket[] = [];
  bracketMap: Record<number, ElementLike[]> = {};
  tabStaves: SmoTabStave[] = [];
  attrs: SmoAttrs = {
    id: '',
    type: 'SmoSystemStaff'
  }
  ctor: string = 'SmoSystemStaff';
  _mappedStaffId: number = 0;

  // ### defaults
  // default values for all instances
  static get defaults(): SmoSystemStaffParams {
    return JSON.parse(JSON.stringify({
      staffId: 0,
      renumberingMap: {},
      keySignatureMap: {},
      measureInstrumentMap: {},
      textBrackets: [],
      measures: [],
      modifiers: [],
      tabStaves: []
    }));
  }
  setMappedStaffId(value: number) {
    this._mappedStaffId = value;
  }
  getMappedStaffId(): number {
    return this._mappedStaffId;
  }

  constructor(params: SmoSystemStaffParams) {
    this.staffId = params.staffId;
    this.measures = params.measures;
    this.modifiers = [];
    this.textBrackets = [];
    // text brackets are kept in textBrackets only, even when they are given with the other modifiers
    this._setRenderableModifiers(params.modifiers.concat(params.textBrackets ?? []));
    this.renumberingMap = params.renumberingMap;
    this.tabStaves = params.tabStaves;
    if (!params.measureInstrumentMap) {
        params.measureInstrumentMap = {};
        const defs = SmoInstrument.defaults;
        const ii: SmoInstrument = new SmoInstrument(defs);
        params.measureInstrumentMap[0] = ii;
    }
    if (Object.keys(params.measureInstrumentMap).length === 0) {
      const instrument = new SmoInstrument(SmoInstrument.defaults);
      instrument.startSelector.staff = instrument.endSelector.staff = this.staffId;
      instrument.endSelector.measure = this.measures.length - 1;
      this.measureInstrumentMap[0] = instrument;
    } else {
      const keys = Object.keys(params.measureInstrumentMap);
      keys.forEach((p, ix) => {
        const pnum = parseInt(p, 10);
        const instrument = new SmoInstrument(params.measureInstrumentMap[pnum]);
        instrument.startSelector.staff = instrument.endSelector.staff = this.staffId;

        // Make sure transposition goes to the end stave of the song.
        if (ix === keys.length - 1) {
          instrument.endSelector.measure = this.measures.length - 1;
        }
        this.measureInstrumentMap[pnum] = instrument;
      });
    }
    this.consolidateInstruments();
    if (this.measures.length) {
      this.numberMeasures();
    }
    this.attrs = {
      id: getId().toString(),
      type: 'SmoSystemStaff'
    };
    if (params.partInfo) {
      this.partInfo = params.partInfo;
    } else {
      const staveNo = this.staffId + 1;
      const partDefs = SmoPartInfo.defaults;
      partDefs.partName = 'Staff ' + staveNo;
      partDefs.partAbbreviation = staveNo.toString() + '.';
      this.partInfo = new SmoPartInfo(partDefs);
    }
  }
  /**
   * records need to be serialized separately from other elements in parameters
   *
   * @static
   * @type {string[]}
   * @memberof SmoSystemStaff
   */
  static serializableElements: string[] = ['ctor', 'staffId'];
  static recordElements: string[] = ['renumberingMap', 'keySignatureMap', 'measureInstrumentMap'];
  
  // ### defaultParameters
  // the parameters that get saved with the score.
  static get defaultParameters() {
    return [
      'renumberingMap', 'keySignatureMap', 'instrumentInfo'];
  }

  get renderableModifiers() {
    const rv: StaffModifierBase[] = 
      this.modifiers.concat(this.textBrackets);
    return rv;
  }
  // ### serialize
  // JSONify self.
  serialize(options: SmoStaffSerializationOptions): SmoSystemStaffParamsSer {
    const params: Partial<SmoSystemStaffParamsSer> = {
      ctor: 'SmoSystemStaff',
      tabStaves: []
    };
    if (!options.skipMaps) {
      smoSerialize.serializedMerge(SmoSystemStaff.defaultParameters, this, params);
    }
    params.measures = [];
    params.measureInstrumentMap = {};
    const ikeys: string[] = Object.keys(this.measureInstrumentMap);
    this.tabStaves.forEach((ts) => {
      params.tabStaves?.push(ts.serialize());
    });
    ikeys.forEach((ikey: string) => {
      params.measureInstrumentMap![parseInt(ikey, 10)] = this.measureInstrumentMap[parseInt(ikey, 10)].serialize();
    });
    this.measures.forEach((measure) => {
      const mp = measure.serialize();
      if (!options.transposeInstruments) {
        mp.transposeIndex = 0;
      }
      params.measures!.push(mp);
    });
    params.modifiers = [];
    this.modifiers.forEach((modifier) => {
      const ser = options.preserveIds ? modifier.serializeWithId() : modifier.serialize();
      params.modifiers!.push(ser);
    });
    this.textBrackets.forEach((bracket) => {
      const ser = options.preserveIds ? bracket.serializeWithId() : bracket.serialize();
      params.modifiers!.push(ser);
    });
    params.partInfo = this.partInfo.serialize();
    if (!isSmoSystemStaffParamsSer(params)) {
      throw ('bad staff ' + JSON.stringify(params));
    }
    return params;
  }
  /**
   * A single `pitches` entry in a slur's selector points at a grace note.  Slurs saved before that
   * sometimes kept the pitch that was selected when the slur was made.  On a note without grace notes
   * the entry can't mean a grace note, so clear it; then adding a grace note later doesn't move the slur.
   * @param slur the slur being loaded
   * @param staffId the staff being loaded
   * @param measures the staff's measures
   */
  static clearStaleSlurPitches(slur: StaffModifierBase, staffId: number, measures: SmoMeasure[]) {
    [slur.startSelector, slur.endSelector].forEach((selector) => {
      if (!selector || !Array.isArray(selector.pitches) || selector.pitches.length === 0 || selector.staff !== staffId) {
        return;
      }
      const note = measures[selector.measure]?.voices[selector.voice ?? 0]?.notes[selector.tick];
      if (note && note.graceNotes.length === 0) {
        selector.pitches = [];
      }
    });
  }
  // ### deserialize
  // parse formerly serialized staff.
  static deserialize(jsonObj: SmoSystemStaffParamsSer, transposeInstruments: boolean): SmoSystemStaff {
    const params: SmoSystemStaffParams = SmoSystemStaff.defaults;
    params.staffId = jsonObj.staffId ?? 0;
    params.measures = [];
    params.modifiers = [];
    params.textBrackets = [];
    params.renumberingMap = jsonObj.renumberingMap ?? {};
    if (jsonObj.tabStaves) {
      jsonObj.tabStaves.forEach((ts) => {
        params.tabStaves.push(StaffModifierBase.deserialize(ts));
      });
    }
    if (jsonObj.partInfo) {
      // Deserialize the text groups first
      const tgs: SmoTextGroup[] = [];
      jsonObj.partInfo.textGroups.forEach((tgSer: any) => {
        tgs.push(SmoTextGroup.deserializePreserveId(tgSer));
      });
      jsonObj.partInfo.textGroups = tgs;
      params.partInfo = SmoPartInfo.deserialize(jsonObj.partInfo);
    }
    // Up-convert legacy instrument info, which was split between different objects
    if (!jsonObj.measureInstrumentMap) {
      const jsonLegacy = jsonObj as any;
      if (jsonLegacy.instrumentInfo) {
        const defs = SmoInstrument.defaults;
        defs.keyOffset = jsonLegacy.instrumentInfo.keyOffset;
        defs.clef = jsonLegacy.instrumentInfo.clef;
        defs.instrumentName = jsonLegacy.instrumentInfo.instrumentName;
        const ii: SmoInstrument = new SmoInstrument(defs);
        params.measureInstrumentMap = { 0: ii };
      } else {
        const ii: SmoInstrument = new SmoInstrument(SmoInstrument.defaults);
        params.measureInstrumentMap = { 0: ii };
      }
      params.measureInstrumentMap[0].startSelector.staff = params.staffId;
      params.measureInstrumentMap[0].endSelector.staff = params.staffId;
      params.measureInstrumentMap[0].endSelector.measure = jsonObj.measures.length - 1;
      params.measureInstrumentMap[0].keyOffset = jsonObj.measures[0].transposeIndex ?? 0;
    } else {
      const ikeys = Object.keys(jsonObj.measureInstrumentMap);
      ikeys.forEach((ikey) => {
        const ix = parseInt(ikey, 10);
        const inst = jsonObj.measureInstrumentMap[ix];
        const defs = SmoInstrument.defaults;
        SmoInstrumentStringParams.forEach((str) => {
          if (typeof(inst[str]) === 'string') {
            defs[str] = inst[str] as any;
          }
        });
        SmoInstrumentNumParams.forEach((str) => {
          if (typeof(inst[str]) === 'number') {
            defs[str] = inst[str];
          }
        });
        SmoInstrumentBooleanParams.forEach((str) => {
          if (typeof(inst[str]) === 'boolean') {
            defs[str] = inst[str];
          }
        });
        if (typeof(inst.startSelector) !== 'undefined') {
          defs.startSelector = inst.startSelector;
        }
        if (typeof(inst.endSelector) !== 'undefined') {
          defs.endSelector = inst.endSelector;
        }
        params.measureInstrumentMap[ix] = new SmoInstrument(defs);
      });
    }
    const instrumentAr = SmoSystemStaff.getStaffInstrumentArray(params.measureInstrumentMap);
    let curInstrumentIndex = 0;
    jsonObj.measures.forEach((measureObj: any) => {
      const measureIndex = measureObj.measureNumber?.measureIndex ?? 0;
      if (instrumentAr.length > (curInstrumentIndex + 1) && measureIndex >=
        instrumentAr[curInstrumentIndex + 1].measureIndex) {
        curInstrumentIndex += 1;
      }
      // The instrument's enharmonic key choice names the part key the measure is given
      measureObj.enharmonicKey = instrumentAr[curInstrumentIndex]?.instrument.enharmonicKey ?? false;
      const measure = SmoMeasure.deserialize(measureObj);
      if (transposeInstruments) {
        measure.transposeIndex = instrumentAr[curInstrumentIndex].instrument.keyOffset;
      }
      measure.lines = instrumentAr[curInstrumentIndex].instrument.lines;
      params.measures.push(measure);
    });
    if (jsonObj.modifiers) {
      jsonObj.modifiers.forEach((modParams: any) => {
        const mod = StaffModifierBase.deserialize(modParams);
        if (modParams.attrs?.id) {
          mod.attrs.id = modParams.attrs.id;
        }
        mod.associatedStaff = jsonObj.staffId;
        if (mod.ctor === 'SmoStaffTextBracket') {
          params.textBrackets!.push(mod as SmoStaffTextBracket);
        } else {
          if (mod.ctor === 'SmoSlur') {
            SmoSystemStaff.clearStaleSlurPitches(mod, params.staffId, params.measures);
          }
          params.modifiers.push(mod);
        }
      });
    }
    const rv = new SmoSystemStaff(params);
    return rv;
  }
  /**
   * We have created a score with staff mappings.  Update the selectors in staff modifiers so that
   * 'from' in the staff slot is 'to'
   */
  mapStaffFromTo(from: number, to: number) {
    if (from === to) {
      return;
    }
    this.modifiers.forEach((mod) => {
      if (mod.startSelector.staff === from) {
        mod.startSelector.staff = to;
      }
      if (mod.endSelector.staff === from) {
        mod.endSelector.staff = to;
      }
      mod.associatedStaff = to; // this.staffId will remap to 'to' value
    });
    this.textBrackets.forEach((mod: SmoStaffTextBracket) => {
      if (mod.startSelector.staff === from) {
        mod.startSelector.staff = to;
      }
      if (mod.endSelector.staff === from) {
        mod.endSelector.staff = to;
      }
      mod.associatedStaff = to; // this.staffId will remap to 'to' value
    });
  }
  /**
   * A staff was inserted above this one, or removed.  Everything on this staff that refers to a staff
   * number at or beyond `fromIndex` moves by `delta`: modifiers, text brackets, tab staves and
   * instrument selectors.
   * @param fromIndex the staff numbers that are this large or larger move
   * @param delta how far they move
   */
  shiftStaffReferences(fromIndex: number, delta: number) {
    const shift = (selector: SmoSelector) => {
      if (selector.staff >= fromIndex) {
        selector.staff += delta;
      }
    };
    const shiftModifier = (mod: StaffModifierBase | SmoStaffTextBracket) => {
      shift(mod.startSelector);
      shift(mod.endSelector);
      if (mod.associatedStaff >= fromIndex) {
        mod.associatedStaff += delta;
      }
    };
    this.modifiers.forEach(shiftModifier);
    this.textBrackets.forEach(shiftModifier);
    this.tabStaves.forEach((ts) => {
      shift(ts.startSelector);
      shift(ts.endSelector);
    });
    Object.keys(this.measureInstrumentMap).forEach((key) => {
      const instrument = this.measureInstrumentMap[parseInt(key, 10)];
      shift(instrument.startSelector);
      shift(instrument.endSelector);
    });
  }
  updateMeasureFormatsForPart() {
    this.measures.forEach((measure, mix) => {
      if (this.partInfo.measureFormatting[mix]) {
        measure.format = new SmoMeasureFormat(this.partInfo.measureFormatting[mix]);
      } else {
        measure.format = new SmoMeasureFormat(SmoMeasureFormat.defaults);
      }
    });
  }
  /**
   * Get the active instrument at the given measure
   * @param measureIndex
   * @returns
   */
  getStaffInstrument(measureIndex: number): SmoInstrument {
    return SmoSystemStaff.getStaffInstrument(this.measureInstrumentMap, measureIndex);
  }
  getInstrumentList(): SmoInstrument[] {
    const rv: SmoInstrument[] = [];
    const keys = Object.keys(this.measureInstrumentMap);
    keys.forEach((key) => {
      rv.push(this.getStaffInstrument(parseInt(key)));
    });
    return rv;
  }
  consolidateInstruments() {
    const keys = Object.keys(this.measureInstrumentMap);
    const nrec:Record<number, SmoInstrument> = {};
    let prevInst: SmoInstrument | null = null;
    for (let i = 0;i < this.measures.length; ++i) {
      if (this.measureInstrumentMap[i]) {
        const cur = this.measureInstrumentMap[i];
        if (prevInst !== null) {
          const inst: SmoInstrument = prevInst;
          if (inst.eq(cur)) {
            nrec[inst.startSelector.measure] = inst;
            inst.endSelector.measure = Math.max(inst.endSelector.measure, cur.endSelector.measure);            
          } else {
            const inst: SmoInstrument = prevInst;
            inst.endSelector.measure = Math.max(i - 1, 0);
            nrec[inst.startSelector.measure] = inst;
            prevInst = cur;
            nrec[cur.startSelector.measure] = cur;
          }
        } else {
          prevInst = cur;
        }
      }
    }
    // If there are no measures, and we never populated any records.  Happens for new scores.
    if (prevInst) {
      const inst: SmoInstrument = prevInst;
      nrec[inst.startSelector.measure] = inst;
    } else {
      return;
    }
    this.measureInstrumentMap = nrec;
  }
  updateInstrumentOffsets() {
    const ar = SmoSystemStaff.getStaffInstrumentArray(this.measureInstrumentMap);
    ar.forEach((entry) => {
      let i = entry.instrument.startSelector.measure;
      for (i; i <= entry.instrument.endSelector.measure && i < this.measures.length; ++i) {
        const measure = this.measures[i];
        // The concert key from the measure's old instrument choice, the part key from the new one
        const concertKey = SmoMusic.vexKeySigWithOffset(measure.keySignature, -1 * measure.transposeIndex, measure.enharmonicKey);
        const targetKey = SmoMusic.vexKeySigWithOffset(concertKey, entry.instrument.keyOffset, entry.instrument.enharmonicKey);
        const tabStave: SmoTabStave | undefined = this.getTabStaveForMeasure(SmoSelector.fromMeasure(measure));
        measure.transposeToOffset(entry.instrument.keyOffset, targetKey, entry.instrument.clef);
        measure.transposeIndex = entry.instrument.keyOffset;
        measure.lines = entry.instrument.lines;
        measure.keySignature = targetKey;
        measure.enharmonicKey = entry.instrument.enharmonicKey ?? false;
        measure.setClef(entry.instrument.clef);
      }
    });
  }
  /**
   * Set each transposing instrument's enharmonic key choice from the part keys its measures already
   * have, as when MusicXML gives the key each part is written in.  The first measure of the instrument
   * whose part key has two names (C#/Db, F#/Gb) decides: if its key is not the name the concert key gives
   * by default, the instrument takes the other name.  Each measure gets the instrument's choice.
   */
  enharmonicKeysFromPartKeys() {
    const pairs = SmoMusic.enharmonicKeyPairs;
    const ar = SmoSystemStaff.getStaffInstrumentArray(this.measureInstrumentMap);
    ar.forEach((entry, ix) => {
      const start = entry.measureIndex;
      const end = ix + 1 < ar.length ? ar[ix + 1].measureIndex - 1 : this.measures.length - 1;
      let enharmonicKey = false;
      for (let i = start; i <= end && i < this.measures.length; ++i) {
        const measure = this.measures[i];
        const key = measure.keySignature.toLowerCase();
        if (measure.transposeIndex !== 0 && typeof (pairs[key]) === 'string') {
          const concertKey = SmoMusic.vexKeySigWithOffset(key, -1 * measure.transposeIndex);
          enharmonicKey = SmoMusic.vexKeySigWithOffset(concertKey, measure.transposeIndex) !== key;
          break;
        }
      }
      entry.instrument.enharmonicKey = enharmonicKey;
      for (let i = start; i <= end && i < this.measures.length; ++i) {
        this.measures[i].enharmonicKey = enharmonicKey;
      }
    });
  }
  isRest(index: number) {
    return this.measures[index].isRest();
  }
  /**
   * for the purposes of breaking up multimeasure rests, isRepeat is true if
   * the next bar has a start repeat, or the current bar has an end repeat.
   * @param index 
   * @returns 
   */
  isRepeat(index: number) {
    if (index < this.measures.length - 1) {
      if (this.measures[index + 1].getStartBarline().barline !== SmoBarline.barlines.singleBar && 
      this.measures[index + 1].getStartBarline().barline !== SmoBarline.barlines.noBar) {
        return true;
      }
    }
    const specialBar = this.measures[index].getEndBarline().barline !== SmoBarline.barlines.singleBar &&
       this.measures[index].getStartBarline().barline !== SmoBarline.barlines.noBar;
    return specialBar || this.measures[index].repeatSymbol;
  }
  isRepeatSymbol(index: number) {
    return this.measures[index].repeatSymbol;
  }
  isRehearsal(index: number) {
    return !(typeof(this.measures[index].getRehearsalMark()) === 'undefined');
  }
  hasNonRestNotes(): boolean {
    const nonrv = this.measures.find((mm) => mm.hasNonRestNotes());
    return !!nonrv;
  }
  hasInstrument():boolean {
    for (let i = 0; i < this.measures.length; ++i) {
      const inst = this.getStaffInstrument(i);
      if (inst.instrument !== 'none') {
        return true;
      }
    }
    return false;
  }
  findSimlarOverlap(modifier: StaffModifierBase) {
    const overlap = this.modifiers.filter((ff) => 
      SmoSelector.overlaps(ff.startSelector, ff.endSelector, modifier.startSelector, modifier.endSelector) &&
        ff.ctor === modifier.ctor);
    return overlap;
  }
  removeTabStaves(delList: SmoTabStave[]) {
    if (delList.length < 1) {
      return;
    }
    const newList: SmoTabStave[] = [];
    this.tabStaves.forEach((ts) => {
      if (delList.findIndex((xx:SmoTabStave) => xx.attrs.id === ts.attrs.id) < 0) {
        newList.push(ts);
      }
    });
    this.tabStaves = newList;
  }
  updateTabStave(ts: SmoTabStave) {
    if (ts.allMeasures) {
      ts.startSelector.measure = 0;
      ts.endSelector.measure = this.measures.length - 1;
      this.tabStaves = [ts];
      return;
    }
    if (!this.tabStaves.length) {
      this.tabStaves.push(ts);
      return;
    }
    const toRemove: SmoTabStave[] = [];
    for (var i = 0; i < this.tabStaves.length; ++i) {
      const ex = this.tabStaves[i];
      if (SmoTabStave.overlaps(ex, ts)) {
        const starts = SmoSelector.order(ex.startSelector, ts.startSelector);
        const ends = SmoSelector.order(ex.startSelector, ex.endSelector);
        // If the tabs are the same type and overlap, then just merge them
        if (SmoTabStave.featuresEqual(ex, ts)) {
          ts.startSelector = starts[0];
          ts.endSelector = ends[1];
        }
        toRemove.push(ex);
      }
    }
    this.removeTabStaves(toRemove);
    this.tabStaves.push(ts);
  }
  get maxVoiceCount() {
    let rv = 0;
    this.measures.forEach((mm) => rv = Math.max(rv, mm.voices.length));
    return rv;
  }
  /**
   * Get all the pitches that start ties to the next measure, so that their
   * accidentals may be preserved
   * @param selector 
   * @returns 
   */
  getTiedPitchesForNextMeasure(measureIndex: number) {
    const rv: Pitch[] = [];
    if (measureIndex <= 0) {
      return rv;
    }
    for (let i = 0; i < this.measures[measureIndex].voices.length; ++i) {
      const voice = this.measures[measureIndex].voices[i];
      const lastNote = voice.notes[voice.notes.length - 1];
      const sel = SmoSelector.fromMeasure(this.measures[measureIndex]);
      sel.voice = i;
      sel.tick = voice.notes.length - 1;
      const ties = this.getTiesStartingAt(sel);
      if (ties.length) {
        ties[0].lines.forEach((ll:TieLine ) => {
            rv.push(lastNote.pitches[ll.from]);
        });
      }
     }
     return rv;
  }
  getTabStaveForMeasure(selector: SmoSelector): SmoTabStave | undefined {
    return this.tabStaves.find((ts) => 
      SmoSelector.sameStaff(ts.startSelector, selector) && ts.startSelector.measure <= selector.measure
        && ts.endSelector.measure >= selector.measure);
  }
  getTabStavesForMeasureRow(measures: SmoMeasure[]) {
    const rv: SmoTabStave[] = [];
    const added: Record<string, boolean> = {};
    measures.forEach((mm) => {
      const ts = this.getTabStaveForMeasure(SmoSelector.measureSelector(mm.measureNumber.staffId, mm.measureNumber.measureIndex));
      if (ts && !added[ts.attrs.id]) {
        added[ts.attrs.id] = true;
        rv.push(ts);
      }
    });
    return rv;
  }
  /**
   * Replace all the staff modifiers: text brackets go in `textBrackets`, everything else in `modifiers`.
   * @param mods the slurs, ties, hairpins, text brackets and so on
   */
  _setRenderableModifiers(mods: StaffModifierBase[]) {
    this.modifiers = mods.filter((mod) => !SmoStaffTextBracket.isTextBracket(mod));
    this.textBrackets = mods.filter((mod) => SmoStaffTextBracket.isTextBracket(mod)) as SmoStaffTextBracket[];
  }
  // ### addStaffModifier
  // add a staff modifier, or replace a modifier of same type
  // with same endpoints.  Text brackets go in textBrackets.
  addStaffModifier(modifier: StaffModifierBase) {
    this.removeStaffModifier(modifier);
    if (SmoStaffTextBracket.isTextBracket(modifier)) {
      this.textBrackets.push(modifier);
    } else {
      this.modifiers.push(modifier);
    }
    modifier.associatedStaff = this.staffId;
  }

  // ### removeStaffModifier
  // Remove a modifier of given type and location
  removeStaffModifier(modifier: StaffModifierBase) {
    this._setRenderableModifiers(this.renderableModifiers.filter((mod: StaffModifierBase) =>
      mod.attrs.type !== modifier.attrs.type ||
        SmoSelector.neq(mod.startSelector, modifier.startSelector) ||
        SmoSelector.neq(mod.endSelector, modifier.endSelector) ||
        !SmoSystemStaff.sameSlurEnds(mod, modifier)));
  }
  /**
   * Slurs on the same notes are different slurs if they start or end on different grace notes (a
   * single `pitches` entry).  Other modifiers don't compare pitches.
   */
  static sameSlurEnds(a: StaffModifierBase, b: StaffModifierBase): boolean {
    if (a.ctor !== 'SmoSlur' || b.ctor !== 'SmoSlur') {
      return true;
    }
    const graceEnd = (sel: SmoSelector) => (Array.isArray(sel.pitches) && sel.pitches.length === 1) ? sel.pitches[0] : -1;
    return graceEnd(a.startSelector) === graceEnd(b.startSelector) && graceEnd(a.endSelector) === graceEnd(b.endSelector);
  }
  /**
   * Remove the staff modifiers (slurs, ties, hairpins, brackets and so on) that start or end in a measure.
   * Used when the notes of the measure are removed.  Modifiers that only pass over the measure are kept.
   * @param measureIndex the index of the measure
   */
  removeModifiersInMeasure(measureIndex: number) {
    const outside = (mod: StaffModifierBase) =>
      mod.startSelector.measure !== measureIndex && mod.endSelector.measure !== measureIndex;
    this.modifiers = this.modifiers.filter(outside);
    this.textBrackets = this.textBrackets.filter(outside);
  }
  // ### getVoltaMap
  getVoltaMap(startIndex: number, endIndex: number) {
    const rv: SmoVolta[] = [];
    this.measures.forEach((measure) => {
      measure.getNthEndings().forEach((ending) => {
        if (ending.startBar >= startIndex && ending.endBar <= endIndex) {
          rv.push(ending);
        }
      });
    });
    return rv;
  }
  /**
   * The endings with at least one measure from startIndex to endIndex.  An ending that crosses a system
   * or page break is in the range of each system or page it crosses, where getVoltaMap leaves it out.
   * @param startIndex the first measure index of the range
   * @param endIndex the last measure index of the range
   */
  getVoltasCrossing(startIndex: number, endIndex: number): SmoVolta[] {
    const rv: SmoVolta[] = [];
    this.measures.forEach((measure) => {
      measure.getNthEndings().forEach((ending) => {
        if (ending.startBar <= endIndex && ending.endBar >= startIndex) {
          rv.push(ending);
        }
      });
    });
    return rv;
  }
  getVoltasForMeasure(ix: number) {
    const rv: SmoVolta[] = [];
    this.measures.forEach((measure) => {
      measure.getNthEndings().forEach((ending) => {
        if (ending.startSelector?.measure === ix ||  ending.endSelector?.measure === ix) {
          rv.push(ending);
        }
      });
    });
    return rv;
  }
  // ### getModifiersAt
  // get any modifiers at the selected location
  getModifiersAt(selector: SmoSelector): StaffModifierBase[] {
    const rv: StaffModifierBase[] = [];
    this.renderableModifiers.forEach((mod) => {
      if (SmoSelector.sameNote(mod.startSelector, selector)) {
        rv.push(mod);
      }
    });
    return rv;
  }
  getModifier(modData: any) {
    // Several slurs can start on one note (on different grace notes), so look for the same id first
    const byId = this.renderableModifiers.find((mod) => modData.attrs?.id && mod.attrs.id === modData.attrs.id);
    if (byId) {
      return byId;
    }
    return this.renderableModifiers.find((mod) =>
      SmoSelector.eq(mod.startSelector, modData.startSelector) && mod.attrs.type === modData.attrs.type);
  }
  setLyricFont(fontInfo: FontInfo) {
    this.measures.forEach((measure) => {
      measure.setLyricFont(fontInfo);
    });
  }
  setLyricAdjustWidth(adjustNoteWidth: boolean) {
    this.measures.forEach((measure) => {
      measure.setLyricAdjustWidth(adjustNoteWidth);
    });
  }
  setChordFont(fontInfo: FontInfo) {
    this.measures.forEach((measure) => {
      measure.setChordFont(fontInfo);
    });
  }
  setChordAdjustWidth(adjustNoteWidth: boolean) {
    this.measures.forEach((measure) => {
      measure.setChordAdjustWidth(adjustNoteWidth);
    });
  }
  /**
   * Add a copy of a text bracket, replacing a text bracket with the same endpoints.  The copy keeps
   * the bracket's id, so that it can be found again (to edit, undo or remove it).
   */
  addTextBracket(bracketParams: SmoStaffTextBracket) {
    const nb = new SmoStaffTextBracket(bracketParams);
    nb.attrs.id = bracketParams.attrs.id;
    this.addStaffModifier(nb);
  }
  /** Remove the text bracket with these endpoints */
  removeTextBracket(bracketParams: SmoStaffTextBracket) {
    this.removeStaffModifier(bracketParams);
  }
  getTextBracketsStartingAt(selector: SmoSelector) {
    return this.textBrackets.filter((tb) => SmoSelector.eq(tb.startSelector, selector));
  }

  // ### getSlursStartingAt
  // like it says.  Used by audio player to slur notes
  getSlursStartingAt(selector: SmoSelector) {
    return this.modifiers.filter((mod) =>
      SmoSelector.sameNote(mod.startSelector, selector) && mod.attrs.type === 'SmoSlur'
    );
  }
  // ### getSlursEndingAt
  // like it says.
  getSlursEndingAt(selector: SmoSelector) {
    return this.modifiers.filter((mod) =>
      SmoSelector.sameNote(mod.endSelector, selector) && mod.attrs.type === 'SmoSlur'
    );
  }

  getTiesStartingAt(selector: SmoSelector): SmoTie[] {
    return this.modifiers.filter((mod) =>
      SmoSelector.sameNote(mod.startSelector, selector) && mod.attrs.type === 'SmoTie'
    ) as SmoTie[];
  }

  getTiesEndingAt(selector: SmoSelector) {
    return this.modifiers.filter((mod) =>
      SmoSelector.sameNote(mod.endSelector, selector) && mod.attrs.type === 'SmoTie'
    );
  }
  getHairpinsStartingAt(selector: SmoSelector): SmoStaffHairpin[] {
    return this.modifiers.filter((mod) =>
      SmoSelector.sameNote(mod.startSelector, selector) && mod.attrs.type === 'SmoStaffHairpin'
    ) as SmoStaffHairpin[];
  }
  getPedalMarkingsContaining(selector: SmoSelector) {
    return this.modifiers.filter((mod) => 
      mod.ctor === 'SmoPedalMarking' && SmoSelector.contains(selector, mod.startSelector, mod.endSelector)
    );
  }

  // ### accesor getModifiers
  getModifiers() {
    return this.modifiers;
  }

  // ### applyBeams
  // group all the measures' notes into beam groups.
  applyBeams() {
    for (let i = 0; i < this.measures.length; ++i) {
      const measure = this.measures[i];
      SmoBeamer.applyBeams(measure);
    }
  }

  // ### addRehearsalMark
  // for all measures in the system, and also bump the
  // auto-indexing
  addRehearsalMark(index: number, parameters: SmoRehearsalMarkParams) {
    let i = 0;
    let symbol = '';
    var mark = new SmoRehearsalMark(parameters);
    // if we are given an existing mark, keep its id so whoever holds it can find this copy
    if (parameters instanceof SmoRehearsalMark) {
      mark.attrs.id = parameters.attrs.id;
    }
    // marks that show the measure number are not part of any letter/number series
    if (!mark.increment || mark.cardinality === SmoRehearsalMark.cardinalities.measureNumber) {
      this.measures[index].addRehearsalMark(mark);
      return;
    }

    symbol = mark.symbol;
    for (i = 0; i < this.measures.length; ++i) {
      const mm = this.measures[i];
      if (i < index) {
        const rm: SmoRehearsalMark = (mm.getRehearsalMark() as SmoRehearsalMark);
        if (rm && rm.cardinality === mark.cardinality && rm.increment) {
          symbol = rm.getIncrement();
          mark.symbol = symbol;
        }
      }
      if (i === index) {
        mm.addRehearsalMark(mark);
        symbol = mark.getIncrement();
      }
      if (i > index) {
        const rm: SmoRehearsalMark = (mm.getRehearsalMark() as SmoRehearsalMark);
        if (rm && rm.cardinality === mark.cardinality && rm.increment) {
          rm.symbol = symbol;
          symbol = rm.getIncrement();
        }
      }
    }
  }

  removeTempo(index: number) {
    this.measures[index].resetTempo();
  }

  addTempo(tempo: SmoTempoParams, index: number) {
    this.measures[index].setTempo(tempo);
  }

  // ### removeRehearsalMark
  // for all measures in the system, and also decrement the
  // auto-indexing
  removeRehearsalMark(index: number) {
    let ix: number = 0;
    let symbol: string | null = null;
    let card: string | null = null;
    this.measures.forEach((measure) => {
      if (ix === index) {
        const mark: SmoRehearsalMark = measure.getRehearsalMark() as SmoRehearsalMark;
        // a measure-number mark is not in a series, so removing it doesn't resequence the others
        if (mark && mark.cardinality !== SmoRehearsalMark.cardinalities.measureNumber) {
          symbol = mark.symbol;
          card = mark.cardinality;
        }
        measure.removeRehearsalMark();
      }
      if (ix > index && symbol && card) {
        const mark: SmoRehearsalMark = measure.getRehearsalMark() as SmoRehearsalMark;
        if (mark && mark.increment && mark.cardinality !== SmoRehearsalMark.cardinalities.measureNumber) {
          mark.symbol = symbol;
          symbol = mark.getIncrement();
        }
      }
      ix += 1;
    });
  }

  /**
   * Make the staff modifiers (slurs, hairpins and so on) that start in a measure the same as they are in
   * the full score.  This staff is the one on display, and the score view may have fewer staves.
   *
   * This staff gets its own copies, with the same ids.  The two scores are edited separately, so a
   * modifier that was in both would be moved twice when a measure is added or deleted before it.
   * @param measureIndex the modifiers that start in this measure
   * @param ostaff the same staff in the full score
   */
  syncStaffModifiers(measureIndex: number, ostaff: SmoSystemStaff) {
    const startsHere = (mod: StaffModifierBase) => mod.startSelector.measure === measureIndex;
    const displayed = this.renderableModifiers.filter(startsHere);
    const mods = this.renderableModifiers.filter((mod) => !startsHere(mod));
    ostaff.renderableModifiers.filter(startsHere).forEach((modifier) => {
      const copy = StaffModifierBase.cloneWithId(modifier);
      SmoSystemStaff.placesOf(copy).forEach((selector) => { selector.staff = this.staffId; });
      copy.associatedStaff = this.staffId;
      // What is on the screen stays there until it is drawn again
      const current = displayed.find((mod) => mod.attrs.id === modifier.attrs.id);
      if (current) {
        copy.logicalBox = current.logicalBox;
        copy.element = current.element;
      }
      mods.push(copy);
    });
    this._setRenderableModifiers(mods);
  }
  /** Every place a staff modifier has: its ends, and the places inside a pedal marking where the pedal is released */
  private static placesOf(mod: StaffModifierBase): SmoSelector[] {
    const releases = mod.ctor === 'SmoPedalMarking' ? (mod as SmoPedalMarking).releases : [];
    return [mod.startSelector, mod.endSelector].concat(releases);
  }
  /**
   * Change the measure numbers of a slur, hairpin, text bracket or other staff modifier.  It gets new
   * selectors, because one selector can be used for both ends, or in the displayed and the full score.
   * @param renumber gives the new number for a measure number
   */
  private static renumberModifier(mod: StaffModifierBase, renumber: (measureIndex: number) => number) {
    const moved = (selector: SmoSelector) => ({ ...selector, measure: renumber(selector.measure) });
    mod.startSelector = moved(mod.startSelector);
    mod.endSelector = moved(mod.endSelector);
    if (mod.ctor === 'SmoPedalMarking') {
      const pedal = mod as SmoPedalMarking;
      pedal.releases = pedal.releases.map(moved);
    }
  }
  /**
   * Change the measures the instruments of this staff start in.  Call it when a measure has been added or
   * deleted.  Each instrument goes on to the measure before the next one starts, the last one to the end.
   *
   * The instruments get new selectors, which are worked out from the measures they start in: the displayed
   * and the full score can have the same instrument.
   * @param newStart gives the new number for the measure an instrument starts in
   */
  private renumberInstruments(newStart: (start: number) => number) {
    const instruments: Record<number, SmoInstrument> = {};
    // In the order of the measures.  If two instruments come to start in the same one, the later stays.
    SmoSystemStaff.getStaffInstrumentArray(this.measureInstrumentMap).forEach((entry) => {
      const start = newStart(entry.measureIndex);
      if (start < this.measures.length) {
        instruments[start] = this.measureInstrumentMap[entry.measureIndex];
      }
    });
    const starts = Object.keys(instruments).map((key) => parseInt(key, 10));
    starts.forEach((start, ix) => {
      const end = ix + 1 < starts.length ? starts[ix + 1] - 1 : this.measures.length - 1;
      const instrument = instruments[start];
      instrument.startSelector = { ...instrument.startSelector, measure: start };
      instrument.endSelector = { ...instrument.endSelector, measure: end };
    });
    this.measureInstrumentMap = instruments;
  }
  /**
   * Change the measure numbers of the endings (voltas) in this staff.  Call it when a measure is added or
   * deleted: an ending is kept in the measure it starts in, but it has the numbers of its measures too.
   * @param renumber gives the new number for a measure number
   */
  private renumberEndings(renumber: (measureIndex: number) => number) {
    this.measures.forEach((measure) => {
      measure.getNthEndings().forEach((ending) => {
        ending.startBar = renumber(ending.startBar);
        ending.endBar = renumber(ending.endBar);
        [ending.startSelector, ending.endSelector].forEach((selector) => {
          if (selector) {
            selector.measure = renumber(selector.measure);
          }
        });
      });
    });
  }
  // ### deleteMeasure
  // delete the measure, and any staff modifiers that start/end there.
  deleteMeasure(index: number) {
    if (this.measures.length < 2) {
      return; // don't delete last measure.
    }
    const nm: SmoMeasure[] = [];
    this.measures.forEach((measure) => {
      if (measure.measureNumber.measureIndex !== index) {
        nm.push(measure);
      }
    });
    this.tabStaves.forEach((ts) => {
      ts.endSelector.measure = this.measures.length - 1;
    });
    const renumber = (measureIndex: number) => measureIndex >= index && measureIndex > 0 ? measureIndex - 1 : measureIndex;
    this.removeModifiersInMeasure(index);
    this.renderableModifiers.forEach((mod) => {
      if (mod.ctor === 'SmoPedalMarking') {
        const pedal = mod as SmoPedalMarking;
        pedal.releases = pedal.releases.filter((selector) => selector.measure !== index);
      }
      SmoSystemStaff.renumberModifier(mod, renumber);
    });
    this.measures = nm;
    // An ending that ends in the deleted measure now ends in the one before.  An ending that starts
    // in it is gone with it.
    this.renumberEndings(renumber);
    // An instrument that starts in the deleted measure starts in the next one now.  If that has an
    // instrument of its own, the instrument is gone.
    this.renumberInstruments((start) => start > index ? start - 1 : start);
    this.partInfo.measureFormatting = measureMapForAddDelete(this.partInfo.measureFormatting, index, false);
    this.numberMeasures();
  }

  // ### addKeySignature
  // Add key signature to the given measure and update map so we know
  // when it changes, cancels etc.
  addKeySignature(measureIndex: number, key: string) {
    this.keySignatureMap[measureIndex] = key;
    const target = this.measures[measureIndex];
    target.keySignature = key;
  }

  _updateKeySignatures() {
    let i = 0;
    const currentSig = this.measures[0].keySignature;

    for (i = 0; i < this.measures.length; ++i) {
      const measure = this.measures[i];
      const nextSig = this.keySignatureMap[i] ? this.keySignatureMap[i] : currentSig;
      measure.setKeySignature(nextSig);
    }
  }

  // ### numberMeasures
  // After anything that might change the measure numbers, update them iteratively
  numberMeasures() {
    let i: number = 0;
    let displayMeasure = 0;
    for (i = 0; i < this.measures.length; ++i) {
      const measure = this.measures[i];
      
      if (typeof(this.renumberingMap[i]) === 'number') {
        displayMeasure = this.renumberingMap[i];
      } else if (i > 0) {  // Auto-increment the custom numbering, but make sure we don't increment 0
        displayMeasure += 1;
      }
      // since systemIndex is a render-time decision, we don't update it here.
      const systemIndex = measure.measureNumber.systemIndex;
      // If this is the first full measure, call it '1'
      const numberObj: MeasureNumber = {
        displayMeasure,
        measureIndex: i,
        systemIndex,
        staffId: this.staffId
      };
      measure.setMeasureNumber(numberObj);
    }
  }

  addDefaultMeasure(index: number, params: SmoMeasure) {
    const measure = SmoMeasure.getDefaultMeasure(params);
    this.addMeasure(index, measure);
  }

  /**
   * Add the measure at the specified index, splicing the array as required.
   * @param index
   * @param measure
   * @param prototypeIndex the measure that `measure` has its settings from.  It has the instrument of that
   * measure.  By default, it is the measure that is at index now (or the last one, if there is none),
   * as in {@link SmoScore.addMeasure}.
   */
  addMeasure(index: number, measure: SmoMeasure, prototypeIndex?: number) {
    if (index === 0 && this.measures.length) {
      measure.setMeasureNumber(this.measures[0].measureNumber);
    }
    const renumber = (measureIndex: number) => measureIndex >= index ? measureIndex + 1 : measureIndex;
    // A measure added inside a slur, an ending and so on makes it longer: each end stays where it was
    // in the music.
    this.renumberEndings(renumber);
    if (index >= this.measures.length) {
      this.measures.push(measure);
    } else {
      this.measures.splice(index, 0, measure);
    }
    this.renderableModifiers.forEach((mod) => {
      SmoSystemStaff.renumberModifier(mod, renumber);
    });
    const likePrevious = typeof (prototypeIndex) === 'number' && prototypeIndex < index;
    this.renumberInstruments((start) => start > index || (start === index && likePrevious) ? start + 1 : start);
    this.partInfo.measureFormatting = measureMapForAddDelete(this.partInfo.measureFormatting, index, true);
    // If there is a tab stave, it should extend the length of the stave.
    this.tabStaves.forEach((ts) => {
        ts.endSelector.measure = this.measures.length - 1;
    });
    this.numberMeasures();
  }
}
