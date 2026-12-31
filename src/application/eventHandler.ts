// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.

import { KeyEvent } from '../smo/data/common';
import { SuiExceptionHandler } from '../ui/exceptions';
import { Qwerty } from '../ui/qwerty';
import { SuiModifierDialogFactory } from '../ui/dialogs/factory';
import { SuiGraceNoteDialog, SuiGraceNoteMode } from '../ui/dialogs/gracenote';
import { SuiPiano } from '../render/sui/piano'
import { SuiHelp } from '../ui/help';
import { CompleteNotifier, ModalComponent } from '../ui/common';
import { SuiTracker } from '../render/sui/tracker';
import { defaultEditorKeys } from '../ui/keyBindings/default/editorKeys';
import { defaultTrackerKeys } from '../ui/keyBindings/default/trackerKeys';
import { SuiScoreViewOperations } from '../render/sui/scoreViewOperations';
import { BrowserEventSource, EventHandler } from '../ui/eventSource';
import { SuiKeyCommands } from './keyCommands';
import { KeyBinding, ModalEventHandler } from './common';
import { ModifierTab, SmoSelector } from '../smo/xform/selections';
import { SvgHelpers } from '../render/sui/svgHelpers';
import { SuiMenuManager } from '../ui/menus/manager';
import { SmoConfiguration } from './configuration';
import { NoteEntryCaret } from '../render/sui/NoteEntryCaret';
import {NoteEntryMediator} from "../render/sui/NoteEntryMediator";
import { SuiNavigation } from '../render/sui/configuration';
declare var $: any;

/**
 * Handle keyboard/mouse events, and pass them to the renderer and other UI elements.
 * @category SuiApplication
 */
export interface EventHandlerParams {
  view: SuiScoreViewOperations,
  eventSource: BrowserEventSource,
  tracker: SuiTracker,
  navigation: SuiNavigation,
  keyCommands: SuiKeyCommands,
  menus: SuiMenuManager,
  completeNotifier: CompleteNotifier,
  keyBindings: KeyBinding[],
  config: SmoConfiguration
}
/**
 * this is the default keyboard/mouse handler for smoosic in application mode.
 * It diverts key events to tracker or key commmands as appropriate, and mouse events to 
 * tracker.  Modal elements take this control away temporarily.
 * 
 * It also handles some global events such as window resize and scroll of the music region.
 * @category SuiApplication
*/
export class SuiEventHandler implements ModalEventHandler {
  static reentry: boolean = false;
  static keyboardUi: Qwerty;
  static showQwerty() {
    SuiEventHandler.keyboardUi = Qwerty;
    Qwerty.displayKb();
  }
  static instance: SuiEventHandler;
  static debugMask: number = 0;
  static altKeyPressed: boolean = false;
  static ctrlKeyPressed: boolean = false;
  static shiftKeyPressed: boolean = false;
  view: SuiScoreViewOperations;
  eventSource: BrowserEventSource;
  tracker: SuiTracker;
  keyBind: KeyBinding[];
  completeNotifier: CompleteNotifier;
  keyCommands: SuiKeyCommands;
  resizing: boolean = false;
  undoStatus: number = 0;
  trackScrolling: boolean = false;
  config: SmoConfiguration;
  keyHandlerObj: any = null;
  menus: SuiMenuManager;
  piano: SuiPiano | null = null;
  exhandler: SuiExceptionHandler;
  navigation: SuiNavigation
  noteEntryCaret: NoteEntryCaret;
  noteEntryMediator: NoteEntryMediator;
  // A drop on the note entry caret has changed the pitches, and the click the browser sends after
  // that mouse-up has not come yet.
  private clickEndsDrop: boolean = false;

  constructor(params: EventHandlerParams) {
    SuiEventHandler.instance = this;
    this.navigation = params.navigation;
    this.view = params.view;
    this.config = params.config;
    this.menus = params.menus;
    this.completeNotifier = params.completeNotifier;
    this.eventSource = params.eventSource;
    this.tracker = params.tracker; // needed for key event handling
    this.keyBind = params.keyBindings;
    this.keyCommands = params.keyCommands;
    this.keyCommands.view = this.view;
    this.resizing = false;
    this.undoStatus = 0;
    this.trackScrolling = false;
    this.keyHandlerObj = null;
    // create global exception instance
    this.exhandler = new SuiExceptionHandler(this);
    this.bindEvents();
    this.bindResize();
    this.createPiano();

    // Initialize note entry caret
    this.noteEntryCaret = new NoteEntryCaret(this.view, this.tracker);
    this.noteEntryMediator = new NoteEntryMediator(this.tracker, this.noteEntryCaret, this.view);
  }

