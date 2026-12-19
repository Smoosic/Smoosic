// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
/**
 * Classes to support the state machine associated with background music rendering.
 * @module renderState
 */
import { SmoMeasure } from '../../smo/data/measure';
import { UndoBuffer, UndoEntry } from '../../smo/xform/undo';
import { SmoRenderConfiguration } from './configuration';
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';
import { SmoScore } from '../../smo/data/score';
import { SmoTextGroup } from '../../smo/data/scoreText';
import { displayMode } from '../../smo/data/scoreModifiers';
import { SuiMapper, SuiRendererBase } from './mapper';
import { SuiScoreRender, ScoreRenderParams } from './scoreRender';
import { SuiExceptionHandler } from '../../ui/exceptions';
import { VexFlow, loadMusicFont, loadTextFonts } from '../../common/vex';
import { layoutDebug } from './layoutDebug';
import { SuiNavigation } from './configuration';
declare var $: any;

export var scoreChangeEvent = 'smoScoreChangeEvent';
/**
 * Manage the state of the score rendering.  The score can be rendered either completely,
 * or partially for editing.  This class works with the RenderDemon to decide when to
 * render the score after it has been modified, and keeps track of what the current
 * render state is (dirty, etc.)
 * @category SuiRender
 * */
export class SuiRenderState implements SuiRendererBase {
  static debugMask: number = 0;
  dirty: boolean;
  replaceQ: SmoSelection[];
  stateRepCount: 0;
  viewportChanged: boolean;
  _resetViewport: boolean;
  measureMapper: SuiMapper | null;
  passState: number = SuiRenderState.passStates.initial;
  _score: SmoScore | null = null;
  _backupZoomScale: number = 0;
  backupDisplayMode: displayMode = 'vertical';
  renderer: SuiScoreRender;
  idleRedrawTime: number;
  idleLayoutTimer: number = 0; // how long the score has been idle
  demonPollTime: number;
  handlingRedraw: boolean = false;
  // signal to render demon that we have suspended background
  // rendering because we are recording or playing actions.
  suspendRendering: boolean = false;
  undoBuffer: UndoBuffer;
  navigation: SuiNavigation;
  undoStatus: number = 0;
  debug: layoutDebug;
  // The next pass draws every line.  Set when something asks for the whole score (a new score,
  // setRefresh, rerenderAll).  The pass that follows an edit leaves it false, and draws only the
  // lines whose layout changed.
  _fullRedraw: boolean = true;

  constructor(config: ScoreRenderParams) {
    this.dirty = true;
    this.replaceQ = [];
    this.stateRepCount = 0;
    this.navigation = config.config.navigation;

    this.setPassState(SuiRenderState.passStates.initial, 'ctor');
    this.viewportChanged = false;
    this._resetViewport = false;
    this.measureMapper = null;
    this.debug = config.debug;
    this.renderer = new SuiScoreRender(config);
    this.idleRedrawTime = config.config.idleRedrawTime;
    this.demonPollTime = config.config.demonPollTime;
    this.undoBuffer = config.undoBuffer;
  }
  get elementId() {
    return this.renderer.elementId;
  }
  get pageMap() {
    return this.renderer.vexContainers;
  }
  // ### setMeasureMapper
  // DI/notifier pattern.  The measure mapper/tracker is updated when the score is rendered
  // so the UI stays in sync with the location of elements in the score.
  setMeasureMapper(mapper: SuiMapper) {
    this.measureMapper = mapper;
    this.renderer.measureMapper = mapper;
  }
  set stepMode(value: boolean) {
    this.suspendRendering = value;
    this.renderer.autoAdjustRenderTime = !value;
    if (this.measureMapper) {
      this.measureMapper.deferHighlightMode = !value;
    }
  }

