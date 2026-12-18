// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { RemoveElementLike, SvgBox, SvgPoint } from '../../smo/data/common';
import { SmoMeasure, SmoVoice } from '../../smo/data/measure';
import { SmoScore } from '../../smo/data/score';
import { SmoTextGroup } from '../../smo/data/scoreText';
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { SmoNote } from '../../smo/data/note';
import { SmoSystemStaff } from '../../smo/data/systemStaff';
import { StaffModifierBase, SmoSlur } from '../../smo/data/staffModifiers';
import { VxMeasure } from '../vex/vxMeasure';
import { SuiMapper } from './mapper';
import { VxSystem } from '../vex/vxSystem';
import { SvgHelpers, StrokeInfo } from './svgHelpers';
import { SuiPiano } from './piano';
import { SuiLayoutFormatter, RenderedPage } from './formatter';
import {
  DrawnLayout, DrawnLine, LineLayout, applyEstimatedBoxes, bindLineToScore, captureLayout, changedLines, emptyDrawnLayout,
  lineClass, lineMeasures, lineOfMeasure, linesForEdit, linesWithChangedMarkings, markingsForMeasures,
  measureKey, recordMeasuredBoxes, restoreMeasuredBoxes
} from './layoutSnapshot';
import { SmoBeamer } from '../../smo/xform/beamers';
import { SuiTextBlock } from './textRender';
import { layoutDebug } from './layoutDebug';
import { SourceSansProFont } from '../../styles/font_metrics/ssp-sans-metrics';
import { SmoRenderConfiguration, SuiNavigation } from './configuration';
import { createTopDomContainer } from '../../common/htmlHelpers';
import { UndoBuffer } from '../../smo/xform/undo';
import { SvgPageMap, SvgPage } from './svgPageMap';
import { VexFlow, drawnBox, recordBoxFallback, clearBoxFallbacks } from '../../common/vex';
import { Note } from '../../common/vex';
import { SplendidGrandPiano, Soundfont, Reverb } from "smplr";
// import {   AudioWorkletNode,
//   AudioContext as StandardizedAudioContext, } from 'standardized-audio-context'

declare var $: any;
const VF = VexFlow;
/**
 * a renderer creates the SVG render context for vexflow from the given element. Then it
 * renders the initial score.
 * @category SuiRender
 */
 export interface ScoreRenderParams {
  elementId: any,
  score: SmoScore,
  config: SmoRenderConfiguration,
  undoBuffer: UndoBuffer,
  debug: layoutDebug
}
/**
 * @category SuiRender
 */
export interface MapParameters {
  vxSystem: VxSystem, measuresToBox: SmoMeasure[], modifiersToBox: StaffModifierBase[], printing: boolean,
  /** the staff markings that covered the line when it was drawn, see markingsForMeasures */
  markings?: string,
  /**
   * true if a measure of the line had been replaced by a new object since the last layout.  The
   * line has to be drawn again once the formatter has run.
   */
  replaced?: boolean
}
/**
 * This module renders the entire score.  It calculates the layout first based on the
 * computed dimensions.
  * @category SuiRender
**/
export class SuiScoreRender {
  constructor(params: ScoreRenderParams) {    
    this.elementId = params.elementId;
    this.score = params.score;
    this.debug = params.debug;
    this.navigation = params.config.navigation;
    this.vexContainers = new SvgPageMap(
      { layout: this.score.layoutManager!.globalLayout,
         container: this.elementId, 
         pages: this.score.layoutManager!.pageLayouts,
         debug: this.debug 
      });
    this.setViewport();
  }
  debug: layoutDebug;
  elementId: any;
  startRenderTime: number = 0;
  formatter: SuiLayoutFormatter | null = null;
  vexContainers: SvgPageMap;
  // vexRenderer: any = null;
  score: SmoScore | null = null;
  navigation: SuiNavigation;
  measureMapper: SuiMapper | null = null;
  /** lines that have been drawn by the pass in progress and are waiting to be measured */
  measuresToMap: Map<number, MapParameters> = new Map();
  viewportChanged: boolean = false;
  renderTime: number = 0;
  backgroundRender: boolean = false;
  static debugMask: number = 0;
  renderedPages: Record<number, RenderedPage | null> = {};
  _autoAdjustRenderTime: boolean = true;
  lyricsToOffset: Map<number, VxSystem> = new Map();
  renderingPage: number = -1;  
  /** the lines (systems) that are on the screen, and the layout each was drawn with */
  drawnLayout: DrawnLayout = emptyDrawnLayout();
  /** the layout of each line from the last run of the formatter */
  currentLayout: Map<number, LineLayout> = new Map();
  /** lines the next pass has to draw whatever their layout, e.g. because a measure was un-rendered */
  linesToRedraw: Set<number> = new Set();
  /**
   * When true (the default), the pass that follows an edit draws only the lines whose layout
   * changed.  Set it to false to draw every line on every pass, as older versions did.
   */
  incrementalRedraw: boolean = true;
  /**
   * How long, in milliseconds, a pass that draws only some of the lines may draw without a pause.
   * A pass that finishes within this time shows no progress bar.  One that does not shows the
   * progress bar when the time is up and draws its remaining lines one per animation frame.
   * A pass that draws every line always does that from its first line; 0 makes every pass do so.
   */
  unpacedDrawTime: number = 100;
  /**
   * The score is laid out again right after an edit, in the same step as the edit is drawn, when
   * the last layout took no longer than this many milliseconds.  The lines the edit moved are then
   * drawn at once.  When the layout takes longer, or this is 0, that waits until editing pauses.
   */
  editLayoutTime: number = 50;
  /** how long, in milliseconds, the last layout of the score took */
  layoutTime: number = 0;
  /** true when the pass in progress, or the last one, draws every line */
  drawingAllLines: boolean = true;
  /**
   * true when the page SVGs were re-created (see setViewport) and no layout has run since.  Nothing
   * is on the screen then, not even the text that belongs to no line, so the next pass draws
   * every line, and no line is drawn before it.
   */
  pagesReset: boolean = false;
  get autoAdjustRenderTime() {
    return this._autoAdjustRenderTime;
  }
  set autoAdjustRenderTime(value: boolean) {
    this._autoAdjustRenderTime = value;
  }
  getRenderer(box: SvgBox | SvgPoint): SvgPage | null {
    return this.vexContainers.getRenderer(box);
  }
  renderTextGroup(gg: SmoTextGroup) {
    let ix = 0;
    let jj = 0;
    if (gg.skipRender || this.score === null || this.measureMapper === null) {
      return;
    }
    gg.elements.forEach((element) => {
      RemoveElementLike(element);
    });
    gg.elements = [];
    const layoutManager = this.score!.layoutManager!;
    const scaledScoreLayout = layoutManager.getScaledPageLayout(0);
    // If this text hasn't been rendered before, estimate the logical box.
    const dummyContainer = this.vexContainers.getRendererFromModifier(gg);
    if (dummyContainer && !gg.logicalBox) {
      const dummyBlock = SuiTextBlock.fromTextGroup(gg, dummyContainer, this.vexContainers, this.measureMapper!.scroller);
      gg.logicalBox = dummyBlock.getLogicalBox();
    }

    // If this is a per-page score text, get a text group copy for each page.
    // else the array contains the original.
    const groupAr = SmoTextGroup.getPagedTextGroups(gg, this.score!.layoutManager!.pageLayouts.length, scaledScoreLayout.pageHeight);
    groupAr.forEach((newGroup) => {
      let container: SvgPage = this.vexContainers.getRendererFromModifier(newGroup);
      // If this text is attached to the measure, base the block location on the rendered measure location.
      if (newGroup.attachToSelector) {
        // If this text is attached to a staff that is not visible, don't draw it.
        let mappedStaff = this.score!.staves.find((staff) => staff.staffId === newGroup.selector!.staff);
        // We used to translate the staff id here, but this should already be done.  The mapped staff of the text group
        // should always match the displayed version of the text group, if this is the view score.
        if (!mappedStaff) {
          return;
        }
        // Indicate the new map;
        // newGroup.selector.staff = mappedStaff.staffId;        
        const mmSel: SmoSelection | null = SmoSelection.measureSelection(this.score!, mappedStaff.staffId, newGroup.selector!.measure);
        if (mmSel) {
          const mm = mmSel.measure;
          if (mm.svg.logicalBox.width > 0) {
            const xoff = mm.svg.staffX + mm.format.padLeft + newGroup.musicXOffset;
            const yoff = (mm.svg.staffY - container.box.y) + newGroup.musicYOffset;
            newGroup.textBlocks[0].text.x = xoff;
            newGroup.textBlocks[0].text.y = yoff;
          }
        }
      }
      if (container) {
        const block = SuiTextBlock.fromTextGroup(newGroup, container, this.vexContainers, this.measureMapper!.scroller);
        block.render();
        block.inlineBlocks.forEach((ib) => {
          gg.elements.push(ib.text.element);
        });
        // For the first one we render, use that as the bounding box for all the text, for
        // purposes of mapper/tracker
        if (ix === 0) {
          gg.logicalBox = JSON.parse(JSON.stringify(block.logicalBox));
          // map all the child scoreText objects, too.
          for (jj = 0; jj < gg.textBlocks.length; ++jj) {
            gg.textBlocks[jj].text.logicalBox = JSON.parse(JSON.stringify(block.inlineBlocks[jj].text.logicalBox));
          }
        }
        ix += 1;
      }
    });
  }
  
