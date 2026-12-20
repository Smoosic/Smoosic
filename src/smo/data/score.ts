// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
/**
 * Classes to support {@link SmoScore}
 * @module /smo/data/score
 */
import { SmoMusic } from './music';
import { Clef, SvgDimensions } from './common';
import { SmoMeasure, SmoMeasureParams, ColumnMappedParams, SmoMeasureParamsSer } from './measure';
import { SmoNoteModifierBase, SmoLyric } from './noteModifiers';
import {
  SmoTempo, SmoMeasureFormat, SmoMeasureModifierBase, SmoTimeSignature, TimeSignatureParameters,
  SmoMeasureFormatParamsSer, SmoBarline, SmoRepeatSymbol
} from './measureModifiers';
import { StaffModifierBase, SmoInstrument } from './staffModifiers';
import {
  SmoSystemGroup, SmoSystemGroupParamsSer, SmoScoreModifierBase, SmoPageLayout,
  SmoFormattingManager, SmoAudioPlayerSettings, SmoAudioPlayerParameters, SmoLayoutManagerParamsSer,
  SmoLayoutManager, FontPurpose,
  SmoScoreInfo, SmoScoreInfoKeys, ScoreMetadataSer, SmoScorePreferences, SmoPageLayoutParams,
  SmoLayoutManagerParams, SmoFormattingManagerParams
} from './scoreModifiers';
import { SmoTextGroup, SmoScoreText, SmoTextGroupParamsSer } from './scoreText';
import { SmoSystemStaff, SmoSystemStaffParams, SmoSystemStaffParamsSer } from './systemStaff';
import { SmoSelector, SmoSelection } from '../xform/selections';
import { smoSerialize } from '../../common/serializationHelpers';
import { FontInfo } from '../../common/vex';

/**
 * List of engraving fonts available in Smoosic
 */
export type engravingFontType = 'Bravura' | 'Gonville' | 'Petaluma' | 'Leland';
/**
 * Arrary of engraving fonts available in Smoosic
 */
export const engravingFontTypes: engravingFontType[] = ['Bravura', 'Gonville', 'Petaluma', 'Leland'];

export function isEngravingFont(et: engravingFontType | string): et is engravingFontType {
  return (engravingFontTypes as any[]).indexOf(et) >= 0;
}

/**
 * Constructor parameters.  Usually you will call
 * {@link SmoScore.defaults}, and modify the parameters you need to change.
 * A new score with the defaults will create a single, empty measure.
 * @category SmoObject
 */
export interface SmoScoreParams {
  /**
   * global font defaults for this score
   */
  fonts: FontPurpose[],
  /**
   * identifying information about the score
   */
  scoreInfo: SmoScoreInfo,
  /**
   * customized editor behavior
   */
  preferences: SmoScorePreferences,
  /**
   * contained {@link SmoSystemStaffParams} objects
   */
  staves: SmoSystemStaffParams[],
  activeStaff?: number,
  /**
   * score text, not part of specific music
   */
  textGroups: SmoTextGroup[],
  /**
   * System groups for formatting/justification
   */
  systemGroups: SmoSystemGroup[],
  /**
   * future: global audio settings
   */
  audioSettings: SmoAudioPlayerParameters,
  /**
   * layout manager, for svg and div geometry, page sizes, header sizes etc.
   */
  layoutManager?: SmoLayoutManager,
  /**
   * measure-specific formatting
   */
  formattingManager?: SmoFormattingManager
}
function isSmoScoreParams(params: Partial<SmoScoreParams>): params is SmoScoreParams {
  if (params.fonts && params.fonts.length) {
    return true;
  }
  return false;
}
/**
 * Serialization structure for the entire score.  Score is deserialized from this
 * @category serialization
 */
export interface SmoScoreParamsSer {
  /**
   * some information about the score, mostly non-musical
   */
  metadata: ScoreMetadataSer,
  /**
   * contained {@link SmoSystemStaffParams} objects
   */
  staves: SmoSystemStaffParamsSer[],
  /**
   * score text, not part of specific music
   */
  textGroups: SmoTextGroupParamsSer[],
  /**
   * System groups for formatting/justification
   */
  systemGroups: SmoSystemGroupParamsSer[],
  /**
   * future: global audio settings
   */
  audioSettings: SmoAudioPlayerParameters,
  /**
   * layout manager, for svg and div geometry, page sizes, header sizes etc.
   */
  layoutManager?: SmoLayoutManagerParamsSer,
  /**
   * map of measure formats to measure
   */
  measureFormats: SmoMeasureFormatParamsSer[],
  /**
   * tempo, key and other column-mapped parameters
   */
  columnAttributeMap: ColumnParamsMapType,
  /**
   * dictionary compression for serialization
   */
  dictionary: Record<string, string>
}

/**
 * @category SmoObject
 */
export interface SmoScoreSerializeOptions {
  skipStaves: boolean,
  useDictionary: boolean,
  preserveStaffIds: boolean // preserve staff modifiers IDs to keep in sync
}
// dont' deserialize trivial text blocks saved by mistake
export function isEmptyTextBlock(params: Partial<SmoTextGroupParamsSer>): params is SmoTextGroupParamsSer {
  if (Array.isArray(params?.textBlocks) || Array.isArray((params as any)?.blocks)) {
    return false;
  }
  return true;
}
/**
 * @category SmoObject
 */
export interface ColumnParamsMapType {
  keySignature: Record<number, string>,
  tempo: Record<number, SmoTempo>,
  timeSignature: Record<number, SmoTimeSignature>,
  renumberingMap: Record<number, number>
}

// SmoScoreParemsSer
export function isSmoScoreParemsSer(params: Partial<SmoScoreParamsSer>): params is SmoScoreParamsSer {
  if (Array.isArray(params.staves)) {
    return true;
  }
  return false;
}
/**
 * Union of modifier types Smo modifier types
 */
export type SmoModifier = SmoNoteModifierBase | SmoMeasureModifierBase | StaffModifierBase | SmoScoreModifierBase;

/**
 * Score is a container of staves, and metadata about the score.  Serializing the score serializes the 
 * child object.  It is the highest-level object in Smoosic.
 * @category SmoObject
 */