  static get passStates(): Record<string, number> {
    return { initial: 0, clean: 2, replace: 3 };
  }
  get renderElement(): Element {
    return this.elementId;
  }
  /**
   * Start loading the score's music font, and the text fonts its chord symbols, lyrics and text use.
   * Drawing waits for them (render), so nothing is drawn or measured in a font that isn't there yet
   * (specs/053-vexflow-5, research D2).
   */
  notifyFontChange() {
    const score = this.score!;
    const textFamilies = score.fonts.filter((ff) => ff.purpose !== SmoScore.fontPurposes.ENGRAVING).map((ff) => ff.family);
    this.fontReady = Promise.all([
      loadMusicFont(score.engravingFont, (name) => this.fontFallbackHandler(name)),
      loadTextFonts(textFamilies)
    ]).then(([music]) => music);
  }
  /** Resolves when the fonts the score is drawn in have loaded, with the music font's name */
  fontReady: Promise<string> = Promise.resolve('Bravura');
  /**
   * Called once for a music font that can't be loaded and is drawn in Bravura instead.  The
   * application can replace it to tell the user.
   */
  fontFallbackHandler: (name: string) => void = (name: string) => {
    console.warn(`The music font ${name} could not be loaded, so the music is drawn in Bravura.`);
  }
  addToReplaceQueue(selection: SmoSelection | SmoSelection[]) {
    let selections: SmoSelection[] = [];
    if (!Array.isArray(selection)) {
      selections = [selection];
    } else {
      selections = selection;
    }
    if (this.passState === SuiRenderState.passStates.clean ||
      this.passState === SuiRenderState.passStates.replace) {        
        selections.forEach((selection) => {
          const existing = this.replaceQ.find((sel) => 
            sel.selector.staff === selection.selector.staff && sel.selector.measure === selection.selector.measure);
          if (existing) {
            existing._measure = selection._measure;
          } else {
            this.replaceQ.push(selection);
          }
        })
      this.setDirty();
    }
  }
  addColumnToReplaceQueue(mm: number) {
    if (!this.score) {
      return;
    }
    for (let i = 0; i < this.score.staves.length; ++i) {
      const selection = SmoSelection.measureSelection(this.score, i, mm);
      if (selection) {
        this.addToReplaceQueue(selection);
      }
    }
  }
  setDirty() {
    if (!this.dirty) {
      this.dirty = true;
      if (this.passState === SuiRenderState.passStates.clean) {
        this.setPassState(SuiRenderState.passStates.replace, 'setDirty');
      }
    }
  }
  setRefresh() {
    this.dirty = true;
    this._fullRedraw = true;
    this.setPassState(SuiRenderState.passStates.initial, 'setRefresh');
  }
  rerenderAll() {
    this.dirty = true;
    this._fullRedraw = true;
    this.setPassState(SuiRenderState.passStates.initial, 'rerenderAll');
    this._resetViewport = true;
  }
  clearLine(measure: SmoMeasure) {
    const page = measure.svg.pageIndex;
    this.renderer.clearRenderedPage(page);
  }
  get renderStateClean() {
    return this.passState === SuiRenderState.passStates.clean && this.renderer.backgroundRender === false;
  }
  get renderStateRendered() {
    return (this.passState === SuiRenderState.passStates.clean && this.renderer.backgroundRender === false) ||
      (this.passState === SuiRenderState.passStates.replace && this.replaceQ.length === 0 && this.renderer.backgroundRender === false);
  }
  /**
   * Draw again, at once, the lines (systems) that the changed measures are on, with the geometry of
   * the last layout.  The layout of the score is recomputed later, when editing pauses, and only
   * the lines it changes are drawn again then.
   * @returns 
   */
  replaceMeasures() {
    const promise = new Promise<void>((resolve, reject) => {
      try {
      if (this.score === null || this.measureMapper === null || this.replaceQ.length === 0) {
        resolve();
        return;
      }
      // When every line is about to be drawn (measures or staves were added or removed, a new
      // score...), the layout these measures would be drawn with no longer matches the score.
      if (this._fullRedraw && this.passState === SuiRenderState.passStates.initial) {
        this.replaceQ = [];
        resolve();
        return;
      }
      // When laying the score out is quick, do it now instead of when editing pauses: the edited
      // lines and the lines the edit moved are then drawn once, in this step, with their new layout.
      // The pass that runs after the pause is left as it is; it draws whatever this one did not get
      // to, which is usually nothing.  Otherwise draw the edited lines with the layout they have.
      if (this.renderer.canLayoutAfterEdit()) {
        this.renderer.layout(false, true, this.replaceQ).catch((ex) => {
          console.error(ex);
          SuiExceptionHandler.instance.exceptionHandler(ex);
        });
        this.renderer.drawPageLines();
      } else {
        this.renderer.replaceMeasureLines(this.replaceQ);
      }
      this.replaceQ = [];
      resolve();
    } catch (ex) {
      console.error(ex);
      SuiExceptionHandler.instance.exceptionHandler(ex);
      this.handlingRedraw = false;
      reject(ex);
    }
    });
    return promise;
  }
  async preserveScroll() {
    const scrollState = this.measureMapper!.scroller.scrollState;
    await this.renderPromise();
    this.measureMapper!.scroller.restoreScrollState(scrollState);
  }