  // ### unrenderAll
  // ### Description:
  // Delete all the svg elements associated with the score.
  unrenderAll() {
    if (!this.score) {
      return;
    }
    this.score.staves.forEach((staff) => {
      this.unrenderStaff(staff);
    });
    // $(this.context.svg).find('g.lineBracket').remove();
  }
  // ### unrenderStaff
  // ### Description:
  // See unrenderMeasure.  Like that, but with a staff.
  unrenderStaff(staff: SmoSystemStaff) {
    staff.measures.forEach((measure) => {
      this.unrenderMeasure(measure);
    });
    staff.renderableModifiers.forEach((modifier) => {
      if (modifier.element) {
        modifier.element.remove();
        modifier.element = null;
      }
    });
  }
  clearRenderedPage(pg: number) {
    if (this.renderedPages[pg]) {
      this.renderedPages[pg] = null;
    }
    // every line of that page is drawn by the next pass
    this.drawnLayout.lines.forEach((line, lineIndex) => {
      if (line.layout.pageIndex === pg) {
        this.linesToRedraw.add(lineIndex);
      }
    });
  }
  // ### _setViewport
  // Create (or recrate) the svg viewport, considering the dimensions of the score.
  setViewport() {
    if (this.score === null) {
      return;
    }
    const layoutManager = this.score!.layoutManager!;
    // All pages have same width/height, so use that
    const layout = layoutManager.getGlobalLayout();
    this.vexContainers.updateLayout(layout, layoutManager.pageLayouts);
    this.renderedPages = {};
    // The page SVGs were re-created, so no line is on the screen any more.
    this.drawnLayout = emptyDrawnLayout();
    this.linesToRedraw.clear();
    this.pagesReset = true;
    this.viewportChanged = true;
    if (this.measureMapper) {
      this.measureMapper.scroller.scrollAbsolute(0, 0);
    }
    if (this.measureMapper) {
      this.measureMapper.scroller.updateViewport();
    }
    // this.context.setFont(this.font.typeface, this.font.pointSize, "").setBackgroundFillStyle(this.font.fillStyle);
    if (SuiScoreRender.debugMask) {
      console.log('layout setViewport: pstate initial');
    }
  }