export class SmoScore {
  /**
   * Default fonts in this score, for each type of text (lyrics, etc)
   *
   * @type {FontPurpose[]}
   * @memberof SmoScore
   */
  fonts: FontPurpose[] = [];
  /**
   * General info about the score, used for export and library
   *
   * @type {SmoScoreInfo}
   * @memberof SmoScore
   */
  scoreInfo: SmoScoreInfo = SmoScore.scoreInfoDefaults;
  /**
   * Default behavior for this score.  Indicates some global behavior like whether to advance the cursor.
   *
   * @type {SmoScorePreferences}
   * @memberof SmoScore
   */
  preferences: SmoScorePreferences = new SmoScorePreferences(SmoScorePreferences.defaults);
  /**
   * The staves that make up the music of the score
   *
   * @type {SmoSystemStaff[]}
   * @memberof SmoScore
   */
  staves: SmoSystemStaff[] = [];
  /**
   * The active staff, used for some types of selections.  Not serialized.
   *
   * @type {number}
   * @memberof SmoScore
   */
  activeStaff: number = 0;
  /**
   * Text associated with the score, but not a specific musical element (e.g. lyrics are contains by notes)
   *
   * @type {SmoTextGroup[]}
   * @memberof SmoScore
   */
  textGroups: SmoTextGroup[] = [];
  /**
   * A logical grouping of staves for justification
   *
   * @type {SmoSystemGroup[]}
   * @memberof SmoScore
   */
  systemGroups: SmoSystemGroup[] = [];
  /**
   * some audio player defaults
   *
   * @type {SmoAudioPlayerSettings}
   * @memberof SmoScore
   */
  audioSettings: SmoAudioPlayerSettings;
  /**
   * Preserve a map of measures to their actual measure numbers
   *
   * @type {Record<number, number>}
   * @memberof SmoScore
   */
  renumberingMap: Record<number, number> = {};
  /**
   * page and rendering layout of the score, including the ppi and scaling of the pages.
   *
   * @type {SmoLayoutManager}
   * @memberof SmoScore
   */
  layoutManager?: SmoLayoutManager;
  /**
   * per-measure formatting customizations.
   *
   * @type {SmoFormattingManager}
   * @memberof SmoScore
   */
  formattingManager?: SmoFormattingManager
  constructor(params: SmoScoreParams) {
    smoSerialize.vexMerge(this, SmoScore.defaults);
    smoSerialize.vexMerge(this, params);
    if (!this.layoutManager) {
      this.layoutManager = new SmoLayoutManager(SmoLayoutManager.defaults);
    }
    if (!this.formattingManager) {
      this.formattingManager = new SmoFormattingManager(SmoFormattingManager.defaults);
    }
    // Set beaming rules based on preferences.
    const pref = this.preferences;
    SmoMeasure.defaultDupleDuration = pref.defaultDupleDuration;
    SmoMeasure.defaultTripleDuration = pref.defaultTripleDuration;
    if (this.staves.length) {
      this.numberStaves();
    }
    if (typeof (this.preferences.showPiano) === 'undefined') {
      this.preferences.showPiano = false;
    }
    this.audioSettings = new SmoAudioPlayerSettings(params.audioSettings);
    this.updateMeasureFormats();
    this.updateSystemGroups();
  }
  static get engravingFonts(): Record<string, string> {
    return { Bravura: 'Bravura', Gonville: 'Gonville', Petaluma: 'Petaluma' };
  }
  static get fontPurposes(): Record<string, number> {
    return { ENGRAVING: 1, SCORE: 2, CHORDS: 3, LYRICS: 4 };
  }
  /**
   * Enumerations of a score font, saved by name
   */
  static get fontSerializedEnums(): Record<string, Record<string, number>> {
    return { purpose: SmoScore.fontPurposes };
  }
  static get scoreInfoDefaults(): SmoScoreInfo {
    return JSON.parse(JSON.stringify({
      name: 'Smoosical',
      title: 'Smoosical',
      subTitle: '(Op. 1)',
      composer: 'Me',
      copyright: '',
      version: 1
    }));
  }
  static get scoreMetadataDefaults(): ScoreMetadataSer {
    return JSON.parse(JSON.stringify({
      fonts: [{ name: 'engraving', purpose: SmoScore.fontPurposes.ENGRAVING, family: 'Bravura', size: 1, custom: false },
      { name: 'score', purpose: SmoScore.fontPurposes.SCORE, family: 'Merriweather', size: 14, custom: false },
      { name: 'chords', purpose: SmoScore.fontPurposes.CHORDS, family: 'Roboto Slab', size: 14, custom: false },
      { name: 'lyrics', purpose: SmoScore.fontPurposes.LYRICS, family: 'Merriweather', size: 12, custom: false } ],
      scoreInfo: SmoScore.scoreInfoDefaults,
      renumberingMap: {},
      preferences: new SmoScorePreferences(SmoScorePreferences.defaults)
    }));
  }
  static get defaults(): SmoScoreParams {
    return {
      // legacy layout structure.  Now we use pages.
      fonts: [
        { name: 'engraving', purpose: SmoScore.fontPurposes.ENGRAVING, family: 'Bravura', size: 1, custom: false },
        { name: 'score', purpose: SmoScore.fontPurposes.SCORE, family: 'Merriweather', size: 14, custom: false },
        { name: 'chords', purpose: SmoScore.fontPurposes.CHORDS, family: 'Roboto Slab', size: 14, custom: false },
        { name: 'lyrics', purpose: SmoScore.fontPurposes.LYRICS, family: 'Merriweather', size: 12, custom: false }
      ],
      scoreInfo: SmoScore.scoreInfoDefaults,
      audioSettings: new SmoAudioPlayerSettings(SmoAudioPlayerSettings.defaults),
      preferences: new SmoScorePreferences(SmoScorePreferences.defaults),
      staves: [],
      activeStaff: 0,
      textGroups: [],
      systemGroups: []
    };
  }
  static get pageSizes(): string[] {
    return ['letter', 'tabloid', 'A4', 'A4Landscape', 'custom'];
  }
  static get pageDimensions(): Record<string, SvgDimensions> {
    return {
      'letter': { width: 8 * 96 + 48, height: 11 * 96 },
      'letterLandscape': { width: 11 * 96, height: 8 * 96 + 48 },
      'tabloid': { width: 1632, height: 1056 },
      'A4': { width: 794, height: 1122 },
      'A4Landscape': { width: 1122, height: 794 },
      'custom': { width: 1, height: 1 }
    };
  }
  static pageSizeFromDimensions(width: number, height: number): string | null {
    const rv =
      SmoScore.pageSizes.find((sz) => SmoScore.pageDimensions[sz].width === width && SmoScore.pageDimensions[sz].height === height)
      ?? null;
    return rv;
  }

  static get preferences() {
    return ['preferences', 'fonts', 'scoreInfo', 'audioSettings'];
  }
  /**
   * serialize the keySignature, tempo and time signature, which are mapped
   * to a column at a measure index
   * @returns 
   */
  serializeColumnMapped(func: (measure: SmoMeasure) => ColumnMappedParams) {
    const keySignature: Record<number, string> = {};
    const tempo: Record<number, SmoTempo> = {};
    const timeSignature: Record<number, SmoTimeSignature> = {};
    const renumberingMap: Record<number, number> = {};
    let previous: ColumnMappedParams | null = null;
    this.staves[0].measures.forEach((measure) => {
      const current = func(measure);
      const ix = measure.measureNumber.measureIndex;
      const currentInstrument = this.staves[0].getStaffInstrument(ix);
      // If this is a non-transposing score, adjust the key signature
      if (!this.preferences.transposingScore) {
        current.keySignature = SmoMusic.vexKeySigWithOffset(current.keySignature, -1 * currentInstrument.keyOffset,
          currentInstrument.enharmonicKey);
      }
      if (ix === 0) {
        keySignature[0] = current.keySignature;
        tempo[0] = current.tempo;
        timeSignature[0] = current.timeSignature;
        renumberingMap[0] = 0;
        // Even measure 0 can remap to a different number
        if (typeof (this.renumberingMap[measure.measureNumber.measureIndex]) === 'number') {
          renumberingMap[0] = this.renumberingMap[measure.measureNumber.measureIndex];
        }
        previous = current;
      } else {
        if (typeof (this.renumberingMap[measure.measureNumber.measureIndex]) === 'number') {
          renumberingMap[measure.measureNumber.measureIndex] = this.renumberingMap[measure.measureNumber.measureIndex];
        }
        if (current.keySignature !== previous!.keySignature) {
          previous!.keySignature = current.keySignature;
          keySignature[ix] = current.keySignature;
        }
        if (!(SmoTimeSignature.equal(current.timeSignature, previous!.timeSignature))) {
          previous!.timeSignature = current.timeSignature;
          timeSignature[ix] = current.timeSignature;
        }
        if (!(SmoTempo.eq(current.tempo, previous!.tempo))) {
          previous!.tempo = current.tempo;
          tempo[ix] = current.tempo;
        }
      }
    });
    return { keySignature, tempo, timeSignature, renumberingMap };
  }
  static fixLegacyColumnMappedCtor(scoreObj: any){
    if (!scoreObj.columnAttributeMap) {
      return;
    }
    if (!scoreObj.columnAttributeMap.tempo) {
      return;
    }
    const tempoKeys = Object.keys(scoreObj.columnAttributeMap.tempo);
    tempoKeys.forEach((key) => {
      const t = scoreObj.columnAttributeMap.tempo[key];
      t.ctor = 'SmoTempo';
    });
    const tsKeys = Object.keys(scoreObj.columnAttributeMap.timeSignature);
    tsKeys.forEach((key) => {
      const val = scoreObj.columnAttributeMap.timeSignature[key];
      // Very legacy time signature format was just a string like 4/4, 3/8 etc.
      if (typeof(val) === 'string') {
        const nums = val.split('/');
        const num = parseInt(nums[0], 10);
        const denom = parseInt(nums[1], 10);
        scoreObj.columnAttributeMap.timeSignature[key] = { times: [{ actualBeats: num, beatDuration: denom }], ctor: 'SmoTimeSignature' };
      } else {
        const ts =  val;      
        ts.ctor = 'SmoTimeSignature';
        // map legacy time signature format to compound time signature format
        let beatDuration = 4;
        if (ts.beatDuration && !isNaN(ts.beatDuration)) {
          beatDuration = ts.beatDuration;
        }
        if (ts.actualBeats && !isNaN(ts.actualBeats)) {        
          ts.times = [{ actualBeats: ts.actualBeats, beatDuration }];
        }
        // Default will have nothing serialized
        if (!ts.times) {
          ts.times = [{ actualBeats: 4, beatDuration: 4 }];
        }
      }
    });
  }
  /**
   * Column-mapped attributes stay the same in each measure until
   * changed, like key-signatures.  We don't store each measure value to
   * make the files smaller
   * @param scoreObj - the json blob that contains the score data
   * @returns 
   */
  static deserializeColumnMapped(scoreObj: any) {
    let curValue: any;
    let mapIx: number = 0;
    if (!scoreObj.columnAttributeMap) {
      return;
    }
    SmoScore.fixLegacyColumnMappedCtor(scoreObj);
    const attrs = Object.keys(scoreObj.columnAttributeMap);
    scoreObj.staves.forEach((staff: any) => {
      const attrIxMap: any = {};
      attrs.forEach((attr) => {
        attrIxMap[attr] = 0;
      });

      staff.measures.forEach((measure: any) => {
        attrs.forEach((attr) => {
          mapIx = attrIxMap[attr];
          const curHash = scoreObj.columnAttributeMap[attr];
          const attrKeys: any = Object.keys(curHash);
          curValue = curHash[attrKeys[mapIx.toString()]];
          attrKeys.sort((a: string, b: string) => parseInt(a, 10) > parseInt(b, 10) ? 1 : -1);
          if (attrKeys.length > mapIx + 1) {
            if (measure.measureNumber.measureIndex >= attrKeys[mapIx + 1]) {
              mapIx += 1;
              curValue = curHash[attrKeys[mapIx.toString()]];
            }
          }
          // legacy timeSignature format was just a string 2/4, 3/8 etc.
          if (attr === 'timeSignature') {
            const ts = new SmoTimeSignature(SmoTimeSignature.defaults);
            if (typeof (curValue) === 'string') {
              ts.timeSignature = curValue;
              measure[attr] = ts;
            } else {
              measure[attr] = SmoTimeSignature.createFromPartial(curValue);
            }
          } else {
            measure[attr] = curValue;
          }
          attrIxMap[attr] = mapIx;
        });
      });
    });
  }