  private handleScrollEventDefer() {
    if (this.trackScrolling) {
      return;
    }
    const scrollRegion: HTMLElement | null = this.navigation.scrollContainer;
    setTimeout(() => {
      this.trackScrolling = false;
      if (scrollRegion) {
        const scrollLeft = scrollRegion.scrollLeft;
        const scrollTop = scrollRegion.scrollTop;
        this.view.handleScrollEvent(scrollLeft, scrollTop);
      }
    }, 500);
  }
  handleScrollEvent() {
    this.handleScrollEventDefer();
  }

  createPiano() {
    this.piano = new SuiPiano(this.view);
  }
  resizeEvent() {
    var self = this;
    if (this.resizing) {
      return;
    }
    if (!this.piano) {
      return;
    }
    if ($('body').hasClass('printing')) {
      return;
    }
    this.resizing = true;
    setTimeout(function () {
      if (SuiEventHandler.debugMask) {
        console.log('resizing');
      }
      self.resizing = false;
      self.piano!.handleResize();
      self.view.refreshViewport();
    }, 1);
  }

  createModifierDialog(modifierSelection: ModifierTab) {
    var parameters = {
      modifier: modifierSelection.modifier,
      view: this.view, eventSource: this.eventSource,
      completeNotifier: this.completeNotifier, keyCommands: this.keyCommands, 
      ctor: '', // filled in by the factory
      tracker: this.tracker,
      startPromise: null,
      id: 'modifier-dialog',
      config: this.config
    }
    return SuiModifierDialogFactory.createModifierDialog(modifierSelection.modifier, parameters);
  }

  /**
   * Grace note mode is on while grace notes are selected: the keys act on them.  The grace note
   * dialog opens when a pitch of a grace note becomes selected (by a click on its head, or the keys
   * that choose a pitch of a chord), not when a grace note does.  Once open, it updates or closes
   * itself for the new selection.
   */
  async syncGraceNoteMode() {
    if (this.view.tracker.getGracePitchIndex() >= 0 && !SuiGraceNoteMode.isOpen()) {
      SuiGraceNoteDialog({
        view: this.view, eventSource: this.eventSource,
        completeNotifier: this.completeNotifier,
        tracker: this.tracker,
        ctor: 'SuiGraceNoteDialog',
        startPromise: null,
        id: 'grace-note-dialog',
        modifier: null,
        config: this.config
      });
    }
    await SuiGraceNoteMode.sync();
  }

  // If the user has selected a modifier via the mouse/touch, bring up mod dialog
  // for that modifier
  trackerModifierSelect(ev: KeyEvent) {
    var modSelection = this.view.tracker.getSelectedModifier();
    if (modSelection) {
      var dialog = this.createModifierDialog(modSelection);
      if (dialog) {
        // this.view.tracker.selectSuggestion(ev);
        return;
        // this.unbindKeyboardForModal(dialog);
      } else {
        this.view.tracker.advanceModifierSelection(ev);
      }
    } else {
      this.view.tracker.selectSuggestion(ev);
    }
    return;
  }

  // ### bindResize
  // This handles both resizing of the music area (scrolling) and resizing of the window.
  // The latter results in a redraw, the former just resets the client/logical map of elements
  // in the tracker.
  bindResize() {
    const self = this;
    const el: HTMLElement = $(this.navigation.scrollContainer)[0];
    // unit test programs don't have resize html
    if (!el) {
      return;
    }
    window.addEventListener('resize', function () {
      self.resizeEvent();
    });

    let scrollCallback = () => {
      self.handleScrollEvent();
    };
    el.onscroll = scrollCallback;
  }

  // ### renderElement
  // return render element that is the DOM parent of the svg
  get renderElement() {
    return this.view.renderer.renderElement;
  }

  // ## editorKeyBindingDefaults
  // ## Description:
  // execute a simple command on the editor, based on a keystroke.
  static get editorKeyBindingDefaults() {
    return defaultEditorKeys.keys;
  }