  async unrenderTextGroups(): Promise<void> {
    return new Promise((resolve) => {
      // remove existing modifiers, and also remove parent group for 'extra'
      // groups associated with pagination (once per page etc)
      for (var i = 0; i < this.score!.textGroups.length; ++i) {
        const tg = this.score!.textGroups[i];
        tg.elements.forEach((element) => {
          RemoveElementLike(element);
        });
        tg.elements = [];
      }
      resolve();
    });
  }
  /**
   * The text groups that are displayed: those of the score, or the part's own when a part is shown.
   */
  displayedTextGroups(): SmoTextGroup[] {
    if (!this.score) {
      return [];
    }
    if (this.score.isPartExposed() && this.score.staves[0].partInfo.preserveTextGroups) {
      return this.score.staves[0].partInfo.textGroups;
    }
    return this.score.textGroups;
  }
  async renderTextGroups(): Promise<void> {
    return new Promise((resolve) => {
      const tgs = this.displayedTextGroups();
      // group.classList.add('all-score-text');
      for (var i = 0; i < tgs.length; ++i) {
        const tg = tgs[i];
        this.renderTextGroup(tg);
      }
      resolve();
    });
  }
  /**
   * Draw again the text that is attached to a measure on one of the given lines.  Used when only
   * some lines were drawn: other text has not moved.
   * @param lines
   */
  renderTextGroupsForLines(lines: number[]) {
    this.displayedTextGroups().forEach((tg) => {
      if (!tg.attachToSelector || !tg.selector) {
        return;
      }
      const measureIndex = tg.selector.measure;
      const onLine = lines.some((lineIx) => {
        const layout = this.currentLayout.get(lineIx);
        return typeof(layout) !== 'undefined' && layout.firstMeasure <= measureIndex && layout.lastMeasure >= measureIndex;
      });
      if (onLine) {
        this.renderTextGroup(tg);
      }
    });
  }
  async rerenderTextGroups(): Promise<void> {
    await this.unrenderTextGroups();
    await this.renderTextGroups();
  }