  /**
   * Serialize the entire score.
   * @returns JSON object
   */
  serialize(options?: SmoScoreSerializeOptions): SmoScoreParamsSer {
    const skipStaves = options?.skipStaves ?? false;
    const useDictionary = options?.useDictionary ?? true;
    const preserveIds = options?.preserveStaffIds ?? false;
    let obj: Partial<SmoScoreParamsSer> = {
      layoutManager: { ctor: 'SmoLayoutManager', ...SmoLayoutManager.defaults },
      audioSettings: {},
      measureFormats: [],
      staves: [],
      textGroups: [],
      systemGroups: [],
      metadata: SmoScore.scoreMetadataDefaults
    };
    if (this.layoutManager) {      
      obj.layoutManager = this.layoutManager.serialize();
      obj.layoutManager.globalLayout.displayMode = 'vertical'; // horizontal mode is display-only
    }
    obj.metadata!.fonts = JSON.parse(JSON.stringify(this.fonts));
    obj.metadata!.fonts.forEach((font) => smoSerialize.serializeEnums(font, SmoScore.fontSerializedEnums));
    obj.metadata!.renumberingMap = JSON.parse(JSON.stringify(this.renumberingMap));
    obj.metadata!.preferences = this.preferences.serialize();
    obj.metadata!.scoreInfo = JSON.parse(JSON.stringify(this.scoreInfo));
    if (typeof (obj?.metadata?.scoreInfo?.version) !== 'number') {
      obj.metadata!.scoreInfo.version = 0;
    }
    if (this.formattingManager) {
      obj.measureFormats = this.formattingManager.serialize();
    }

    obj.audioSettings = this.audioSettings.serialize();
    if (!skipStaves) {
      this.staves.forEach((staff: SmoSystemStaff) => {
        obj.staves!.push(staff.serialize({ skipMaps: true, preserveIds: preserveIds, 
          transposeInstruments: !this.preferences.transposingScore
         }));
      });
    } else {
      obj.staves = [];
    }
    // Score text is not part of text group, so don't save separately.
    this.textGroups.forEach((tg) => {
      if (tg.isTextVisible()) {
        obj.textGroups!.push(tg.serialize());
      }
    });
    this.systemGroups.forEach((gg) => {
      obj.systemGroups!.push(gg.serialize());
    });
    const getSerMeasure = (measure: SmoMeasure): ColumnMappedParams => {
      return measure.serializeColumnMapped();
    }
    obj.columnAttributeMap = this.serializeColumnMapped(getSerMeasure);
    if (useDictionary) {
      smoSerialize.jsonTokens(obj);
      obj = smoSerialize.detokenize(obj, smoSerialize.tokenValues);
      obj.dictionary = smoSerialize.tokenMap;
    }
    return obj as SmoScoreParamsSer;
  }

  updateScorePreferences(pref: SmoScorePreferences) {
    this.preferences = pref;
    SmoMeasure.defaultDupleDuration = pref.defaultDupleDuration;
    SmoMeasure.defaultTripleDuration = pref.defaultTripleDuration;
    if (this.layoutManager) {
      if (pref.horizontalDisplay) {
        this.layoutManager.globalLayout.displayMode = 'horizontal';
      } else {
        this.layoutManager.globalLayout.displayMode = 'vertical';
      }
    }
  }
  get engravingFont(): engravingFontType {
    const efont = this.fonts.find((x) => x.purpose === SmoScore.fontPurposes.ENGRAVING);
    if (efont) {
      const val: engravingFontType | undefined = engravingFontTypes.find((x) => x === efont.family);
      if (val) {
        return val;
      }
    }
    return 'Bravura';
  }
  set engravingFont(value: engravingFontType) {
    const efont = this.fonts.find((x) => x.purpose === SmoScore.fontPurposes.ENGRAVING);
    if (efont && isEngravingFont(value)) {
      efont.family = value;
    }
  }
  static upConvertGlobalLayout(jsonObj: any) {
    // upconvert global layout, which used to be directly on layoutManager
    if (typeof (jsonObj.layoutManager.globalLayout) === 'undefined') {
      jsonObj.layoutManager.globalLayout = {
        svgScale: jsonObj.layoutManager.svgScale,
        zoomScale: jsonObj.layoutManager.zoomScale,
        pageWidth: jsonObj.layoutManager.pageWidth,
        pageHeight: jsonObj.layoutManager.pageHeight,
        noteSpacing: jsonObj.layoutManager.noteSpacing
      };
      if (!jsonObj.layoutManager.globalLayout.noteSpacing) {
        jsonObj.layoutManager.globalLayout.noteSpacing = 1.0;
      }
    }
  }
  /**
   * Convert legacy score layout to layoutManager object parameters
   * @param jsonObj 
   */
  static upConvertLayout(jsonObj: any) {
    let i = 0;
    jsonObj.layoutManager = {};
    SmoLayoutManager.attributes.forEach((attr) => {
      jsonObj.layoutManager[attr] = jsonObj.score.layout[attr];
    });
    jsonObj.layoutManager.pageLayouts = [];
    for (i = 0; i < jsonObj.score.layout.pages; ++i) {
      const pageSetting = JSON.parse(JSON.stringify(SmoPageLayout.defaults));
      SmoPageLayout.attributes.forEach((attr) => {
        if (typeof (jsonObj.score.layout[attr]) !== 'undefined') {
          pageSetting[attr] = jsonObj.score.layout[attr];
        }
      });
      jsonObj.layoutManager.pageLayouts.push(pageSetting);
    }
    SmoScore.upConvertGlobalLayout(jsonObj);
  }