  /**
   * Wait until `condition` is true, polling at the demon poll interval.  The redraw demon
   * (see pollRedrawTask) advances the render state on its own timer, so there is nothing to
   * await directly.  Rendering is un-suspended during the wait and restored afterwards.
   * The condition is first tested after one interval, not immediately.
   * @param condition the render state to wait for
   */
  async _renderStatePromise(condition: () => boolean): Promise<void> {
    const oldSuspend = this.suspendRendering;
    this.suspendRendering = false;
    do {
      await this.delay2();
    } while (!condition());
    this.suspendRendering = oldSuspend;
  }
  // ### renderPromise
  // return a promise that resolves when the score is in a fully rendered state.
  renderPromise(): Promise<void> {
    return this._renderStatePromise(() => this.renderStateClean);
  }

  // ### renderPromise
  // return a promise that resolves when the score is in a fully rendered state.
  async updatePromise() {
    await this.replaceMeasures();
    return this._renderStatePromise(() => this.renderStateRendered);
  }
  async handleRedrawTimer() {
    if (this.handlingRedraw) {
      return;
    }
    if (this.suspendRendering) {
      return;
    }
    this.handlingRedraw = true;
    try {
      const redrawTime = Math.max(this.renderer.renderTime, this.idleRedrawTime);
      // If there has been a change, redraw the score
      if (this.passState === SuiRenderState.passStates.initial) {
        this.dirty = true;
        this.undoStatus = this.undoBuffer.opCount;
        this.idleLayoutTimer = Date.now();

        // indicate the display is 'dirty' and we will be refreshing it.
        $('body').addClass('refresh-1');
          // Sort of a hack.  If the viewport changed, the scroll state is already reset
          // so we can't preserver the scroll state.
          if (!this.renderer.viewportChanged) {
            this.preserveScroll();
          }
          await this.render();
      } else if (this.passState === SuiRenderState.passStates.replace && this.undoStatus === this.undoBuffer.opCount) {
        // Consider navigation as activity when deciding to refresh
        this.idleLayoutTimer = Math.max(this.idleLayoutTimer, this.measureMapper!.getIdleTime());
        $('body').addClass('refresh-1');
        // Do we need to refresh the score?
        if (this.renderer.backgroundRender === false && Date.now() - this.idleLayoutTimer > redrawTime) {
          this.passState = SuiRenderState.passStates.initial;
          if (!this.renderer.viewportChanged) {
            this.preserveScroll();
          }
          await this.render();
        }
      } else {
        this.idleLayoutTimer = Date.now();
        this.undoStatus = this.undoBuffer.opCount;
        if (this.replaceQ.length > 0) {
          await this.render();
        }
      }
      if (this.debug.testThrow) {
        this.debug.testThrow = false;
        throw ('Test throw full render')
      }
      this.handlingRedraw = false;
    } catch (ex) {
      console.error(ex);
      SuiExceptionHandler.instance.exceptionHandler(ex);
      this.handlingRedraw = false;
    }
  }
  delay2 = async () => {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        resolve();
      }, this.demonPollTime);
    });
  }
  async pollRedrawTask() {
    while (true) {
      await this.handleRedrawTimer();
      await this.delay2();
    }
  }
  pollRedraw() {
    setTimeout(async () => {
      await this.pollRedrawTask();
    }, 1);
  }

  startDemon() {
    this.pollRedraw();
  }
  renderTextGroup(gg: SmoTextGroup) {
    this.renderer.renderTextGroup(gg);
  }
  /**
   * Set the SVG viewport
   * @param reset whether to re-render the entire SVG DOM
   * @returns 
   */
  setViewport() {
    if (!this.score || !this.renderer) {
      return;
    }
    
    this.renderer.setViewport();
    const displayMode = this.score.layoutManager!.getGlobalLayout().displayMode;
    this.navigation.displayMode = displayMode;
    this.score!.staves.forEach((staff) => {
      staff.measures.forEach((measure) => {
        if (measure.svg.logicalBox) {
          measure.svg.history = ['reset'];
        }
      });
    });
  }
  async renderForPrintPromise(): Promise<any> {
    $('body').addClass('print-render');
    const self = this;
    if (!this.score) {
      return;
    }
    const layoutMgr = this.score!.layoutManager!;
    const layout = layoutMgr.getGlobalLayout();
    const originalDisplayMode = layout.displayMode;
    const originalZoomScale = layout.zoomScale;
    this._backupZoomScale = layout.zoomScale;
    this.backupDisplayMode = layout.displayMode;
    layout.zoomScale = 1.0;
    layout.displayMode = 'vertical';
    layoutMgr.updateGlobalLayout(layout);
    this.setViewport();
    this.setRefresh();

    const promise = new Promise<void>((resolve) => {
      const poll = () => {
        setTimeout(() => {
          if (!self.dirty && !self.renderer.backgroundRender) {
            // tracker.highlightSelection();
            $('body').removeClass('print-render');
            $('.vf-selection').remove();
            $('body').addClass('printing');
            $(this.navigation.scrollContainer).css('height', '');
            layout.displayMode = originalDisplayMode;
            layout.zoomScale = originalZoomScale;
            layoutMgr.updateGlobalLayout(layout);
            resolve();
          } else {
            poll();
          }
        }, 500);
      };
      poll();
    });
    return promise;
  }

  restoreLayoutAfterPrint() {
    const layout = this.score!.layoutManager!.getGlobalLayout();
    layout.zoomScale = this._backupZoomScale;
    layout.displayMode = this.backupDisplayMode;
    this.score!.layoutManager!.updateGlobalLayout(layout);
    this.setViewport();
    this.setRefresh();
  }

  setPassState(st: number, location: string) {
    const oldState = this.passState;
    let msg = '';
    if (oldState !== st) {
      this.stateRepCount = 0;
    } else {
      this.stateRepCount += 1;
    }

    msg = location + ': passState ' + this.passState + '=>' + st;
    if (this.stateRepCount > 0) {
      msg += ' (' + this.stateRepCount + ')';
    }
    if (SuiRenderState.debugMask) {
      console.log(msg);
    }
    this.passState = st;
  }

  get score(): SmoScore | null {
    return this._score;
  }

  // used for debugging and drawing dots.
  dbgDrawDot(x: number, y: number, radius: number, startAngle: number, endAngle: number, counterclockwise: boolean) {
    const context = this.renderer.getRenderer({ x, y });
    if (context) {
      context.getContext().beginPath();
      context.getContext().arc(x, y, radius, startAngle, endAngle, counterclockwise);
      context.getContext().closePath();
      context.getContext().fill();  
    }
  }
  set score(score: SmoScore | null) {
    if (score === null) {
      return;
    }
    /* if (this._score) {
      shouldReset = true;
    } */
    this.setPassState(SuiRenderState.passStates.initial, 'load score');
    const font = score.engravingFont;
    this.dirty = true;
    this._fullRedraw = true;
    this._score = score;
    this.renderer.score = score;
    this.notifyFontChange();
    // if (shouldReset) {
    this.setViewport();
    if (this.measureMapper) {
      this.measureMapper.loadScore();
    }
  }

  unrenderColumn(measure: SmoMeasure) {
    this.score!.staves.forEach((staff) => {
      this.renderer.unrenderMeasure(staff.measures[measure.measureNumber.measureIndex]);
    });
  }

  // ### forceRender
  // For unit test applictions that want to render right-away
  forceRender() {
    this.setRefresh();
    this.render();
  }
  unrenderMeasure(measure: SmoMeasure) {
    this.renderer.unrenderMeasure(measure);
  }
  async rerenderTextGroups() {
    await this.renderer.rerenderTextGroups();
  }
  async unrenderTextGroups() {
    this.renderer.unrenderTextGroups();
  }
  async render(): Promise<any> {
    await this.fontReady;
    if (this._resetViewport) {
      this.setViewport();
      this._resetViewport = false;
    }
    if (SuiRenderState.passStates.replace === this.passState) {
      await this.replaceMeasures();
    } else if (SuiRenderState.passStates.initial === this.passState) {
      if (this.renderer.backgroundRender) {
        return;
      }        
      // Every line when the whole score was asked for, otherwise the lines whose layout changed.
      // The request is taken before the wait: one that arrives during the pass is for the next pass.
      const fullRedraw = this._fullRedraw;
      this._fullRedraw = false;
      // Start the pass and mark the score clean, then wait for the lines to be drawn.  The state is
      // clean while they are drawn, so an edit made meanwhile is queued and drawn, and a refresh
      // asked for meanwhile runs when this pass ends.  Nothing changes the state after the wait:
      // by then it may no longer be clean.
      const pass = this.renderer.layout(fullRedraw);
      this.renderer.drawPageLines();
      this.setPassState(SuiRenderState.passStates.clean, 'rs: complete render');
      this.dirty = false;
      await pass;
      return;
    }
    this.dirty = false;
  }
}