  /**
   * for music we've just rendered, get the bounding boxes.  We defer this step so we don't force
   * a reflow, which can slow rendering.
   * @param vxSystem 
   * @param measures 
   * @param modifiers 
   * @param printing 
   */
  measureRenderedElements(vxSystem: VxSystem, measures: SmoMeasure[], modifiers: StaffModifierBase[], printing: boolean) {
    const pageContext =  vxSystem.context;
    // Boxes come from VexFlow's geometry, which is right for music drawn as font text.  The SVG is
    // measured only where VexFlow has no box, and that is recorded (specs/053-vexflow-5, research D8).
    measures.forEach((smoMeasure) => {
      const element = smoMeasure.svg.element;
      const vxMeasure = vxSystem.getVxMeasure(smoMeasure);
      const measureBox = vxMeasure ? vxMeasure.vexBox() : null;
      if (measureBox) {
        smoMeasure.setBox(measureBox, 'vxMeasure bounding box');
      } else if (element) {
        smoMeasure.setBox(pageContext.offsetBbox(element), 'vxMeasure bounding box');
        recordBoxFallback('measure', smoMeasure.id);
      }
      if (vxMeasure) {
        vxMeasure.modifiersToBox.forEach((modifier) => {
          const box = drawnBox(modifier, pageContext);
          if (box) {
            modifier.logicalBox = box;
          } else if (modifier.element) {
            modifier.logicalBox = pageContext.offsetBbox(modifier.element);
            recordBoxFallback(modifier.ctor, modifier.attrs.id);
          }
        });
        // unit test codes don't have tracker.
        if (this.measureMapper) {
          const tmpStaff: SmoSystemStaff | undefined = this.score!.staves.find((ss) => ss.staffId === smoMeasure.measureNumber.staffId);
          if (tmpStaff) {
            this.measureMapper.mapMeasure(tmpStaff, smoMeasure, printing);
          }
        }
      }
    });
    modifiers.forEach((modifier) => {
      const box = drawnBox(modifier, pageContext);
      if (box) {
        modifier.logicalBox = box;
      } else if (modifier.element) {
        modifier.logicalBox = pageContext.offsetBbox(modifier.element);
        recordBoxFallback(modifier.ctor, modifier.attrs.id);
      }
    });
  }
  /**
   * Remove what was drawn for a line (system): every element tagged with the line's class, on the
   * page the line was drawn on and on the page it is laid out on now, and the notes mapped for it.
   * The other lines on those pages are not touched.
   * @param lineIx
   */
  clearLineDrawing(lineIx: number) {
    const pages: Set<number> = new Set();
    const drawn = this.drawnLayout.lines.get(lineIx);
    const current = this.currentLayout.get(lineIx);
    if (drawn) {
      pages.add(drawn.layout.pageIndex);
    }
    if (current) {
      pages.add(current.pageIndex);
    }
    pages.forEach((pageIndex) => {
      const page = this.vexContainers.getRendererForPage(pageIndex);
      if (page) {
        SvgHelpers.removeElementsByClass(page.svg, lineClass(lineIx));
        page.clearLine(lineIx);
      }
    });
  }
  /**
   * Draw what belongs at the start of a line: the measure number, the part names when they are
   * shown, and the marker for a forced line break.  They are tagged with the line's class, so they
   * are removed with the line.  They are placed from the boxes the formatter estimated.
   * @param lineIx
   * @param printing
   */
  numberLine(lineIx: number, printing: boolean) {
    if (!this.score || !this.formatter || !this.formatter.systems[lineIx]) {
      return;
    }
    const firstColumn = this.formatter.systems[lineIx].systems[0];
    if (!firstColumn || firstColumn.length < 1) {
      return;
    }
    const layout = this.currentLayout.get(lineIx);
    const boxOf = (mm: SmoMeasure): SvgBox => layout?.estimatedBoxes[measureKey(mm)] ?? mm.svg.logicalBox;
    const measureIndex = firstColumn[0].measureNumber.measureIndex;
    const measure = this.score.staves[0].measures[measureIndex];
    const context = this.vexContainers.getRendererForPage(firstColumn[0].svg.pageIndex);
    if (!measure || !context) {
      return;
    }
    const numberClass = 'measure-number ' + lineClass(lineIx);
    // For scores with more than one part, put a helper part number on there.
    if (this.score.preferences.showPartNames && !printing && !this.score.isPartExposed()) {
      this.score.staves.forEach((curStaff) => {
        const mm = curStaff.measures[measureIndex];
        if (mm && curStaff.partInfo.partAbbreviation.length > 0) {
          const numAr: any[] = [];
          const box = boxOf(mm);
          const modBox = context.offsetSvgPoint(box);
          numAr.push({ y: modBox.y + box.height / 2 });
          numAr.push({ x: modBox.x - (20 +  curStaff.partInfo.partAbbreviation.length) });
          numAr.push({ 'font-family': SourceSansProFont.fontFamily });
          numAr.push({ 'font-size': '10pt' });
          SvgHelpers.placeSvgText(context.svg, numAr, numberClass, curStaff.partInfo.partAbbreviation);
        }
      });
    }
    if (measureIndex > 0) {
      const numAr: any[] = [];
      const modBox = context.offsetSvgPoint(boxOf(measure));
      numAr.push({ y: modBox.y - 10 });
      numAr.push({ x: modBox.x });
      numAr.push({ 'font-family': SourceSansProFont.fontFamily });
      numAr.push({ 'font-size': '10pt' });
      SvgHelpers.placeSvgText(context.svg, numAr, numberClass, (measure.measureNumber.displayMeasure + 1).toString());

      // Show line-feed symbol
      if (measure.format.systemBreak && !printing) {
        const starAr: any[] = [];
        const symbol = '\u21b0';
        starAr.push({ y: modBox.y - 5 });
        starAr.push({ x: modBox.x + 25 });
        starAr.push({ 'font-family': SourceSansProFont.fontFamily });
        starAr.push({ 'font-size': '12pt' });
        SvgHelpers.placeSvgText(context.svg, starAr, 'measure-format measure-linebreak ' + lineClass(lineIx), symbol);
      }
    }
  }
  /**
   * Draw one line (system) of the score: every measure of every staff, the staff markings of every
   * staff, endings, brackets, and the number and markers that belong to the line.  Whatever was
   * drawn for the line before is removed first.
   *
   * Both the pass over the score and the redraw that follows an edit draw a line through this
   * method, so the two cannot disagree.  The geometry is the one the formatter last computed.
   * Nothing is measured here.
   * @param lineIx
   * @param printing
   * @returns what was drawn, for the caller to measure; null when there is nothing to draw
   */
  drawLine(lineIx: number, printing: boolean): MapParameters | null {
    if (this.score === null || this.formatter === null || this.measureMapper === null) {
      return null;
    }
    const lineRender = this.formatter.systems[lineIx];
    // Undo and paste replace measure objects.  Draw the measures that are in the score now.
    const replaced = bindLineToScore(this.score, lineRender);
    const measures = lineMeasures(lineRender);
    if (measures.length < 1) {
      return null;
    }
    const measuresToBox: SmoMeasure[] = [];
    const modifiersToBox: StaffModifierBase[] = [];
    const columns: Record<number, SmoMeasure[]> = lineRender.systems;
    const layout = this.currentLayout.get(lineIx);
    this.clearLineDrawing(lineIx);
    // Start from what the formatter estimated, whether or not the measures were measured since.
    if (layout) {
      applyEstimatedBoxes(layout, measures);
    }
    const context = this.vexContainers.getRendererForPage(measures[0].svg.pageIndex);
    const vxSystem: VxSystem = new VxSystem(context, 0, lineIx, this.score);
    const colKeys = Object.keys(columns).map((key) => parseInt(key, 10)).sort((a, b) => a - b);
    colKeys.forEach((colKey) => {
      let firstInColumn = true;
      columns[colKey].forEach((measure: SmoMeasure) => {
        vxSystem.renderMeasure(measure, printing, firstInColumn);
        firstInColumn = false;
        const pageIndex = measure.svg.pageIndex;
        const renderMeasures = this.renderedPages[pageIndex];
        if (!renderMeasures) {
          this.renderedPages[pageIndex] = {
            startMeasure: measure.measureNumber.measureIndex,
            endMeasure: measure.measureNumber.measureIndex
          }
        } else {
          renderMeasures.endMeasure = measure.measureNumber.measureIndex;
        }
        measuresToBox.push(measure);
        if (!printing && !measure.format.isDefault) {
          const at: any[] = [];
          at.push({ y: measure.svg.logicalBox.y - 5 });
          at.push({ x: measure.svg.logicalBox.x + 25 });
          at.push({ 'font-family': SourceSansProFont.fontFamily });
          at.push({ 'font-size': '12pt' });
          SvgHelpers.placeSvgText(context.svg, at, 'measure-format ' + lineClass(lineIx), '*');
        }
      });
    });
    this.score.staves.forEach((stf) => {
      this.renderModifiers(stf, vxSystem).forEach((modifier) => {
        modifiersToBox.push(modifier);
      });
    });
    vxSystem.renderEndings(this.measureMapper.scroller);
    vxSystem.renderRehearsalMarks();
    this.numberLine(lineIx, printing);
    const markings = layout ? markingsForMeasures(this.score, layout.firstMeasure, layout.lastMeasure) : '';
    return { vxSystem, measuresToBox, modifiersToBox, printing, markings, replaced };
  }
  /**
   * Remember that a line is on the screen, and what it was drawn with.  Call after the line is measured.
   * @param lineIx
   * @param markings the staff markings that covered the line when it was drawn
   */
  recordDrawnLine(lineIx: number, markings?: string) {
    if (!this.score || !this.formatter) {
      return;
    }
    const layout = this.currentLayout.get(lineIx);
    if (!layout) {
      return;
    }
    const line: DrawnLine = {
      layout,
      measuredBoxes: {},
      markings: markings ?? markingsForMeasures(this.score, layout.firstMeasure, layout.lastMeasure)
    };
    recordMeasuredBoxes(line, lineMeasures(this.formatter.systems[lineIx]));
    this.drawnLayout.lines.set(lineIx, line);
    this.drawnLayout.pageCount = this.score.layoutManager?.pageLayouts.length ?? 0;
  }
  /**
   * Draw a line as part of a pass over the score.  It is measured when the pass has drawn all its lines.
   */
  _renderSystem(lineIx: number, printing: boolean) {
    const drawn = this.drawLine(lineIx, printing);
    if (!drawn) {
      return;
    }
    const timestamp = new Date().valueOf();
    this.measuresToMap.set(lineIx, drawn);
    this.lyricsToOffset.set(lineIx, drawn.vxSystem);
    this.debug.setTimestamp(layoutDebug.codeRegions.POST_RENDER, new Date().valueOf() - timestamp);
  }
  /**
   * End a pass over the score: draw the text, measure the lines the pass drew, and mark the
   * display as up to date.
   * @param lines the lines the pass drew
   * @param pacedAfter how many lines were drawn before the pass began to wait for a frame after
   *   each line and show the progress bar, or -1 when it never did
   * @param left how many lines the pass left for the next one
   */
  async finishPass(lines: number[], pacedAfter: number, left: number = 0) {
    // The measure numbers and markers were drawn with each line.  Text that is not part of a
    // line is drawn again only when every line was; otherwise just the text attached to a
    // measure on a line that was drawn.
    if (this.drawingAllLines) {
      await this.rerenderTextGroups();
    } else {
      this.renderTextGroupsForLines(lines);
    }
    this.measuresToMap.forEach((mm, drawnLine) => {
      this.measureRenderedElements(mm.vxSystem, mm.measuresToBox, mm.modifiersToBox, mm.printing);
      this.recordDrawnLine(drawnLine, mm.markings);
    });
    this.lyricsToOffset.forEach((vv) => {
      vv.updateLyricOffsets();
    });
    this.measuresToMap = new Map();
    this.lyricsToOffset = new Map();
    // We pro-rate the background render timer on how long it takes
    // to actually render the score, so we are not thrashing on a large
    // score.
    const elapsed = new Date().valueOf() - this.startRenderTime;
    if (this._autoAdjustRenderTime) {
      this.renderTime = elapsed;
    }
    if (pacedAfter >= 0) {
      this.navigation.hideProgressModal();
    }
    // indicate the display is 'clean' and up-to-date with the score
    $('body').removeClass('refresh-1');
    if (this.measureMapper !== null) {
      this.measureMapper.updateMap();
      if (this.debug.mask & layoutDebug.values['artifactMap']) {
        this.score?.staves.forEach((staff) => {
          staff.measures.forEach((mm) => {
            mm.voices.forEach((voice: SmoVoice) => {
              voice.notes.forEach((note) => {
                if (note.logicalBox) {
                  const page = this.vexContainers.getRendererFromPoint(note.logicalBox);
                  if (page) {
                    const noteBox = SvgHelpers.smoBox(note.logicalBox);
                    noteBox.y -= page.box.y;
                    SvgHelpers.debugBox(page.svg, noteBox, 'measure-place-dbg', 0);
                  }
                }
              });
            });
          });
        });
      }
    }
    this.backgroundRender = false;
    if (SuiScoreRender.debugMask) {
      console.log(`layout: drew ${lines.length} lines in ${elapsed} ms` +
        (pacedAfter < 0 ? ' without a pause' : `, paced after ${pacedAfter}`) +
        (left > 0 ? `, ${left} left for the next pass` : ''));
    }
  }
  