  /**
   * Hack: for the case of a score containing only a single part, use the text from the 
   * part.
   * @param jsonObj 
   * @returns 
   */
  static fixTextGroupSinglePart(jsonObj: any) {
    if (jsonObj.staves.length !== 1) {
      return;
    }
    if (!jsonObj.staves[0].partInfo) {
      return;
    }
    if (!jsonObj.staves[0].partInfo.textGroups || jsonObj.staves[0].partInfo.textGroups.length < 1) {
      return;
    }
    jsonObj.textGroups = JSON.parse(JSON.stringify(jsonObj.staves[0].partInfo.textGroups));
  }
  /**
   * Deserialize an entire score
   * @param jsonString 
   * @returns SmoScore
   */
  static deserialize(jsonString: string): SmoScore {
    let jsonObj: Partial<SmoScoreParamsSer> = JSON.parse(jsonString);
    let upconvertFormat = false;
    let formattingManager: SmoFormattingManager|null = null;
    if (jsonObj.dictionary) {
      jsonObj = smoSerialize.detokenize(jsonObj, jsonObj.dictionary);
    }
    SmoScore.fixTextGroupSinglePart(jsonObj);
    upconvertFormat = typeof (jsonObj.measureFormats) === 'undefined';
    const params: Partial<SmoScoreParams> = {};
    const staves: SmoSystemStaff[] = [];
    jsonObj.textGroups = jsonObj.textGroups ? jsonObj.textGroups : [];

    // Explode the sparse arrays of attributes into the measures
    SmoScore.deserializeColumnMapped(jsonObj);
    // 'score' attribute name changes to 'metadata'
    if (typeof ((jsonObj as any).score) !== 'undefined') {
      jsonObj.metadata = (jsonObj as any).score;
    }
    // meaning of customProportion has changed, backwards-compatiblity
    if (typeof (jsonObj.metadata) === 'undefined') {
      jsonObj.metadata = SmoScore.scoreMetadataDefaults;
    }
    // upconvert old proportion operator
    const jsonPropUp = jsonObj.metadata.preferences as any;
    if (typeof (jsonPropUp) !== 'undefined' && typeof (jsonPropUp.customProportion) === 'number') {
      SmoMeasureFormat.defaults.proportionality = jsonPropUp.customProportion;
      if (SmoMeasureFormat.defaults.proportionality === SmoMeasureFormat.legacyProportionality) {
        SmoMeasureFormat.defaults.proportionality = SmoMeasureFormat.defaultProportionality;
      }
    }
    // up-convert legacy layout data
    if ((jsonObj.metadata as any).layout) {
      SmoScore.upConvertLayout(jsonObj);
    }
    if (jsonObj.layoutManager && !jsonObj.layoutManager.globalLayout) {
      SmoScore.upConvertGlobalLayout(jsonObj);
    }
    if (!jsonObj.layoutManager) {
      jsonObj.layoutManager = { ctor: "SmoLayoutManager", ...SmoLayoutManager.defaults };
    }
    const layoutManagerParams: SmoLayoutManagerParams = {
      globalLayout: jsonObj.layoutManager.globalLayout,
      /**
       * page margins for each page
       */
      pageLayouts: []
    }
    jsonObj.layoutManager.pageLayouts.forEach((pl) => {
      const pageLayout = new SmoPageLayout(pl);
      layoutManagerParams.pageLayouts.push(pageLayout);
    });
    const layoutManager = new SmoLayoutManager(layoutManagerParams);

    // params.layout = JSON.parse(JSON.stringify(SmoScore.defaults.layout));
    smoSerialize.serializedMerge(
      ['renumberingMap', 'fonts'],
      SmoScore.scoreMetadataDefaults, params);
    smoSerialize.serializedMerge(
      ['renumberingMap', 'fonts'],
      jsonObj.metadata, params);
    // font purposes are saved by name; older scores have numbers
    (params.fonts ?? []).forEach((font) => {
      smoSerialize.deserializeEnums(font, SmoScore.fontSerializedEnums);
      smoSerialize.coerceTypes(font, { size: 0, custom: false });
    });
    if (jsonObj.metadata.preferences) {
      params.preferences = new SmoScorePreferences(jsonObj.metadata.preferences);
    } else {
      params.preferences = new SmoScorePreferences(SmoScorePreferences.defaults);
    }
    if (jsonObj.metadata.scoreInfo) {
      const scoreInfo: Partial<SmoScoreInfo> = {};
      smoSerialize.serializedMerge(SmoScoreInfoKeys, SmoScore.scoreInfoDefaults, scoreInfo);
      smoSerialize.serializedMerge(SmoScoreInfoKeys, jsonObj.metadata.scoreInfo, scoreInfo);
      params.scoreInfo = (scoreInfo as SmoScoreInfo);
    } else {
      params.scoreInfo = SmoScore.scoreInfoDefaults;
    }
    if (!jsonObj.audioSettings) {
      params.audioSettings = new SmoAudioPlayerSettings(SmoAudioPlayerSettings.defaults);
    } else {
      params.audioSettings = SmoScoreModifierBase.deserialize(jsonObj.audioSettings);
    }
    params.preferences.transposingScore = params.preferences.transposingScore ?? false;
    if (jsonObj.staves && jsonObj.staves.length === 1) {
      // Ignore serialized tranpose of score if there is only a single part.
      params.preferences.transposingScore = false; 
    }

    params.preferences.hideEmptyLines = params.preferences.hideEmptyLines ?? false;
    let renumberingMap: Record<number, number> = { 0: 0 };
    if (jsonObj.columnAttributeMap && jsonObj.columnAttributeMap.renumberingMap) {
      renumberingMap = jsonObj.columnAttributeMap.renumberingMap;
    }
    if (!jsonObj.staves) {
      throw 'bad score, no staves: ' + JSON.stringify(jsonObj);
    }
    jsonObj.staves.forEach((staffObj: any, staffIx: number) => {
      staffObj.staffId = staffIx;
      staffObj.renumberingMap = renumberingMap;
      const staff = SmoSystemStaff.deserialize(staffObj, !params.preferences?.transposingScore);
      staves.push(staff);
    });

    const textGroups: SmoTextGroup[] = [];
    jsonObj.textGroups.forEach((tg: any) => {
      if (!isEmptyTextBlock(tg)) {
        textGroups.push(SmoTextGroup.deserializePreserveId(tg));
      }
    });
    // Text attached to a note is now an annotation on that note.  Convert the score's text first, so
    // a part's copy of the same text (which the part list may hold) is recognized as a duplicate.
    const scoreTextGroups = SmoScore.attachedTextToAnnotations(staves, textGroups);
    staves.forEach((staff, staffIx) => {
      staff.partInfo.textGroups = SmoScore.attachedTextToAnnotations(staves, staff.partInfo.textGroups, staffIx);
    });

    const systemGroups: SmoSystemGroup[] = [];
    if (jsonObj.systemGroups) {
      jsonObj.systemGroups.forEach((tt: any) => {
        var st = SmoScoreModifierBase.deserialize(tt);
        st.autoLayout = false; // since this has been layed out, presumably, before save
        systemGroups.push(st);
      });
    }
    params.staves = staves;
    if (upconvertFormat) {
      formattingManager = SmoScore.measureFormatFromLegacyScore(params as any, jsonObj);
    } else {
      const measureParams: SmoFormattingManagerParams = {
        measureFormats: [],
        partIndex: -1
      }
      if (jsonObj.measureFormats) {
        jsonObj.measureFormats.forEach((mf: SmoMeasureFormatParamsSer) => {
          const mfObj = new SmoMeasureFormat(mf);
          measureParams.measureFormats?.push(mfObj);
        });
      }
      params.formattingManager = new SmoFormattingManager(measureParams);
    }
    params.layoutManager = layoutManager;
    if (!isSmoScoreParams(params)) {
      throw 'Bad score, missing params: ' + JSON.stringify(params, null, ' ');
    }
    const score = new SmoScore(params);
    score.textGroups = scoreTextGroups;
    score.systemGroups = systemGroups;
    score.scoreInfo.version += 1;
    score.updateCompoundTimeSignature();  // update index for alternating time signatures.
    return score;
  }
  /**
   * Text groups used to be attachable to a note ({@link SmoTextGroup.attachToSelector}).  Notes now carry annotations
   * (a {@link SmoLyric} with the annotation parser) instead, so convert each attached group: one annotation
   * per non-empty text block, on the note the group's selector points at.  Attached groups are removed from
   * the result whether or not the note was found.  Text groups that are not attached are returned as-is.
   * Each annotation keeps the group's x and y offset (`musicXOffset`, `musicYOffset`) as its own
   * `translateX` and `translateY`; the y offset changes sign because the two use opposite directions.
   *
   * Call it once for the score's text groups (no `ownerStaffIndex`, the selector's staff is used) and once
   * for each staff's `partInfo.textGroups`, passing that staff's index.  A part's copy of the text stores a
   * part-relative staff number, so the owning staff is the one that holds the note.  Call the score's list first:
   * a part's text group is discarded, unconverted, if its note already has any annotation.  The text groups
   * of the score and of a part are never shown together, but the annotations are on the note and show in both,
   * so converting a part's copy of the text would duplicate it.
   *
   * If there are no staves (a score deserialized with `skipStaves`) nothing can be matched, so the groups
   * are returned unchanged.
   * See specs/019-attached-text-to-annotation.
   * @param staves the staves of the score being deserialized
   * @param textGroups the text groups to convert
   * @param ownerStaffIndex the staff that holds the note, for a part's text groups
   * @returns the text groups that remain
   */
  static attachedTextToAnnotations(staves: SmoSystemStaff[], textGroups: SmoTextGroup[],
    ownerStaffIndex?: number): SmoTextGroup[] {
    const maxAnnotations = 4;
    if (staves.length === 0) {
      return textGroups;
    }
    const remaining: SmoTextGroup[] = [];
    textGroups.forEach((tg) => {
      if (!tg.attachToSelector || !tg.selector) {
        remaining.push(tg);
        return;
      }
      const selector = tg.selector;
      // Keep the group's offset.  The group's y offset is down-positive, but an annotation's
      // translateY is up-positive (see VxSystem), so flip it to keep the same direction.
      const translateX = tg.musicXOffset || 0;
      const translateY = -tg.musicYOffset || 0;
      const staffIndex = typeof (ownerStaffIndex) === 'number' ? ownerStaffIndex : selector.staff;
      const note = staves[staffIndex]?.measures[selector.measure]?.voices[selector.voice]?.notes[selector.tick];
      if (!note) {
        return;
      }
      // A part's text is a copy of the score's, but only one set of annotations shows for both the score
      // and its parts.  If the note already has any annotation, discard the whole group.
      if (typeof (ownerStaffIndex) === 'number' && note.getAnnotations().length > 0) {
        return;
      }
      tg.textBlocks.forEach((block) => {
        const text = block.text.text;
        const existing = note.getAnnotations();
        if (!text.trim().length || existing.length >= maxAnnotations) {
          return;
        }
        let verse = 0;
        while (existing.some((annotation) => annotation.verse === verse)) {
          verse += 1;
        }
        note.addAnnotation(new SmoLyric({
          ...SmoLyric.defaults, parser: SmoLyric.parsers.annotation, text, verse,
          fontInfo: { ...block.text.fontInfo }, translateX, translateY
        }));
      });
    });
    return remaining;
  }
  /**
  * Convert measure formatting from legacy scores, that had the formatting
  * per measure, to the new way that has a separate formatting object.
  * **/
  static measureFormatFromLegacyScore(score: SmoScore, jsonObj: any): SmoFormattingManager | null {
    let current: SmoMeasureFormat | null = null;
    let previous: SmoMeasureFormat | null = null;
    const measureFormats: SmoMeasureFormat[] = [];
    score.staves[0].measures.forEach((measure: SmoMeasure) => {
      if (current === null) {
        current = SmoMeasureFormat.fromLegacyMeasure(jsonObj.staves[0].measures[measure.measureNumber.measureIndex]);
        measureFormats[measure.measureNumber.measureIndex] = current;
      } else {
        previous = current;
        current = SmoMeasureFormat.fromLegacyMeasure(jsonObj.staves[0].measures[measure.measureNumber.measureIndex]);
        if (!current.eq(previous)) {
          measureFormats[measure.measureNumber.measureIndex] = current;
        }
      }
    });
    return new SmoFormattingManager({ measureFormats });
  }