  // ## trackerKeyBindingDefaults
  // ### Description:
  // Key bindings for the tracker.  The tracker is the 'cursor' in the music
  // that lets you select and edit notes.
  static get trackerKeyBindingDefaults() {
    return defaultTrackerKeys.keys;
  }
  helpControls() {
    var self = this;
    var rebind = function () {
      self.bindEvents();
    }
  }
  menuHelp() {
    this.view.navigation.showHelpModal();
  }
  keyUp(evdata: any) {
    if (!evdata.ctrlKey && SuiEventHandler.ctrlKeyPressed) {
      $('body').removeClass('ctrl-key');
      SuiEventHandler.ctrlKeyPressed = false;
    }
    if (!evdata.shiftKey && SuiEventHandler.shiftKeyPressed) {
      $('body').removeClass('shift-key');
      SuiEventHandler.shiftKeyPressed = false;
    }
    if (!evdata.altKey && SuiEventHandler.altKeyPressed) {
      $('body').removeClass('alt-key');
      SuiEventHandler.altKeyPressed = false;
    }
  }

  handleMetaKeyDown(evdata: any) {
    if (evdata.ctrlKey && !SuiEventHandler.ctrlKeyPressed) {
      $('body').addClass('ctrl-key');
      SuiEventHandler.ctrlKeyPressed = true;
    }
    if (evdata.shiftKey && !SuiEventHandler.shiftKeyPressed) {
      $('body').addClass('shift-key');
      SuiEventHandler.shiftKeyPressed = true;
    }
    if (evdata.altKey && !SuiEventHandler.altKeyPressed) {
      $('body').addClass('alt-key');
      SuiEventHandler.altKeyPressed = true;
    }
  }

  async evKey(evdata: any) {
    if ($('body').hasClass('translation-mode')) {
      return;
    }
    this.handleMetaKeyDown(evdata);
    if (SuiEventHandler.debugMask) {
      console.log("KeyboardEvent: key='" + evdata.key + "' | code='" +
      evdata.code + "'"
      + " shift='" + evdata.shiftKey + "' control='" + evdata.ctrlKey + "'" + " alt='" + evdata.altKey + "'");
    }
    evdata.preventDefault();

    if (SuiEventHandler.keyboardUi) {
      Qwerty.handleKeyEvent(evdata);
    }
    const dataCopy = SuiTracker.serializeEvent(evdata);
    await this.view.renderer.updatePromise();
    if (dataCopy.key == '?') {
      this.view.navigation.showHelpModal();
    }
    if (dataCopy.key == 'Enter') {
      this.trackerModifierSelect(dataCopy);
    }
    // Escape closes the grace note dialog and leaves the grace note selected.  With no dialog it
    // ends grace note mode: the note is selected.
    if (dataCopy.key === 'Escape' && SuiGraceNoteMode.isOpen()) {
      await SuiGraceNoteMode.close();
      return;
    }
    if (dataCopy.key === 'Escape' && this.view.tracker.isGraceNoteSelected()) {
      await this.view.endGraceNoteMode();
      return;
    }

    var binding: KeyBinding | undefined = this.keyBind.find((ev: KeyBinding) =>
      ev.event === 'keydown' && ev.key === dataCopy.key &&
      ev.ctrlKey === dataCopy.ctrlKey &&
      ev.altKey === dataCopy.altKey && dataCopy.shiftKey === ev.shiftKey);

    if (binding) {
      try {
        // wait for the change, so grace note mode sees the result
        if (binding.module === 'tracker') {
          await (this.tracker as any)[binding.action](dataCopy);
        } else {
          await (this.keyCommands as any)[binding.action](dataCopy);
        }
      } catch (e) {
        if (typeof (e) === 'string') {
          console.error(e);
        }
        this.exhandler.exceptionHandler(e);
      }
    }
    await this.syncGraceNoteMode();
  }

  mouseMove(ev: any) {
    if (this.noteEntryCaret && this.noteEntryCaret.containsPoint(ev)) {
      this.noteEntryCaret.handleMouseMove(ev);
      return;
    } else {
      if (this.noteEntryCaret) {
        this.noteEntryCaret.resetInteraction();
      }
    }

    this.view.tracker.intersectingArtifact(SvgHelpers.smoBox({
      x: ev.clientX,
      y: ev.clientY
    }));
  }