  // ### unrenderMeasure
  // All SVG elements are associated with a logical SMO element.  We need to erase any SVG element before we change a SMO
  // element in such a way that some of the logical elements go away (e.g. when deleting a measure).
  unrenderMeasure(measure: SmoMeasure) {
    if (!measure) {
      return;
    }
    const modId = 'mod-' + measure.measureNumber.staffId + '-' + measure.measureNumber.measureIndex;
    const context = this.vexContainers.getRenderer(measure.svg.logicalBox);
    if (!context) {
      return;
    }
    SvgHelpers.removeElementsByClass(context.svg, modId);

    if (measure.svg.element) {
      measure.svg.element.remove();
      measure.svg.element = null;
      if (measure.svg.tabElement) {
        measure.svg.tabElement.remove();
        measure.svg.tabElement = undefined;
      }
    }
    const renderPage = this.renderedPages[measure.svg.pageIndex];
    if (renderPage) {
      this.renderedPages[measure.svg.pageIndex] = null;
    }
    // the line this measure is on is drawn by the next pass
    const lineIx = lineOfMeasure(this.currentLayout, measure.measureNumber.measureIndex);
    if (lineIx >= 0) {
      this.linesToRedraw.add(lineIx);
    }
    measure.setYTop(0, 'unrender');
  }
  /**
   * If a slur end points at a grace note that was drawn with its note, return the grace note;
   * otherwise the note's own VexFlow note.
   */
  graceVexNote(selector: SmoSelector, note: SmoNote | null, vexNote: Note | null): Note | null {
    if (!vexNote || !note) {
      return vexNote;
    }
    const ix = SmoSlur.graceIndex(selector, note);
    if (ix < 0) {
      return vexNote;
    }
    return (note.graceNotes[ix].vexGraceNote as Note | null) ?? vexNote;
  }
 // ### _renderModifiers
  // ### Description:
  // Render staff modifiers (modifiers straddle more than one measure, like a slur).  Handle cases where the destination
  // is on a different system due to wrapping.
  renderModifiers(staff: SmoSystemStaff, system: VxSystem): StaffModifierBase[] {
    let nextNote: SmoSelection | null = null;
    let lastNote: SmoSelection | null = null;
    let testNote: Note | null = null;
    let vxStart: Note | null = null;
    let vxEnd: Note | null = null;
    const modifiersToBox: StaffModifierBase[] = [];
    const removedModifiers: StaffModifierBase[] = [];
    if (this.score === null || this.measureMapper === null) {
      return [];
    }
    const renderedId: Record<string, boolean> = {};
    staff.renderableModifiers.forEach((modifier) => {
      let startNote = SmoSelection.noteSelection(this.score!,
        modifier.startSelector.staff, modifier.startSelector.measure, modifier.startSelector.voice, modifier.startSelector.tick);
      let endNote = SmoSelection.noteSelection(this.score!,
        modifier.endSelector.staff, modifier.endSelector.measure, modifier.endSelector.voice, modifier.endSelector.tick);
      if (!startNote || !endNote) {
        // If the modifier doesn't have score endpoints, delete it from the score
        removedModifiers.push(modifier);
        return;
      }
      if (startNote.note !== null) {
        vxStart = system.getVxNote(startNote.note);
      }
      if (endNote.note !== null) {
        vxEnd = system.getVxNote(endNote.note);
      }
      // A slur end on a grace note is drawn from that grace note
      if (modifier.ctor === 'SmoSlur') {
        vxStart = this.graceVexNote(modifier.startSelector, startNote.note, vxStart);
        vxEnd = this.graceVexNote(modifier.endSelector, endNote.note, vxEnd);
      }

      // If the modifier goes to the next staff, draw what part of it we can on this staff.
      if (vxStart && !vxEnd) {
        nextNote = SmoSelection.nextNoteSelection(this.score!,
          modifier.startSelector.staff, modifier.startSelector.measure, modifier.startSelector.voice, modifier.startSelector.tick);
        if (nextNote === null) {
          console.warn('bad selector ' + JSON.stringify(modifier.startSelector, null, ' '));
        } else {
          if (nextNote.note !== null) {
            testNote = system.getVxNote(nextNote.note);
          }
          while (testNote) {
            vxEnd = testNote;
            endNote = nextNote;
            nextNote = SmoSelection.nextNoteSelection(this.score!,
              nextNote.selector.staff, nextNote.selector.measure, nextNote.selector.voice, nextNote.selector.tick);
            if (!nextNote) {
              break;
            }
            if (nextNote.note !== null) {
              testNote = system.getVxNote(nextNote.note);
            } else {
              testNote = null;
            }
          }
        }
      }
      if (vxEnd && !vxStart) {
        lastNote = SmoSelection.lastNoteSelection(this.score!,
          modifier.endSelector.staff, modifier.endSelector.measure, modifier.endSelector.voice, modifier.endSelector.tick);
        if (lastNote !== null && lastNote.note !== null) {
          testNote = system.getVxNote(lastNote.note);
          while (testNote !== null) {
            vxStart = testNote;
            startNote = lastNote;
            lastNote = SmoSelection.lastNoteSelection(this.score!,
              lastNote.selector.staff, lastNote.selector.measure, lastNote.selector.voice, lastNote.selector.tick);
            if (!lastNote) {
              break;
            }
            if (lastNote.note !== null) {
              testNote = system.getVxNote(lastNote.note);
            } else {
              testNote = null;
            }
          }
        }
      }
      if (!vxStart && !vxEnd || renderedId[modifier.attrs.id]) {
        return;
      }
      renderedId[modifier.attrs.id] = true;
      system.renderModifier(this.measureMapper!.scroller, modifier, vxStart, vxEnd, startNote, endNote);
      modifiersToBox.push(modifier);
    });
    // Silently remove modifiers from the score if the endpoints no longer exist
    removedModifiers.forEach((mod) => {
      staff.removeStaffModifier(mod);
    });
    return modifiersToBox;
  }