  /**
   * Return a default score with all default setting and one measure of notes
   * @param scoreDefaults 
   * @param measureDefaults 
   * @returns 
   */
  static getDefaultScore(scoreDefaults: SmoScoreParams, measureDefaults: SmoMeasureParams | null) {
    measureDefaults = measureDefaults !== null ? measureDefaults : SmoMeasure.defaults;
    const score = new SmoScore(scoreDefaults);
    score.formattingManager = new SmoFormattingManager(SmoFormattingManager.defaults);
    score.addStaff(SmoSystemStaff.defaults);
    const measure: SmoMeasure = SmoMeasure.getDefaultMeasure(measureDefaults as SmoMeasureParams);
    score.addMeasure(0);
    measure.voices.push({
      notes: SmoMeasure.getDefaultNotes(measureDefaults as SmoMeasureParams)
    });
    // Since this is a new score, a part and the score are the same.  So make sure 
    // we don't multi-measure rest the entire score.
    score.staves[0].partInfo.expandMultimeasureRests = true;
    return score;
  }

  /**
   * Return an 'empty' score, with one measure of rests
   * @param scoreDefaults 
   * @returns 
   */
  static getEmptyScore(scoreDefaults: SmoScoreParams) {
    const score = new SmoScore(scoreDefaults);
    score.addStaff(SmoSystemStaff.defaults);
    return score;
  }
  /**
   * Keep the numbers of renumbered measures with them, and number the measures again.  Call it when a
   * measure has been added to the staves or deleted from them.
   *
   * The number of the first measure is the one the score starts with, so it stays at the start.  If a
   * renumbered measure is deleted, the next one has its number, unless that has a number of its own.
   * @param measureIndex the measure that was added or deleted
   * @param toAdd true if it was added
   */
  updateRenumberForAddDelete(measureIndex: number, toAdd: boolean) {
    const renumberingMap: Record<number, number> = {};
    // In the order of the measures, so if two numbers come to the same measure, the later stays
    Object.keys(this.renumberingMap).forEach((key) => {
      const ix = parseInt(key, 10);
      let newIx = ix;
      if (toAdd && ix > 0 && ix >= measureIndex) {
        newIx = ix + 1;
      } else if (!toAdd && ix > measureIndex) {
        newIx = ix - 1;
      }
      if (newIx < this.staves[0].measures.length) {
        renumberingMap[newIx] = this.renumberingMap[ix];
      }
    });
    this.renumberingMap = renumberingMap;
    this.staves.forEach((staff) => {
      staff.renumberingMap = renumberingMap;
    });
    this.numberStaves();
  }

  updateRenumberingMap(measureIndex: number, localIndex: number) {
    if (measureIndex === 0) {
      this.renumberingMap[0] = localIndex;
    } else if (typeof (this.renumberingMap[measureIndex]) === 'number') {
      if (measureIndex === localIndex) {
        delete this.renumberingMap[measureIndex];
      } else {
        this.renumberingMap[measureIndex] = localIndex;
      }
    } else {
      this.renumberingMap[measureIndex] = localIndex;
    }
    this.staves.forEach((staff) => {
      staff.renumberingMap = this.renumberingMap;
    });
    this.numberStaves();
  }
  /**
   * Iteratively number the staves, like when adding a measure
   */
  numberStaves() {
    let i = 0;
    for (i = 0; i < this.staves.length; ++i) {
      const stave = this.staves[i];
      stave.staffId = i;
      stave.numberMeasures();
    }
  }
  get measureCount() {
    return this.staves[0].measures.length;
  }

  /**
   * determine if the measure at this index could be a multi-measure rest
   * @param measureIndex - the measure index we are considering to add
   * @param start - the measure index would be the start of the rest 
   * @returns 
   */
  isMultimeasureRest(measureIndex: number, start: boolean, forceRest: boolean) {
    // Superseded by isMultimeasureBlocked, isMultimeasureStartLandmark and isMultimeasureEndLandmark, which
    // computeMultipartRest now uses.  Kept unchanged for applications that call it.
    let i = 0;
    for (i = 0; i < this.staves.length; ++i) {
      if (!forceRest && !this.staves[i].isRest(measureIndex)) {
        return false;
      }
      if (this.staves[i].getVoltasForMeasure(measureIndex).length > 0) {
        return false;
      }
      if (this.staves[i].isRepeatSymbol(measureIndex)) {
        return false;
      }
      if (!start && measureIndex > 0 && this.staves[i].isRepeat(measureIndex - 1)) {
        return false;
      }
      if (this.staves[i].isRehearsal(measureIndex)) {
        return false;
      }
      // instrument change other than the initial measure
      if (this.staves[i].measureInstrumentMap[measureIndex] && i > 0) {
        return false;
      }
    }
    if (measureIndex > 0) {
      const measure = this.staves[0].measures[measureIndex];
      const prev = this.staves[0].measures[measureIndex - 1];
      if (!start && !SmoTimeSignature.equal(measure.timeSignature, prev.timeSignature)) {
        return false;
      }
      if (!start && measure.keySignature !== prev.keySignature) {
        return false;
      }
    }
    return true;
  }