  /**
   * The grace note of a selected note that a click landed on, if any.  The note entry caret covers the
   * selected note and its grace notes, so these clicks are found before the caret gets them.  A click
   * on the grace note the caret is on goes on to the caret (see {@link isSelectedGraceNote}).
   */
  clickedGraceNote(ev: any): { selector: SmoSelector, index: number } | null {
    const ids: Record<string, { selector: SmoSelector, index: number }> = {};
    this.view.tracker.selections.forEach((sel) => {
      sel.note?.graceNotes.forEach((gg, index) => {
        ids['vf-' + gg.attrs.id] = { selector: sel.selector, index };
      });
    });
    // A grace note of a selected note whose box holds the point.  The boxes come from VexFlow's
    // geometry; music drawn as font text isn't always the event's target (specs/053-vexflow-5).
    if (typeof (ev?.clientX) === 'number') {
      const scroll = this.view.tracker.scroller.scrollState;
      const point = this.view.renderer.pageMap.clientToSvg(
        SvgHelpers.boxPoints(ev.clientX + scroll.x, ev.clientY + scroll.y, 1, 1));
      for (const sel of this.view.tracker.selections) {
        const graceNotes = sel.note?.graceNotes ?? [];
        for (let index = 0; index < graceNotes.length; ++index) {
          const box = graceNotes[index].logicalBox;
          if (box && SvgHelpers.doesBox1ContainBox2(box, point)) {
            return { selector: sel.selector, index };
          }
        }
      }
    }
    let el: Element | null = ev?.target ?? null;
    while (el && el.tagName.toLowerCase() !== 'svg') {
      if (el.id && ids[el.id]) {
        return ids[el.id];
      }
      el = el.parentElement;
    }
    return null;
  }

  /**
   * The clicked grace note is the one grace note that is selected, and its note is the one note
   * that is selected.  The note entry caret is on it, so the click is the caret's, as a click on
   * the selected note is: it selects a pitch, or adds one.  With several notes selected the caret
   * is not on the grace note, and a click on it selects it as any other click on a grace note does.
   */
  isSelectedGraceNote(grace: { selector: SmoSelector, index: number }): boolean {
    const current = this.view.tracker.getSelectedGraceIndices();
    return this.view.tracker.selections.length === 1 &&
      current !== null && current.indices.length === 1 && current.indices[0] === grace.index &&
      SmoSelector.sameNote(current.selection.selector, grace.selector);
  }

  async mouseClick(ev: any) {
    // The click after a drop ends the drag; it is not a click on what is under the pointer.  By the
    // time it is looked at the caret may have moved on (auto advance), and the click would select
    // the dropped note again.  The svg takes no pointer events with VexFlow 5, so the press is on
    // the page's own element, which no redraw removes, and this click always comes.
    if (this.clickEndsDrop) {
      this.clickEndsDrop = false;
      return;
    }
    const dataCopy = SuiTracker.serializeEvent(ev);
    await this.view.renderer.updatePromise();
    const grace = this.clickedGraceNote(ev);
    if (grace && !this.isSelectedGraceNote(grace)) {
      this.view.tracker.selectGraceNotes(grace.selector, [grace.index]);
      await this.syncGraceNoteMode();
      return;
    }
    const caret = this.noteEntryCaret;
    if (caret && caret.containsPoint(ev)) {
      const gracePitch = this.view.tracker.getGracePitchIndex();
      caret.handleMouseClick(ev);
      if (gracePitch >= 0 && this.view.tracker.getGracePitchIndex() < 0) {
        // the click deselected the pitch of the grace note: the dialog that it opened goes
        await SuiGraceNoteMode.close();
      } else {
        // a pitch of a grace note selected by the click opens the grace note dialog
        await this.syncGraceNoteMode();
      }
      return;
    } else if (grace) {
      // on the selected grace note but beside the caret (its flag): nothing to do
      return;
    } else {
      this.view.tracker.selectSuggestion(dataCopy);
      var modifier = this.view.tracker.getSelectedModifier();
      if (modifier && modifier.modifier.attrs.type !== 'SmoGraceNote') {
        this.createModifierDialog(modifier);
      }
      // clicking a grace note starts grace note mode; clicking anything else ends it
      await this.syncGraceNoteMode();
    }
  }

  mouseUp(ev: any) {
    if (this.noteEntryCaret && this.noteEntryCaret.containsPoint(ev)) {
      this.clickEndsDrop = this.noteEntryCaret.handleMouseUp(ev);
    }
  }

  async mouseDown(ev: any) {
    // a new press: if the click of an earlier drop never came, it is not coming now
    this.clickEndsDrop = false;
    if (this.noteEntryCaret && this.noteEntryCaret.containsPoint(ev)) {
      this.noteEntryCaret.handleMouseDown(ev);
    }
  }

  bindEvents() {
    const self = this;
    const tracker = this.view.tracker;
    $('body').off('forceScrollEvent').on('forceScrollEvent', function () {
      self.handleScrollEvent();
    });
    $('body').off('forceResizeEvent').on('forceResizeEvent', function () {
      self.resizeEvent();
    });
    this.helpControls();
  }
}