  drawPageLines() {
    let i = 0;
    const printing = $('body').hasClass('print-render');
    const layoutMgr = this.score!.layoutManager;
    if (printing || !layoutMgr) {
      return;
    }
    for (i = 1; i < layoutMgr.pageLayouts.length; ++i) {
      const context = this.vexContainers.getRendererForPage(i - 1);
      if (context) {
        $(context.svg).find('.pageLine').remove();
        const scaledPage = layoutMgr.getScaledPageLayout(i);
        const y = scaledPage.pageHeight * i - context.box.y;
        SvgHelpers.line(context.svg, 0, y, scaledPage.pageWidth, y,
          { strokeName: 'line', stroke: '#321', strokeWidth: '2', strokeDasharray: '4,1', fill: 'none', opacity: 1.0 }, 'pageLine');
  
      }
    }
  }
  /**
   * Draw the given lines (systems) again, now, with the geometry of the last layout, and measure
   * them.  All the lines are drawn before any is measured.
   * @param lineIndexes
   * @returns the lines that were drawn
   */
  replaceLines(lineIndexes: number[]): number[] {
    const drawn: MapParameters[] = [];
    lineIndexes.forEach((lineIx) => {
      const mm = this.drawLine(lineIx, false);
      if (mm) {
        drawn.push(mm);
        // If a pass in progress drew this line and has not measured it yet, this drawing replaces it.
        this.measuresToMap.delete(lineIx);
        this.lyricsToOffset.delete(lineIx);
        // A line with a replaced measure was drawn with the layout of the measure it replaced.
        // The next pass draws it again, after the formatter has seen the new measure.  The line
        // stays marked until then, however often it is drawn in between: only layout() clears
        // the mark.
        if (mm.replaced) {
          this.linesToRedraw.add(lineIx);
        }
      }
    });
    drawn.forEach((mm) => {
      this.measureRenderedElements(mm.vxSystem, mm.measuresToBox, mm.modifiersToBox, false);
      mm.vxSystem.updateLyricOffsets();
      this.recordDrawnLine(mm.vxSystem.lineIndex, mm.markings);
    });
    return drawn.map((mm) => mm.vxSystem.lineIndex);
  }
  /**
   * Draw, at once, the lines that an edit to the given measures changes: the lines the measures are
   * on, and the other lines the edit reaches (see linesForEdit).  The layout is not recomputed;
   * that is left to the next pass, which draws again any line whose layout turns out to be different.
   * @param changes the measures that were edited
   */
  replaceMeasureLines(changes: SmoSelection[]) {
    if (!this.score || !this.formatter || !this.measureMapper) {
      return;
    }
    changes.forEach((change) => {
      if (change.measure) {
        SmoBeamer.applyBeams(change.measure);
      }
    });
    // The pages are new and the last layout was made for the old ones.  The next pass draws every line.
    if (this.pagesReset) {
      return;
    }
    const lines = this.replaceLines(linesForEdit(this.score, changes, this.currentLayout, this.drawnLayout));
    // A marking whose notes are gone is dropped from the score while its line is drawn.  Draw the
    // other lines it was on.
    const more = linesWithChangedMarkings(this.score, this.drawnLayout).filter((lineIx) => lines.indexOf(lineIx) < 0);
    if (more.length > 0) {
      this.replaceLines(more);
    }
    if (SuiScoreRender.debugMask) {
      console.log(`replace: drew lines [${lines.concat(more).join(',')}]`);
    }
  }
  /**
   * Draw again the line that a changed measure is on.  Kept for callers that draw one selection at
   * a time; the line is drawn once for each `staffMap`.
   * @param staffMap the lines already drawn, by line index
   * @param change
   */
  replaceSelection(staffMap: Record<number | string, { system: VxSystem, staff: SmoSystemStaff }>, change: SmoSelection) {
    const svg = change?.measure?.svg;
    if (!svg || !this.score) {
      console.warn('replaceSelection called with invalid measure');
      return;
    }
    SmoBeamer.applyBeams(change.measure);
    // See replaceMeasureLines: nothing is drawn on new pages before the pass that draws every line.
    if (this.pagesReset) {
      return;
    }
    const lineIndex = lineOfMeasure(this.currentLayout, change.measure.measureNumber.measureIndex);
    if (lineIndex < 0 || staffMap[lineIndex]) {
      return;
    }
    const mm = this.drawLine(lineIndex, false);
    if (mm) {
      this.measuresToMap.delete(lineIndex);
      this.lyricsToOffset.delete(lineIndex);
      // only layout() clears the mark, see replaceLines
      if (mm.replaced) {
        this.linesToRedraw.add(lineIndex);
      }
      this.measureRenderedElements(mm.vxSystem, mm.measuresToBox, mm.modifiersToBox, false);
      this.recordDrawnLine(lineIndex, mm.markings);
      staffMap[lineIndex] = { system: mm.vxSystem, staff: change.staff };
    }
  }