  /**
   * True for the repeat symbols that belong at the end of a measure: To Coda, D.C. or D.S. (al Coda or
   * al Fine), and Fine.  Segno and Coda belong at the start.
   * @param symbol one of SmoRepeatSymbol.symbols
   */
  static isEndRepeatSymbol(symbol: number): boolean {
    const symbols = SmoRepeatSymbol.symbols;
    return [symbols.ToCoda, symbols.DcAlCoda, symbols.DcAlFine, symbols.DsAlCoda, symbols.DsAlFine,
      symbols.Fine].indexOf(symbol) >= 0;
  }
  /**
   * True for the repeat symbols that belong at the start of a measure: Segno and Coda
   * @param symbol one of SmoRepeatSymbol.symbols
   */
  static isStartRepeatSymbol(symbol: number): boolean {
    return symbol === SmoRepeatSymbol.symbols.Segno || symbol === SmoRepeatSymbol.symbols.Coda;
  }
  /**
   * A measure that can never be part of a multimeasure rest: one under a volta ending on any
   * staff, a measure that repeats the previous measure (the measure-repeat sign), or (kept from before)
   * the first measure of a part with more than one staff.
   * @param measureIndex
   */
  isMultimeasureBlocked(measureIndex: number): boolean {
    for (let i = 0; i < this.staves.length; ++i) {
      if (this.staves[i].getVoltasForMeasure(measureIndex).length > 0) {
        return true;
      }
      if (this.staves[i].isRepeatSymbol(measureIndex)) {
        return true;
      }
      if (measureIndex === 0 && i > 0 && this.staves[i].measureInstrumentMap[0]) {
        return true;
      }
    }
    return false;
  }
  /**
   * A landmark that belongs to the start of a measure.  A multimeasure rest ends before such a
   * measure, which starts the next one: a rehearsal mark, Segno or Coda, a repeat or double barline at
   * the start of the measure, an instrument change, or (compared with the previous measure) a key
   * signature, time signature or displayed tempo change.
   * @param measureIndex
   */
  isMultimeasureStartLandmark(measureIndex: number): boolean {
    const plainBar = [SmoBarline.barlines.singleBar, SmoBarline.barlines.noBar];
    for (let i = 0; i < this.staves.length; ++i) {
      const staff = this.staves[i];
      const measure = staff.measures[measureIndex];
      if (staff.isRehearsal(measureIndex)) {
        return true;
      }
      const symbol = measure.getRepeatSymbol();
      if (symbol && SmoScore.isStartRepeatSymbol(symbol.symbol)) {
        return true;
      }
      if (measureIndex > 0 && staff.measureInstrumentMap[measureIndex]) {
        return true;
      }
      if (plainBar.indexOf(measure.getStartBarline().barline) < 0) {
        return true;
      }
    }
    if (measureIndex > 0) {
      const measure = this.staves[0].measures[measureIndex];
      const prev = this.staves[0].measures[measureIndex - 1];
      if (measure.keySignature !== prev.keySignature) {
        return true;
      }
      if (!SmoTimeSignature.equal(measure.timeSignature, prev.timeSignature)) {
        return true;
      }
      const tempo = measure.getTempo();
      if (tempo.display && !SmoTempo.eq(tempo, prev.getTempo())) {
        return true;
      }
    }
    return false;
  }
  /**
   * A landmark that belongs to the end of a measure.  A multimeasure rest ends after such a measure:
   * To Coda, D.C. or D.S., Fine, or a repeat or double barline at the end of the measure.
   * @param measureIndex
   */
  isMultimeasureEndLandmark(measureIndex: number): boolean {
    const plainBar = [SmoBarline.barlines.singleBar, SmoBarline.barlines.noBar];
    for (let i = 0; i < this.staves.length; ++i) {
      const measure = this.staves[i].measures[measureIndex];
      const symbol = measure.getRepeatSymbol();
      if (symbol && SmoScore.isEndRepeatSymbol(symbol.symbol)) {
        return true;
      }
      if (plainBar.indexOf(measure.getEndBarline().barline) < 0) {
        return true;
      }
    }
    return false;
  }

  /**
   * Restore measure formats stored when a score is serialized
   */
  updateMeasureFormats() {
    this.staves.forEach((staff) => {
      staff.measures.forEach((measure) => {
        (this.formattingManager as SmoFormattingManager).updateFormat(measure);
      });
    });
  }
  /**
   * Add a measure to the score with the supplied parameters at the supplied index.
   * The defaults per staff may be different depending on the clef, key of the staff.
  */
  addDefaultMeasureWithNotes(measureIndex: number, parameters: SmoMeasureParams) {
    this.staves.forEach((staff) => {
      const defaultMeasure =
        SmoMeasure.getDefaultMeasureWithNotes(parameters);
      staff.addMeasure(measureIndex, defaultMeasure);
    });
    this.formattingManager?.updateForAddDelete(measureIndex, true);
    this.updateRenumberForAddDelete(measureIndex, true);
  }
  getLocalMeasureIndex(measureIndex: number) {
    let maxKey = -1;
    const keys = Object.keys(this.updateRenumberForAddDelete);
    keys.forEach((key) => {
      const numKey = parseInt(key, 10);
      if (numKey <= measureIndex && numKey > maxKey) {
        maxKey = numKey;
      }
    });
    if (maxKey < 0) {
      return measureIndex;
    }
    return this.renumberingMap[maxKey] + (measureIndex - maxKey);
  }

  /**
   * delete the measure at the supplied index in all the staves
  */
  deleteMeasure(measureIndex: number) {
    if (this.staves[0].measures.length < 2) {
      return; // the last measure is not deleted, so nothing moves
    }
    this.staves.forEach((staff) => {
      staff.deleteMeasure(measureIndex);
    });
    this.formattingManager?.updateForAddDelete(measureIndex, false);
    // adjust offset if text was attached to any missing measures after the deleted one.
    this.textGroups.forEach((tg: SmoTextGroup) => {
      if (tg.attachToSelector && (tg.selector as SmoSelector).measure >= measureIndex && (tg.selector as SmoSelector).measure > 0) {
        (tg.selector as SmoSelector).measure -= 1;
      }
    });
    this.updateRenumberForAddDelete(measureIndex, false);
  }
  /**
   * coordinate the ids of the display score with the stored score
   * @param other 
   */
  synchronizeTextGroups(other: SmoTextGroup[]) {
    this.textGroups = [];
    other.forEach((tg) => {
      const ntg = SmoTextGroup.deserializePreserveId(tg);
      this.textGroups.push(ntg);
    });
  }
  /**
   * get a measure 'compatible' with the measure at the given index, in terms
   * of key, time signature etc.
   * @param measureIndex 
   * @param staffIndex 
   * @returns 
   */
  getPrototypeMeasure(measureIndex: number, staffIndex: number, prototypeIndex?: number) {
    const staff = this.staves[staffIndex];
    let protomeasure: SmoMeasureParams = {} as SmoMeasureParams;

    // Since this staff may already have instrument settings, use the
    // immediately preceeding or post-ceding measure if it exists.
    if (typeof (prototypeIndex) === 'number' && prototypeIndex >= 0 && prototypeIndex < staff.measures.length) {
      // the caller says which measure the new one should copy
      protomeasure = staff.measures[prototypeIndex];
      const instrument = staff.getStaffInstrument(prototypeIndex);
      protomeasure.lines = instrument.lines;
    } else if (measureIndex < staff.measures.length) {
      protomeasure = staff.measures[measureIndex];
      const instrument = staff.getStaffInstrument(measureIndex);
      protomeasure.lines = instrument.lines;
    } else if (staff.measures.length) {
      protomeasure = staff.measures[staff.measures.length - 1];
      const instrument = staff.getStaffInstrument(staff.measures.length - 1);
      protomeasure.lines = instrument.lines;
    } else {
      protomeasure = SmoMeasure.defaults;
    }
    return SmoMeasure.getDefaultMeasureWithNotes(protomeasure);
  }

  /**
   * Give a measure prototype, create a new measure and add it to each staff, with the
   * correct settings for current time signature/clef.
   * @param measureIndex
   * @param prototypeIndex the measure the new one copies its settings from.  By default, the measure
   * that is at measureIndex now (or the last measure, if there is none).
   */
  addMeasure(measureIndex: number, prototypeIndex?: number) {
    let i = 0;
    for (i = 0; i < this.staves.length; ++i) {
      const staff = this.staves[i];
      const nmeasure = this.getPrototypeMeasure(measureIndex, i, prototypeIndex);
      if (nmeasure.voices.length <= nmeasure.getActiveVoice()) {
        nmeasure.setActiveVoice(0);
      }
      // It doesn't copy the format: a page break, for instance, belongs to the measure it was set on
      nmeasure.format = new SmoMeasureFormat(SmoMeasureFormat.defaults);
      staff.addMeasure(measureIndex, nmeasure, prototypeIndex);
    }
    this.formattingManager?.updateForAddDelete(measureIndex, true);
    // Update offsets for score modifiers that have a selector
    this.textGroups.forEach((tg: SmoTextGroup) => {
      if (typeof (tg.selector) === 'undefined') {
        return;
      }
      if (tg.attachToSelector && tg.selector.measure >= measureIndex && tg.selector.measure < this.staves[0].measures.length) {
        tg.selector.measure += 1;
      }
    });
    this.updateRenumberForAddDelete(measureIndex, true);
  }