  /**
   * Show or hide the piano to match the score preference.
   */
  syncPiano(printing: boolean) {
    if (!this.score || this.measureMapper === null || printing) {
      return;
    }
    const isShowing = SuiPiano.isShowing;
    if (this.score.preferences.showPiano && !isShowing) {
      SuiPiano.showPiano();
      this.measureMapper.scroller.updateViewport();
    } else if (isShowing && !this.score.preferences.showPiano) {
      SuiPiano.hidePiano();
      this.measureMapper.scroller.updateViewport();
    }
  }
  /**
   * Draw the given lines (systems), then measure them (see finishPass).
   *
   * A pass over every line shows the progress bar and gives the browser an animation frame after
   * each line, so a large score does not freeze it.  A pass over some of the lines first draws
   * without a pause for up to `unpacedDrawTime`.  If that is enough, the lines appear in one step
   * and no progress bar is shown; if not, the rest of the pass is paced like a pass over every line.
   * @param lines
   * @param stopWhenSlow when `unpacedDrawTime` is used up, stop instead of pacing.  The lines not
   *   drawn are left for the next pass.  At least one line is drawn.
   * @param firstLines how many lines, from the start of `lines`, are drawn even when `stopWhenSlow`
   *   would stop before them.  These are the lines of the edit the pass is drawing.
   */
  async renderAllMeasures(lines: number[], stopWhenSlow: boolean = false, firstLines: number = 0) {
    if (!this.score) {
      return;
    }
    const printing = $('body').hasClass('print-render');
    this.syncPiano(printing);
    this.backgroundRender = true;
    this.startRenderTime = new Date().valueOf();
    this.renderingPage = -1;
    this.vexContainers.updateContainerOffset(this.measureMapper!.scroller.scrollState);
    const unpacedTime = this.drawingAllLines ? 0 : this.unpacedDrawTime;
    let pacedAfter = -1;
    let ix = 0;
    for (ix = 0; ix < lines.length; ++ix) {
      if (pacedAfter < 0 && new Date().valueOf() - this.startRenderTime >= unpacedTime) {
        if (!stopWhenSlow) {
          pacedAfter = ix;
          this.navigation.showProgressModal('Rendering score...');
        } else if (ix >= Math.max(1, firstLines)) {
          break;
        }
      }
      if (pacedAfter >= 0) {
        this.navigation.setProgress(Math.round((100 * ix) / lines.length));
      }
      this._renderSystem(lines[ix], printing);
      if (pacedAfter >= 0) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }
    // Lines this pass did not get to stay on the screen as they were.  The next pass draws them.
    const drawnLines = lines.slice(0, ix);
    const left = lines.slice(ix);
    left.forEach((lineIx) => {
      this.linesToRedraw.add(lineIx);
      const drawn = this.drawnLayout.lines.get(lineIx);
      if (drawn && this.formatter && this.formatter.systems[lineIx]) {
        restoreMeasuredBoxes(drawn, lineMeasures(this.formatter.systems[lineIx]));
      }
    });
    // A marking whose notes are gone is dropped from the score while its line is drawn.  Draw the
    // other lines it was on.
    if (!this.drawingAllLines) {
      linesWithChangedMarkings(this.score, this.drawnLayout).forEach((lineIx) => {
        if (lines.indexOf(lineIx) < 0 && this.currentLayout.has(lineIx)) {
          this._renderSystem(lineIx, printing);
          drawnLines.push(lineIx);
        }
      });
    }
    await this.finishPass(drawnLines, pacedAfter, left.length);
  }
  /**
   * Whether the score can be laid out again right after an edit (see `editLayoutTime`): the last
   * layout was quick, no pass is drawing, and the lines on the screen are known.
   */
  canLayoutAfterEdit(): boolean {
    return this.editLayoutTime > 0 && this.unpacedDrawTime > 0 && this.incrementalRedraw &&
      this.score !== null && this.measureMapper !== null && !this.backgroundRender &&
      this.drawnLayout.lines.size > 0 && this.layoutTime <= this.editLayoutTime &&
      !$('body').hasClass('print-render');
  }
  // Number the measures at the first measure in each system.
  numberMeasures() {
    const printing: boolean = $('body').hasClass('print-render');
    $('.measure-number').remove();
    $('.measure-linebreak').remove();
    if (!this.formatter) {
      return;
    }
    this.formatter.lines.forEach((lineIx) => {
      this.numberLine(lineIx, printing);
    });
  }