  /**
   * Replace the measure at the given location.  Probably due to an undo operation or paste.
   * @param selector 
   * @param measure 
   */
  replaceMeasure(selector: SmoSelector, measure: SmoMeasure) {
    var staff = this.staves[selector.staff];
    staff.measures[selector.measure] = measure;
  }

  getSystemGroupForStaff(selection: SmoSelection) {
    const staffId: number = selection.staff.staffId;
    const measureIndex: number = selection.measure.measureNumber.measureIndex;
    const exist = this.systemGroups.find((sg: SmoSystemGroup) =>
      sg.startSelector.staff <= staffId &&
      sg.endSelector.staff >= staffId &&
      (sg.mapType === SmoSystemGroup.mapTypes.allMeasures ||
        (sg.startSelector.measure <= measureIndex &&
          sg.endSelector.measure >= measureIndex))
    );
    return exist;
  }
  getSystemGroupForStaffId(staffId: number){
    const sel = SmoSelection.measureSelection(this, staffId, 0);
    if (sel) {
      return this.getSystemGroupForStaff(sel);
    }
    return undefined;
  }

  getStavesForGroup(group: SmoSystemGroup) {
    return this.staves.filter((staff) => staff.staffId >= group.startSelector.staff &&
      staff.staffId <= group.endSelector.staff);
  }

  // ### addOrReplaceSystemGroup
  // Add a new staff grouping, or replace it if it overlaps and is different, or
  // remove it if it is identical (toggle)
  addOrReplaceSystemGroup(newGroup: SmoSystemGroup) {
    // Replace this group for any groups that overlap it.
    this.systemGroups = this.systemGroups.filter((sg) => !sg.overlaps(newGroup));
    this.systemGroups.push(newGroup);
  }
  removeSystemGroup(group: SmoSystemGroup) {
    this.systemGroups = this.systemGroups.filter((sg) => !sg.overlaps(group));
  }
  clearSystemGroups() {
    this.systemGroups = [];
  }

  isPartExposed(): boolean {
    if (this.staves.length > 2) {
      return false;
    }
    const staff = this.staves[0];
    const staveCount = staff.partInfo.stavesAfter + staff.partInfo.stavesBefore + 1;
    return staveCount === this.staves.length
      && staff.partInfo.stavesBefore === 0;
  }

  /**
   * Probably due to an undo operation, replace the staff at the given index.
   * @param index 
   * @param staff 
   */
  replaceStaff(index: number, staff: SmoSystemStaff) {
    const staves: SmoSystemStaff[] = [];
    let i = 0;
    for (i = 0; i < this.staves.length; ++i) {
      if (i !== index) {
        staves.push(this.staves[i]);
      } else {
        staves.push(staff);
      }
    }
    this.staves = staves;
  }
  /**
   * 
   * @param measureIndex 
   * @param key 
   */
  addKeySignature(measureIndex: number, key: string) {
    this.staves.forEach((staff) => {
      // Consider transpose for key of instrument
      const measure = staff.measures[measureIndex];
      const netOffset = measure.transposeIndex;
      const newKey = SmoMusic.vexKeySigWithOffset(key, netOffset, measure.enharmonicKey);
      staff.addKeySignature(measureIndex, newKey);
    });
  }

  /**
   * If the part is a transposing part, remove the transposition from the notes/staff.  This logic
   * assumes the measures previously had transposeIndex set up by the instrument map.
   */
  setTransposing() {
    this.staves.forEach((staff) => {
      staff.measures.forEach((mm) => {
        if (mm.transposeIndex !== 0) {
          const concert = SmoMusic.vexKeySigWithOffset(mm.keySignature, -1 * mm.transposeIndex, mm.enharmonicKey);
          mm.transposeToOffset(0, concert);
          mm.transposeIndex = 0;
          mm.keySignature = concert;
        }
      });
    });
  }
  /**
   * If the score is switching from transposing to non-transposing, update the index
   * and pitches.  This logic assumes we are changing from transposing to non-transposing.
   */
  setNonTransposing() {
    this.staves.forEach((staff) => {
      staff.measures.forEach((mm) => {
        const inst = staff.getStaffInstrument(mm.measureNumber.measureIndex);
        if (inst.keyOffset !== 0) {
          // (the part key, from the concert key)
          const concert = SmoMusic.vexKeySigWithOffset(mm.keySignature, inst.keyOffset, inst.enharmonicKey);
          mm.transposeToOffset(inst.keyOffset, concert);
          mm.transposeIndex = inst.keyOffset;
          mm.keySignature = concert;
          mm.enharmonicKey = inst.enharmonicKey;
        }
      });
    });
  }
  setNoteInstrumentProperties() {
    this.staves.forEach((staff) => {
      staff.measures.forEach((mm) => {
        const inst = staff.getStaffInstrument(mm.measureNumber.measureIndex);
        if (inst.isPercussion) {
          mm.voices.forEach((voice) => {
            voice.notes.forEach((note) => {
              if (inst.usePercussionNoteheads) {
                if (!note.isRest()) {
                  const intNote = SmoMusic.midiPitchToMidiNumber(SmoMusic.smoPitchToMidiString(
                    note.pitches[0], 0));
                  if (SmoInstrument.xNoteheadInstruments.indexOf(intNote) >= 0) {
                    note.setNoteHead('T2');
                  } else if (SmoInstrument.triNoteheadInstruments.indexOf(intNote) >= 0) {
                    note.setNoteHead('X2');
                  } else {
                    note.setNoteHead('');
                  }
                }
              }
            });
          });
        }
      });
    });
  }