  /**
   * Lay the score out again, then draw the lines (systems) that need it.
   *
   * The formatter always runs over the whole score.  Unless every line has to be drawn, the new
   * layout of each line is compared with the layout the line on the screen was drawn with, and only
   * the lines that differ are drawn.  For the pass that runs when editing pauses, that is usually
   * none: the edited lines were drawn right after the edit.
   * @param full draw every line.  True for a refresh, a new score, a viewport change and printing.
   * @param afterEdit the pass runs in the same step as an edit (see `editLayoutTime`), so it must
   *   stay short.  It draws for no longer than `unpacedDrawTime`, and leaves the lines it did not
   *   get to for the pass that runs when editing pauses.  A pass that has to draw every line,
   *   because the number of pages changed, is not cut short.
   * @param edits the measures that were edited, when the pass also draws the edit.  The lines the
   *   edit reaches (see linesForEdit) are drawn first, whatever their layout and however long it
   *   takes, so each of them is drawn once, with its new layout.
   * @returns 
   */
  async layout(full: boolean = false, afterEdit: boolean = false, edits: SmoSelection[] = []) {
    if (!this.score) {
      return;
    }
    const score = this.score;
    if (full) {
      // the record of boxes measured from the SVG is for the latest full drawing
      clearBoxFallbacks();
    }
    edits.forEach((change) => {
      if (change.measure) {
        SmoBeamer.applyBeams(change.measure);
      }
    });
    // The lines the edited measures are on now.  If the new layout moves a measure to another line,
    // the line it leaves is drawn too.
    const editLines: Set<number> = new Set();
    if (edits.length > 0) {
      linesForEdit(score, edits, this.currentLayout, this.drawnLayout).forEach((lineIx) => editLines.add(lineIx));
    }
    $('head title').text(this.score.scoreInfo.name);
    const formatter = new SuiLayoutFormatter(
      {
        score: score, 
        svg: this.vexContainers, 
        renderedPages: this.renderedPages, 
        debug: this.debug,
        printing: $('body').hasClass('print-render')
      });
    // The tabs used to find markings with the mouse are rebuilt by updateMap at the end of the pass.
    this.vexContainers.vfRenderers.forEach((page) => {
      page.clearModifiers();
    });
    const startPageCount = this.score.layoutManager!.pageLayouts.length;
    const startTime = new Date().valueOf();
    this.formatter = formatter;
    formatter.layout();
    this.layoutTime = new Date().valueOf() - startTime;
    // A different number of pages re-creates the page SVGs, so nothing is on the screen after it.
    if (this.formatter.trimPages(startPageCount)) {
      this.setViewport();
    }
    this.currentLayout = captureLayout(formatter.lines, formatter.systems);
    const allLines = formatter.lines.filter((lineIx) => this.currentLayout.has(lineIx));
    const printing = $('body').hasClass('print-render');
    const diff = changedLines(this.drawnLayout, this.currentLayout);
    // Lines that no longer exist: remove what they drew.
    diff.removed.forEach((lineIx) => {
      this.clearLineDrawing(lineIx);
      this.drawnLayout.lines.delete(lineIx);
    });
    let lines = allLines;
    let firstLines = 0;
    this.drawingAllLines = full || printing || !this.incrementalRedraw || this.pagesReset ||
      this.drawnLayout.lines.size === 0;
    this.pagesReset = false;
    if (!this.drawingAllLines) {
      const toDraw: Set<number> = new Set(diff.changed);
      this.linesToRedraw.forEach((lineIx) => toDraw.add(lineIx));
      linesWithChangedMarkings(score, this.drawnLayout).forEach((lineIx) => toDraw.add(lineIx));
      if (edits.length > 0) {
        linesForEdit(score, edits, this.currentLayout, this.drawnLayout).forEach((lineIx) => editLines.add(lineIx));
      }
      // The lines of the edit come first, so a pass that is cut short has drawn them.
      const first = allLines.filter((lineIx) => editLines.has(lineIx));
      firstLines = first.length;
      lines = first.concat(allLines.filter((lineIx) => toDraw.has(lineIx) && !editLines.has(lineIx)));
      first.forEach((lineIx) => toDraw.add(lineIx));
      // The formatter replaced the on-screen boxes of every measure with its estimate.  Put them
      // back for the lines that stay as they are.
      allLines.forEach((lineIx) => {
        const drawn = this.drawnLayout.lines.get(lineIx);
        if (drawn && !toDraw.has(lineIx)) {
          restoreMeasuredBoxes(drawn, lineMeasures(formatter.systems[lineIx]));
        }
      });
    }
    this.linesToRedraw.clear();
    if (SuiScoreRender.debugMask) {
      console.log(`layout: drawing ${lines.length} of ${allLines.length} lines` +
        (this.drawingAllLines ? ' (all)' : ` [${lines.join(',')}]`) + (afterEdit ? ', right after the edit' : '') +
        (firstLines > 0 ? ` (the edit: [${lines.slice(0, firstLines).join(',')}])` : ''));
    }
    this.measuresToMap = new Map();
    this.lyricsToOffset = new Map();
    if (lines.length < 1) {
      // Nothing moved.  The score is up to date once the markings can be found again.
      this.syncPiano(printing);
      if (this.measureMapper !== null) {
        this.vexContainers.updateContainerOffset(this.measureMapper.scroller.scrollState);
        this.measureMapper.updateMap();
      }
      // The wait before the next pass follows the cost of a pass, which was only the layout.
      if (this._autoAdjustRenderTime) {
        this.renderTime = new Date().valueOf() - startTime;
      }
      $('body').removeClass('refresh-1');
      return;
    }
    await this.renderAllMeasures(lines, afterEdit && !this.drawingAllLines, firstLines);
  } 
}