  // ### addInstrument
  // add a new staff (instrument) to the score
  addStaff(parameters: SmoSystemStaffParams): SmoSystemStaff {
    let i = 0;
    if (this.staves.length === 0) {
      const staff = new SmoSystemStaff(parameters);
      this.staves.push(staff);
      this.activeStaff = 0;
      // For part views, we renumber the staves even if there is only one staff.
      if (staff.measures.length) {
        this.numberStaves();
      }
      return staff;
    }
    if (!parameters) {
      parameters = SmoSystemStaff.defaults;
    }
    const proto = this.staves[0];
    const measures: SmoMeasure[] = [];
    for (i = 0; i < proto.measures.length; ++i) {
      const measure: SmoMeasure = proto.measures[i];
      const jsonObj: SmoMeasureParamsSer = measure.serialize();
      // Need to do this since score serialization doesn't include TS in each measure
      jsonObj.timeSignature = measure.timeSignature.serialize();
      jsonObj.tempo = measure.tempo.serialize();
      jsonObj.tupletTrees = []; // assume no tuplets in a prototype measure
      let newMeasure = SmoMeasure.deserialize(jsonObj);
      newMeasure.measureNumber = measure.measureNumber;
      newMeasure.clef = parameters.measureInstrumentMap[0].clef as Clef;
      newMeasure.modifiers = [];
      newMeasure.transposeIndex = 0;
      // Consider key change if the proto measure is non-concert pitch
      newMeasure.keySignature =
        SmoMusic.vexKeySigWithOffset(measure.keySignature,
          newMeasure.transposeIndex - measure.transposeIndex, measure.enharmonicKey);
      newMeasure.voices = [{ notes: SmoMeasure.getDefaultNotes(newMeasure) }];
      measure.modifiers.forEach((modifier) => {
        const nmod: SmoMeasureModifierBase = SmoMeasureModifierBase.deserialize(modifier);
        newMeasure.modifiers.push(nmod);
      });
      measures.push(newMeasure);
    }
    parameters.measures = measures;
    const staff = new SmoSystemStaff(parameters);
    // Staves at or below the new one move down, so anything that refers to them by number moves too.
    // Done before the new staff is added, so its own selectors are left alone.
    if (parameters.staffId < this.staves.length) {
      this.shiftStaffReferences(parameters.staffId, 1);
    }
    this.staves.push(staff);
    let newPos = parameters.staffId;
    let curPos = this.staves.length - 1;
    while (curPos > newPos) {
      const lastStaff = this.staves[curPos];
      this.staves[curPos] = this.staves[curPos - 1];
      this.staves[curPos - 1] = lastStaff;
      curPos -= 1;
    }
    this.activeStaff = this.staves.length - 1;
    this.numberStaves();
    return staff;
  }
  /**
   * Where a new part goes, given the position the user asked for.  The position counts from 1, and
   * one more than the number of staves means after the last staff.  A part with more than one staff
   * is never split: if the position is inside one, the new part goes after it.
   * @param location the requested position, counting from 1
   * @returns the index at which to insert the first staff of the new part, 0 to the number of staves
   */
  resolveNewPartIndex(location: number): number {
    const staffCount = this.staves.length;
    const requested = typeof (location) === 'number' && Number.isFinite(location) ? Math.round(location) : staffCount + 1;
    const index = Math.min(Math.max(requested, 1), staffCount + 1) - 1;
    if (index < staffCount && this.staves[index].partInfo.stavesBefore > 0) {
      const part = this.staves[index].partInfo;
      return Math.min(index + part.stavesAfter + 1, staffCount);
    }
    return index;
  }
  /**
   * A staff was inserted at `fromIndex`, or removed.  Staff numbers at or beyond `fromIndex` move by
   * `delta` in everything that refers to a staff: staff modifiers and instruments, system groups, and
   * text attached to notes.
   * @param fromIndex the staff numbers that are this large or larger move
   * @param delta how far they move
   */
  shiftStaffReferences(fromIndex: number, delta: number) {
    this.staves.forEach((staff) => {
      staff.shiftStaffReferences(fromIndex, delta);
    });
    this.systemGroups.forEach((grp) => {
      if (grp.startSelector.staff >= fromIndex) {
        grp.startSelector.staff += delta;
      }
      if (grp.endSelector.staff >= fromIndex) {
        grp.endSelector.staff += delta;
      }
    });
    this.textGroups.forEach((tg) => {
      if (tg.selector && tg.selector.staff >= fromIndex) {
        tg.selector.staff += delta;
      }
    });
  }
  updateCompoundTimeSignature() {
    if (this.staves.length <= 0 || this.staves[0].measures.length <= 0) {
      return;
    }
    let existingTs = this.staves[0].measures[0].timeSignature;
    this.staves.forEach((stave: SmoSystemStaff) => {
      let index = 0;
      for (let i = 0; i < stave.measures.length; ++i) {
        const measure = stave.measures[i];
        if (!SmoTimeSignature.equal(existingTs, measure.timeSignature)) {
          index = 0;
          existingTs = measure.timeSignature;
        }
        measure.timeSignature.index = 
          Math.max(0, Math.min(measure.timeSignature.times.length - 1, index));
        if (measure.timeSignature.times.length > 1) {
          index = (index + 1) % measure.timeSignature.times.length;
        } else {
          index = 0;
        }
      }
    });
  }
  /**
   * delete any system groups that apply to deleted staves
   */
  updateSystemGroups() {
    const grpToKeep: SmoSystemGroup[] = [];
    this.systemGroups.forEach((grp) => {
      if (grp.startSelector.staff < this.staves.length &&
        grp.endSelector.staff < this.staves.length
      ) {
        grpToKeep.push(grp);
      }
    });
    this.systemGroups = grpToKeep;
  }
  /**
   * Remove the staff at the given index.  The staves after it move up, and so does everything that refers
   * to them.  A system group gets smaller if the staff was in it, and goes when only one staff is left.
   */
  removeStaff(index: number) {
    this.staves = this.staves.filter((_, ix) => ix !== index);
    this.systemGroups = this.systemGroups.filter((grp) => {
      const start = grp.startSelector.staff;
      const end = grp.endSelector.staff;
      return index < start || index > end || end - start > 1;
    });
    this.systemGroups.forEach((grp) => {
      if (grp.endSelector.staff === index) {
        grp.endSelector.staff -= 1;
      }
    });
    this.shiftStaffReferences(index + 1, -1);
    this.numberStaves();
    this.updateSystemGroups();
  }
  getStaffInstrument(selector: SmoSelector): SmoInstrument {
    const staff: SmoSystemStaff = this.staves[selector.staff];
    return staff.getStaffInstrument(selector.measure);
  }
  /**
   * The instruments used anywhere in the score: the `instrument` key of every instrument
   * on every staff, each listed once.  This includes 'none', if a staff has no instrument.
   */
  getInstrumentKeys(): string[] {
    const keys: string[] = [];
    this.staves.forEach((staff) => {
      Object.keys(staff.measureInstrumentMap).forEach((measureIndex) => {
        const key = staff.measureInstrumentMap[parseInt(measureIndex, 10)].instrument;
        if (keys.indexOf(key) < 0) {
          keys.push(key);
        }
      });
    });
    return keys;
  }

  swapStaves(index1: number, index2: number): void {
    if (this.staves.length < index1 || this.staves.length < index2) {
      return;
    }
    const tmpStaff = this.staves[index1];
    this.staves[index1] = this.staves[index2];
    this.staves[index2] = tmpStaff;
    // Both at once: one after the other would give both staves the same number
    this.staves.forEach((staff) => {
      staff.renumberStaffReferences((ix) => ix === index1 ? index2 : ix === index2 ? index1 : ix);
    });
    this.numberStaves();
  }

  updateTextGroup(textGroup: SmoTextGroup, toAdd: boolean) {
    const tgid = typeof (textGroup) === 'string' ? textGroup :
      textGroup.attrs.id;
    const ar = this.textGroups.filter((tg) => tg.attrs.id !== tgid);
    const selector = textGroup.selector;
    this.textGroups = ar;
    if (toAdd) {
      this.textGroups.push(textGroup);
      // If this is attached to music, push the group to the part
      if (textGroup.attachToSelector && selector) {        
        const stave = this.staves[selector.staff];
        if (stave.partInfo.preserveTextGroups) {
          const partGroup = SmoTextGroup.deserializePreserveId(textGroup);
          if (partGroup.selector) {
            partGroup.selector.staff = 0; // TODO: works for 2-staff parts?
            // Maybe: if (stave.partInfo.stavesAfter) set it to 1.
          }
          stave.partInfo.updateTextGroup(partGroup, toAdd);
        }
      }
    }
  }
  addTextGroup(textGroup: SmoTextGroup) {
    this.updateTextGroup(textGroup, true);
  }
  getTextGroups() {
    return this.textGroups;
  }
  scaleTextGroups(scale: number) {
    this.textGroups.forEach((tg: SmoTextGroup) => {
      tg.scaleText(scale);
    });
  }

  /**
   * Remove the text that is attached to the notes of a measure, from the score and from the part
   * information of the staff.  Used when the notes of the measure are removed.
   * @param staffIndex the staff of the measure
   * @param measureIndex the index of the measure
   */
  removeTextAttachedToMeasure(staffIndex: number, measureIndex: number) {
    const attachedHere = (tg: SmoTextGroup) => tg.attachToSelector && tg.selector
      && tg.selector.staff === staffIndex && tg.selector.measure === measureIndex;
    this.textGroups = this.textGroups.filter((tg) => !attachedHere(tg));
    const staff = this.staves[staffIndex];
    if (staff) {
      // Part text is kept relative to the part, so the staff is not compared
      staff.partInfo.textGroups = staff.partInfo.textGroups.filter((tg) =>
        !(tg.attachToSelector && tg.selector && tg.selector.measure === measureIndex));
    }
  }
  removeTextGroup(textGroup: SmoTextGroup) {
    this.updateTextGroup(textGroup, false);
  }

  setLyricAdjustWidth(adjustNoteWidth: boolean) {
    this.staves.forEach((staff) => {
      staff.setLyricAdjustWidth(adjustNoteWidth);
    });
  }

  setChordAdjustWidth(adjustNoteWidth: boolean) {
    this.staves.forEach((staff) => {
      staff.setChordAdjustWidth(adjustNoteWidth);
    });
  }
  // ### setLyricFont
  // set the font for lyrics, which are the same for all lyrics in the score
  setLyricFont(fontInfo: FontInfo) {
    this.staves.forEach((staff) => {
      staff.setLyricFont(fontInfo);
    });
    const fontInst: FontPurpose | undefined = this.fonts.find((fn) => fn.purpose === SmoScore.fontPurposes.LYRICS);
    if (typeof (fontInst) === 'undefined') {
      return;
    }
    fontInst.family = fontInfo.family ?? '';
    fontInst.size = parseInt(SmoScoreText.fontPointSize(fontInfo.size).toString());
    fontInst.custom = true;
  }

  setChordFont(fontInfo: FontInfo) {
    this.staves.forEach((staff) => {
      staff.setChordFont(fontInfo);
    });
  }

  get measures() {
    if (this.staves.length === 0) {
      return [];
    }
    return this.staves[this.activeStaff].measures;
  }
  incrementActiveStaff(offset: number) {
    if (offset < 0) {
      offset = offset + this.staves.length;
    }
    const nextStaff = (this.activeStaff + offset) % this.staves.length;
    if (nextStaff >= 0 && nextStaff < this.staves.length) {
      this.activeStaff = nextStaff;
    }
    return this.activeStaff;
  }

  setActiveStaff(index: number) {
    this.activeStaff = index <= this.staves.length ? index : this.activeStaff;
  }
}
