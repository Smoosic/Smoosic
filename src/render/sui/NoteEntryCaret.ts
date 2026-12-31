import {Pitch, SvgBox, Ticks, Transposable} from "../../smo/data/common";
import {SuiTracker} from "./tracker";
import {SmoSelection, SmoSelector} from "../../smo/xform/selections";
import {SvgPage} from "./svgPageMap";
import {SvgHelpers} from "./svgHelpers";
import {SmoMeasure} from "../../smo/data/measure";
import {SmoNote} from "../../smo/data/note";
import {SmoMusic} from "../../smo/data/music";
import {SuiScoreViewOperations} from "./scoreViewOperations";
import {SmoGraceNote} from "../../smo/data/noteModifiers";
import {Note, GraceNote, StaveNote} from "../../common/vex";
import {CaretDelegate} from "./NoteEntryMediator";
import {staffLineFromY, yFromStaffLine, trackingLimits} from "./staffLineGeometry";

declare var $: any;

type PitchHighlightType = 'selection' | 'drag-init';

export class NoteEntryCaret {

	static readonly STAFF_LINE_HEIGHT = 10;
	static readonly STAFF_LINE_COUNT = 5;
	static readonly STAFF_HEIGHT = NoteEntryCaret.STAFF_LINE_HEIGHT * NoteEntryCaret.STAFF_LINE_COUNT;

	static readonly LEDGER_POSITIONS_ABOVE = 6;
	static readonly LEDGER_POSITIONS_BELOW = 6;

	static readonly CARET_HEIGHT = NoteEntryCaret.STAFF_HEIGHT +
		(NoteEntryCaret.LEDGER_POSITIONS_ABOVE * NoteEntryCaret.STAFF_LINE_HEIGHT) +
		(NoteEntryCaret.LEDGER_POSITIONS_BELOW * NoteEntryCaret.STAFF_LINE_HEIGHT);

	// Highlight colors
	static readonly PITCH_SELECTION_COLOR = '#933';
	static readonly PITCH_DRAG_ORIGINAL_COLOR = '#aaaaaa7f'; // Light grey for the pitch being dragged

	static readonly VOICE_1_NOTEHEAD_COLOR = '#000000';
	static readonly VOICE_2_NOTEHEAD_COLOR = '#115511';
	static readonly VOICE_3_NOTEHEAD_COLOR = '#555511';
	static readonly VOICE_4_NOTEHEAD_COLOR = '#883344';

	static readonly VOICE_1_PREVIEW_NOTEHEAD_COLOR = '#808080';
	static readonly VOICE_2_PREVIEW_NOTEHEAD_COLOR = '#88aa88';
	static readonly VOICE_3_PREVIEW_NOTEHEAD_COLOR = '#aaaa88';
	static readonly VOICE_4_PREVIEW_NOTEHEAD_COLOR = '#c499a2';

	static readonly VOICE_1_CURSOR_RECTANGLE_COLOR = '#99aadd';
	static readonly VOICE_2_CURSOR_RECTANGLE_COLOR = '#99dd99';
	static readonly VOICE_3_CURSOR_RECTANGLE_COLOR = '#dddd99';
	static readonly VOICE_4_CURSOR_RECTANGLE_COLOR = '#dd99aa';

	//TODO: check if this is needed
	static readonly DEFAULT_NOTE_DURATION: Ticks = { numerator: 4096, denominator: 1, remainder: 0 };
	static readonly DEFAULT_NOTE_MODE: 'note' | 'rest' = 'note';

	caretBoundaryBox: SvgBox;

	// Where to stop tracking the mouse above and below the selected note's staff, in absolute
	// coordinates (from the top of the first page).  Set when the selection is set; null until then.
	trackingTop: number | null = null;
	trackingBottom: number | null = null;

	tracker: SuiTracker;
	view: SuiScoreViewOperations;

	selection: SmoSelection | null = null;
  pageDimensions: SvgBox = SvgBox.default;
	note: SmoNote | null = null;
	graceNote: SmoGraceNote | null = null;
	activeNote: Transposable | null = null;
	voice: number = 0;
	vexNoteAbsoluteX: number = 0;
	vexNoteLeftDisplacedHeadPx: number = 0;
	vexNoteRightDisplacedHeadPx: number = 0;
	vexNoteHeadWidth: number = 0;
	vexNoteXShift: number = 0;

	context: SvgPage | undefined;

	mode: 'note' | 'rest' = NoteEntryCaret.DEFAULT_NOTE_MODE;
	duration: Ticks = NoteEntryCaret.DEFAULT_NOTE_DURATION;

	cursorRectangleElement: SVGRectElement | null = null;

	// Pitch preview
	pitchPreviewElement: SVGTextElement | null = null;
	pitchPreviewLedgerElements: SVGLineElement[] = [];

	// Pitch selection highlight (persistent)
	pitchSelectionElementId: string | null = null;

	// Drag-init highlight (cleared on mouse leave)
	pitchDragInitElementId: string | null = null;

	currentStaffLine: number | null = null;
	occupiedStaffLines: number[] = [];

	staffLineOnMouseUp: number | null = null;
	staffLineOnMouseDown: number | null = null;

	delegate: CaretDelegate | null = null;

	// Where the mouse was the last time it moved inside the caret; null once it has left.  The preview
	// is drawn again from it when the caret is redrawn under a mouse that has not moved.
	private lastMouse: { clientX: number, clientY: number } | null = null;

	// The note the caret is on (see _targetKey), to tell a redraw of the same note from a move to
	// another note.
	private targetKey: string | null = null;

	constructor(view: SuiScoreViewOperations, tracker: SuiTracker) {
		this.caretBoundaryBox = SvgHelpers.boxPoints(0, 0, 0, 0);
		this.tracker = tracker;
		this.view = view;
	}

	/**
	 * Put the caret on a note.  This is called every time the selection is highlighted, which also
	 * happens when the score is drawn again and the selection has not changed (for instance by the
	 * pass that runs when editing pauses).  What the mouse is doing on the caret, the pitch preview
	 * and a pitch being dragged, is kept then, and dropped only when the caret moves to another note.
	 */
	public setSelection(selection: SmoSelection, graceNote: SmoGraceNote | null = null): void {
		const targetVexNote = (graceNote ? graceNote.vexGraceNote : selection.note?.vexNote) as Note | GraceNote | null | undefined;
		const targetKey = targetVexNote ? NoteEntryCaret._targetKey(selection, graceNote) : null;
		if (targetKey === null || targetKey !== this.targetKey) {
			this.resetInteraction();
		}
		this.targetKey = targetKey;
		this._unsetPreviousSelection();

		if (!targetVexNote) {
			console.warn(`${graceNote ? 'Grace note' : 'Note'} does not have coordinates`);
			return;
		}

		this.selection = selection;
		this.note = selection.note;
		this.graceNote = graceNote;
		this.activeNote = graceNote ?? selection.note;
    const pageBox = this.activeNote?.logicalBox;
    if (pageBox) {
      this.context = this.tracker.renderer.pageMap.getRenderer(pageBox);
    }
		this.voice = selection.selector.voice;
		this.vexNoteAbsoluteX = targetVexNote.getAbsoluteX();
    // console.log(`Setting selection. Absolute X: ${this.vexNoteAbsoluteX}, Grace note: ${!!graceNote}`);
		this.vexNoteHeadWidth = NoteEntryCaret._headWidth(targetVexNote);
		this.vexNoteXShift = targetVexNote.getXShift();
		this._calculateDisplacedHeadPosition();
		this._calculateTrackingLimits();
	}

	/**
	 * The width of the caret: the note head's.  A slash (a VexFlow GlyphNote) has no note head
	 * metrics, so it is the width of the slash VexFlow drew.
	 */
	private static _headWidth(vexNote: Note | GraceNote): number {
		const glyphWidth = vexNote.getMetrics().glyphWidth;
		if (glyphWidth) {
			return glyphWidth;
		}
		try {
			return vexNote.getBoundingBox().getW();
		} catch (e) {
			return 0;
		}
	}

	/**
	 * Identifies the note, or the grace note on it, that the caret is on: its place in the score.
	 * A copy, so it does not change when the selection it came from does.
	 */
	private static _targetKey(selection: SmoSelection, graceNote: SmoGraceNote | null): string {
		return SmoSelector.getNoteKey(selection.selector) + (graceNote ? '-grace-' + graceNote.attrs.id : '');
	}

	/**
	 * Work out where to stop tracking the mouse above and below the selected note's staff.  The caret
	 * leaves room for ledger lines, but if the staff above or below (or the previous or next system) is
	 * close, that room overlaps it, and the notes there could not be selected.  So tracking stops at the
	 * bottom of the staff above or previous system, or the top of the page, and at the top of the staff
	 * below or next system, or the bottom of the page, whichever comes first.
	 */
	private _calculateTrackingLimits(): void {
		this.trackingTop = null;
		this.trackingBottom = null;
		if (!this.selection || !this.context) {
			return;
		}
		const measure = this.selection.measure;
		const score = this.view.score;
		// the index of the staff in the displayed score (which may be a part)
		const staffId = this.selection.selector.staff;
		const lineIndex = measure.svg.lineIndex;
		const caretX = this.vexNoteAbsoluteX + this.vexNoteXShift + this.context.box.x;
		const caretTop = measure.staffY - (NoteEntryCaret.LEDGER_POSITIONS_ABOVE * NoteEntryCaret.STAFF_LINE_HEIGHT);
		const staffTop = measure.staffY - (NoteEntryCaret.STAFF_LINE_HEIGHT / 2);

		// The staff above in this system, or the last staff of the previous system
		const above = staffId > 0
			? NoteEntryCaret._neighborBounds(score.staves[staffId - 1]?.measures ?? [], lineIndex, caretX)
			: NoteEntryCaret._neighborBounds(score.staves[score.staves.length - 1]?.measures ?? [], lineIndex - 1, caretX);
		// The staff below in this system, or the first staff of the next system
		const below = staffId < score.staves.length - 1
			? NoteEntryCaret._neighborBounds(score.staves[staffId + 1]?.measures ?? [], lineIndex, caretX)
			: NoteEntryCaret._neighborBounds(score.staves[0]?.measures ?? [], lineIndex + 1, caretX);

		const limits = trackingLimits({
			caretTop,
			caretBottom: caretTop + NoteEntryCaret.CARET_HEIGHT,
			staffTop,
			staffBottom: staffTop + NoteEntryCaret.STAFF_HEIGHT,
			pageTop: this.context.box.y,
			pageBottom: this.context.box.y + this.context.box.height,
			aboveBottom: above ? above.bottom : null,
			belowTop: below ? below.top : null
		});
		this.trackingTop = limits.top;
		this.trackingBottom = limits.bottom;
	}

	/**
	 * The vertical extent of a neighboring staff or system, for the part of it under `caretX`.
	 * @param measures the measures of the neighboring staff
	 * @param lineIndex which system to look in
	 * @param caretX the x position of the selected note, in absolute coordinates
	 * @returns the top and bottom of the measure that covers `caretX`; if none does, of all the measures
	 * in that system (so the stop is conservative); null if the system has no rendered measures
	 */
	private static _neighborBounds(measures: SmoMeasure[], lineIndex: number, caretX: number): { top: number, bottom: number } | null {
		const boxes = measures.filter((mm) => mm.svg.lineIndex === lineIndex && mm.svg.logicalBox && mm.svg.logicalBox.width > 0)
			.map((mm) => mm.svg.logicalBox);
		if (boxes.length < 1) {
			return null;
		}
		const covering = boxes.filter((bb) => caretX >= bb.x && caretX <= bb.x + bb.width);
		const use = covering.length > 0 ? covering : boxes;
		return {
			top: Math.min(...use.map((bb) => bb.y)),
			bottom: Math.max(...use.map((bb) => bb.y + bb.height))
		};
	}

	/**
	 * A press inside the caret.  The caret may have come to a mouse that has not moved since: an arrow
	 * key brought it, or the click that selected the note.  So the press says where the mouse is, as
	 * a move does.
	 */
	public handleMouseDown(ev: any): void {
		this.staffLineOnMouseUp = null;
		if (!this.selection) {
			return;
		}
		this._trackPointer(ev);
		this.staffLineOnMouseDown = this.currentStaffLine;
	}

	/**
	 * Where the mouse is, from an event inside the caret: remember it, work out the staff line under
	 * it, and draw the pitch preview when the line has changed.
	 */
	private _trackPointer(ev: any): void {
		this.lastMouse = { clientX: ev.clientX, clientY: ev.clientY };
		const staffLine = this._calculateStaffLineFromY(ev.clientY);
		if (this.currentStaffLine !== staffLine) {
			this.currentStaffLine = staffLine;
			this._renderPitchPreview(staffLine);
		}
	}

	public handleMouseMove(ev: any): void {
		this._trackPointer(ev);

		//drag initiated
		if (this.staffLineOnMouseDown !== null && this.staffLineOnMouseUp === null) {
			const pitchIndex = this._findPitchIndexForStaffLineAndMouseX(this.staffLineOnMouseDown, ev.clientX);
			if (pitchIndex !== -1) {
				// Update visual
				this.renderPitchHighlight(pitchIndex, 'drag-init');
			}
		}
	}

	/**
	 * @returns true if this mouse-up was a drop: a pitch was dragged to another staff line
	 */
	public handleMouseUp(ev: any): boolean {
		this.staffLineOnMouseUp = this.currentStaffLine;

		if (this.staffLineOnMouseDown === null || this.staffLineOnMouseUp === null) return false;

		if (this.staffLineOnMouseDown === this.staffLineOnMouseUp) return false;

		if (this.occupiedStaffLines.includes(this.staffLineOnMouseDown) && !this.occupiedStaffLines.includes(this.staffLineOnMouseUp)) {
			//drag and drop detected - update staff lines
			this._removeOccupiedStaffLine(this.staffLineOnMouseDown);
			this._addOccupiedStaffLine(this.staffLineOnMouseUp);

			//calculate new pitches
			const newPitches = this._getPitchesFromOccupiedStaffLines();

			//notify via callback
			this.delegate?.onPitchesChanged(newPitches);
			return true;
		}
		return false;
	}

	public handleMouseClick(ev: any): void {
		if (!this.selection) {
			return;
		}
		// The caret can come to the mouse between the press and the click: then the click says where
		// the mouse is
		if (this.currentStaffLine === null) {
			this._trackPointer(ev);
		}
		if (this.currentStaffLine === null) {
			return;
		}

		// Click on existing pitch - select it
		if (this.occupiedStaffLines.includes(this.currentStaffLine) &&
			this.staffLineOnMouseDown === this.staffLineOnMouseUp) {
			const pitchIndex = this._findPitchIndexForStaffLineAndMouseX(this.currentStaffLine, ev.clientX);
			if (pitchIndex !== -1) {
				//notify via callback
				this.delegate?.onPitchClicked(pitchIndex);
			}
		}
		// Click on the staff line without pitch - add it
		else if (!this.occupiedStaffLines.includes(this.currentStaffLine) &&
			this.staffLineOnMouseDown === this.staffLineOnMouseUp) {
			this._addOccupiedStaffLine(this.currentStaffLine);
			const newPitches = this._getPitchesFromOccupiedStaffLines();
			//notify via callback
			this.delegate?.onPitchesChanged(newPitches);

			this._unrenderPitchHighlight();
		}
	}

	private _calculateDisplacedHeadPosition(): void {
		const vexNote = this._getActiveVexNote();
		if (!vexNote) {
			return;
		}

		const staveNote = vexNote as StaveNote;
    if (!staveNote.noteHeads) {
      return;
    }
		const noteHeads = staveNote.noteHeads;    

		this.vexNoteLeftDisplacedHeadPx = staveNote.getMetrics().leftDisplacedHeadPx;
		this.vexNoteRightDisplacedHeadPx = staveNote.getMetrics().rightDisplacedHeadPx;

		const hasMultipleHeadsOnSameLine = NoteEntryCaret._hasMultipleNoteHeadsOnSameLine(noteHeads);

		// When there are two pitches on the same line, vexflow does not set values for notehead displacement.
		// In this case we calculate head displacement manually.
		if (hasMultipleHeadsOnSameLine && this.vexNoteLeftDisplacedHeadPx === 0 && this.vexNoteRightDisplacedHeadPx === 0) {
			if (staveNote.getStemDirection() === 1) {
				//stem up, add right displacement
				this.vexNoteRightDisplacedHeadPx = this.vexNoteHeadWidth;
			} else {
				//stem down, add left displacement
				this.vexNoteLeftDisplacedHeadPx = this.vexNoteHeadWidth;
			}
		}
	}

	private _unsetPreviousSelection(): void {
		this.selection = null;
		this.note = null;
		this.graceNote = null;
		this.activeNote = null;
		this.voice = 0;
		this.vexNoteAbsoluteX = 0;
		this.vexNoteLeftDisplacedHeadPx = 0;
		this.vexNoteRightDisplacedHeadPx = 0;
		this.vexNoteHeadWidth = 0;
		this.vexNoteXShift = 0;
		// The mouse state (staffLineOnMouseDown and the rest) is not cleared here: see setSelection.
		this.trackingTop = null;
		this.trackingBottom = null;
		this._unrenderPitchHighlight();
	}

	public render(): void {
		this._unrender();
		if (!this.selection || !this.note || !this.activeNote) {
			this.resetInteraction();
			return;
		}
		this._calculateCaretBoundaryBoxCoordinates(this.selection.measure, this.note!, this.graceNote);
		// this._resolveContext();
		this._fillOccupiedStaffLines(this.selection.measure, this.activeNote);
		this._renderCursorRectangleElement();

		// Render pitch selection highlight if a pitch is selected: of the grace note the caret is
		// on, or of the note.  The selector's pitch is the note's, a grace note has its own.
		const notePitches = this.selection.selector.pitches;
		const pitchIndex = this.graceNote ? this.tracker.getGracePitchIndex() : (notePitches.length === 1 ? notePitches[0] : -1);
		if (pitchIndex >= 0) {
			this.renderPitchHighlight(pitchIndex);
		}
		this._restoreInteraction();
	}

	/**
	 * After the caret is drawn again: if the mouse is still inside it, draw the pitch preview, and the
	 * highlight of a pitch being dragged, for where the mouse is.  The staff line is worked out again
	 * from the mouse position, because the staff may have moved.  If the mouse is not inside the caret
	 * any more, it is as if it had left.
	 */
	private _restoreInteraction(): void {
		const mouse = this.lastMouse;
		if (mouse === null || !this.containsPoint(mouse)) {
			this.resetInteraction();
			return;
		}
		this.currentStaffLine = null;
		this.handleMouseMove(mouse);
	}

	private _calculateCaretBoundaryBoxCoordinates(measure: SmoMeasure, note: SmoNote, graceNote: SmoGraceNote | null): void {
		const staffY = measure.staffY;
    if (!this.context) {
      return;
    }
		// Calculate top Y: staff Y minus ledger lines above
		const y = staffY - (NoteEntryCaret.LEDGER_POSITIONS_ABOVE * NoteEntryCaret.STAFF_LINE_HEIGHT) - this.context.box.y;

		this.caretBoundaryBox = SvgHelpers.boxPoints(
			this.vexNoteAbsoluteX - this.vexNoteLeftDisplacedHeadPx + this.vexNoteXShift,
			y,
			this.vexNoteHeadWidth + this.vexNoteLeftDisplacedHeadPx + this.vexNoteRightDisplacedHeadPx,
			NoteEntryCaret.CARET_HEIGHT
		);
	}

	private _fillOccupiedStaffLines(measure: SmoMeasure, note: Transposable) {
		this.occupiedStaffLines = [];
		for (const pitch of note.pitches) {
			//todo: we are ignoring rests. For that to work we need to implement some sort of note type picker
			if (note.noteType === 'n') {
				this.occupiedStaffLines.push(SmoMusic.pitchToStaffLine(measure.clef, pitch));
			}
		}
	}

	private _addOccupiedStaffLine(staffLine: number): void {
		if (!this.occupiedStaffLines.includes(staffLine)) {
			this.occupiedStaffLines.push(staffLine);
		}
	}

	private _removeOccupiedStaffLine(staffLine: number): void {
		const index = this.occupiedStaffLines.indexOf(staffLine);
		if (index !== -1) {
			this.occupiedStaffLines.splice(index, 1);
		}
	}

	private _getPitchesFromOccupiedStaffLines(): Pitch[] {
		if (!this.selection) {
			return [];
		}

		const pitches: Pitch[] = [];
		const clef = this.selection.measure.clef;

		for (const staffLine of this.occupiedStaffLines) {
			pitches.push(SmoMusic.staffLineToPitch(clef, staffLine));
		}

		return pitches;
	}

	private _renderCursorRectangleElement(): void {
		if (this.context)	{
			// Adjust coordinates for the page context
			const adjustedY = this.caretBoundaryBox.y;
			// Create the cursor rectangle element
			const x = this.vexNoteAbsoluteX + this.vexNoteXShift;
			const y = adjustedY + (NoteEntryCaret.LEDGER_POSITIONS_ABOVE * NoteEntryCaret.STAFF_LINE_HEIGHT) - (NoteEntryCaret.STAFF_LINE_HEIGHT / 2);
			const width = this.vexNoteHeadWidth;
			const height = NoteEntryCaret.STAFF_HEIGHT;

			const cursorRectangleElement = this._getCursorRectangleElement(x, y, width, height);
			// Add to the correct SVG context - insert at beginning so it appears behind other elements
			this.context.svg.insertBefore(cursorRectangleElement, this.context.svg.firstChild);
			this.cursorRectangleElement = cursorRectangleElement;
		}
	}

	private _getCursorRectangleElement(x: number, y: number, width: number, height: number): SVGRectElement {
		const color = this._getVoiceCursorRectangleColor();

		const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		rect.setAttribute('x', x.toString());
		rect.setAttribute('y', y.toString());
		rect.setAttribute('width', width.toString());
		rect.setAttribute('height', height.toString());
		rect.setAttribute('stroke', 'none');
		rect.setAttribute('fill', color);
		rect.setAttribute('opacity', '0.5');
		rect.setAttribute('class', 'note-entry-caret');

		return rect;
	}

	public containsPoint(ev: any): boolean {
		const scrollState = this.tracker?.scroller.scrollState;
		const bb = SvgHelpers.boxPoints(ev.clientX + scrollState.x, ev.clientY + scrollState.y, 1, 1);
		const point = this.tracker.renderer.pageMap.clientToSvg(bb);
    const horizontal = this.context?.layoutSource?.isLayoutHorizontal();
    if (!this.context) {
      return false;
    }
    if (horizontal && this.context) {
      point.x -= this.context.box.x;
    } else {
      point.y -= this.context.box.y;
    }
		return SvgHelpers.doesBox1ContainBox2(this._getTrackingBox(), point);
	}

	/**
	 * The part of the caret box in which the mouse is tracked: the caret box, cut off vertically at the stop
	 * points (see {@link _calculateTrackingLimits}).  Local to the page, like the caret box.
	 */
	private _getTrackingBox(): SvgBox {
		const box = this.caretBoundaryBox;
		if (this.trackingTop === null || this.trackingBottom === null || !this.context) {
			return box;
		}
		const top = Math.max(box.y, this.trackingTop - this.context.box.y);
		const bottom = Math.min(box.y + box.height, this.trackingBottom - this.context.box.y);
		return SvgHelpers.boxPoints(box.x, top, box.width, Math.max(bottom - top, 0));
	}

	private _renderPitchPreview(staffLine: number): void {
		this._unrenderPitchPreview();

		if (this.context !== undefined) {
			//check if staffLine has a pitch on it
			//in case it does, do not render pitch preview
			if (!this.occupiedStaffLines.includes(staffLine)) {
				// already local to this page
				const adjustedY = this._calculateYFromStaffLine(staffLine);

				const x = this.vexNoteAbsoluteX + this.vexNoteXShift;
				// Determine color based on drag state: black during drag, blue otherwise
				const isDragging = this.staffLineOnMouseDown !== null && this.staffLineOnMouseUp === null;

				const color = isDragging
					? this._getVoiceNoteheadColor()
					: this._getVoicePreviewColor();

				// Render ledger lines if needed
				const ledgerPositions = this._getLedgerLinePositions(staffLine);
				for (const ledgerPos of ledgerPositions) {
					const ledgerLine = this._createLedgerLineElement(ledgerPos, color);
					this.context.svg.appendChild(ledgerLine);
					this.pitchPreviewLedgerElements.push(ledgerLine);
				}

				// Render notehead preview
				const preview = this._getPitchPreviewElement(color);
				preview.setAttribute('x', x.toString());
				preview.setAttribute('y', adjustedY.toString());

				// Add to the correct SVG context
				this.context.svg.appendChild(preview);
				this.pitchPreviewElement = preview;
			}
		}
	}

	private _unrenderPitchPreview(): void {
		if (this.pitchPreviewElement) {
			this.pitchPreviewElement.remove();
			this.pitchPreviewElement = null;
		}
		// Remove ledger lines
		for (const ledger of this.pitchPreviewLedgerElements) {
			ledger.remove();
		}
		this.pitchPreviewLedgerElements = [];
	}

	public renderPitchHighlight(pitchIndex: number, highlightType: PitchHighlightType = 'selection'): void {
		// Only clear the highlight of the type we're about to render
		if (highlightType === 'selection') {
			this._unrenderPitchSelectionHighlight();
		} else {
			this._unrenderPitchDragInitHighlight();
		}

		if (!this.context || !this.activeNote || !this.selection) {
			return;
		}

		if (pitchIndex < 0 || pitchIndex >= this.activeNote.pitches.length) {
			return;
		}

		const vexNote = this._getActiveVexNote();
		if (!vexNote) {
			return;
		}

		const staveNote = vexNote as StaveNote;
		const noteHeads = staveNote.noteHeads;

		// Directly access the notehead by pitch index
		// noteHeads array corresponds to pitches array
		const noteHead = noteHeads[pitchIndex];
		if (!noteHead) {
			return;
		}

		this._highlightNoteHead(noteHead, highlightType);
	}

	private _highlightNoteHead(noteHead: any, highlightType: PitchHighlightType): void {
		const attrs = noteHead.attrs;
		if (attrs?.id) {
			// VexFlow adds 'vf-' prefix to element IDs
			const elementId = `vf-${attrs.id}`;
			const element = document.getElementById(elementId);

			if (element) {
				// Apply highlight color based on type and store element ID
				if (highlightType === 'selection') {
					// Pitch selection: red color
					if (NoteEntryCaret._colorNoteHead(element, NoteEntryCaret.PITCH_SELECTION_COLOR)) {
						this.pitchSelectionElementId = elementId;
					}
				} else {
					// Drag initiation: light grey color
					if (NoteEntryCaret._colorNoteHead(element, NoteEntryCaret.PITCH_DRAG_ORIGINAL_COLOR)) {
						this.pitchDragInitElementId = elementId;
					}
				}
			}
		}
	}

	/**
	 * Color the glyph of a notehead's SVG group.  VexFlow 4 drew a notehead as a <path>, colored by fill
	 * and stroke; VexFlow 5 draws it as music-font <text>, colored by fill alone (a stroke would thicken
	 * the glyph).  Returns false if the group has no glyph.
	 */
	private static _colorNoteHead(group: Element, color: string): boolean {
		const glyph = group.querySelector('path, text');
		if (!glyph) {
			return false;
		}
		glyph.setAttribute('fill', color);
		if (glyph.tagName.toLowerCase() === 'path') {
			glyph.setAttribute('stroke', color);
		}
		return true;
	}

	/**
	 * Unrenders both pitch selection and drag-init highlights
	 */
	private _unrenderPitchHighlight(): void {
		this._unrenderPitchSelectionHighlight();
		this._unrenderPitchDragInitHighlight();
	}

	/**
	 * Unrenders only the pitch selection highlight (persistent red highlight)
	 */
	private _unrenderPitchSelectionHighlight(): void {
		if (this.pitchSelectionElementId) {
			const element = document.getElementById(this.pitchSelectionElementId);

			if (element) {
				NoteEntryCaret._colorNoteHead(element, this._getVoiceNoteheadColor());
			}

			// Clear reference
			this.pitchSelectionElementId = null;
		}
	}

	/**
	 * Unrenders only the drag-init highlight (temporary highlight during drag)
	 */
	private _unrenderPitchDragInitHighlight(): void {
		if (this.pitchDragInitElementId) {
			const element = document.getElementById(this.pitchDragInitElementId);

			if (element) {
				NoteEntryCaret._colorNoteHead(element, this._getVoiceNoteheadColor());
			}

			// Clear reference
			this.pitchDragInitElementId = null;
		}
	}

	private _getPitchPreviewElement(color: string): SVGTextElement {
		// Create pitch preview element - use Unicode note head character
		const preview = document.createElementNS('http://www.w3.org/2000/svg', 'text');
		preview.textContent = '\uE0A4'; // Unicode character U+E0A4
		const fontSize = this.graceNote !== null ? 27 : 41;
		preview.setAttribute('fill', color);
		preview.setAttribute('stroke', color);
		preview.setAttribute('opacity', '1');
		preview.setAttribute('font-family', 'Bravura, serif');
		preview.setAttribute('font-size', fontSize.toString());
		preview.setAttribute('lengthAdjust', 'spacingAndGlyphs');

		preview.setAttribute('class', 'pitch-preview');

		return preview;
	}

	private _getVoiceNoteheadColor(): string {
		const colors = [
			NoteEntryCaret.VOICE_1_NOTEHEAD_COLOR,
			NoteEntryCaret.VOICE_2_NOTEHEAD_COLOR,
			NoteEntryCaret.VOICE_3_NOTEHEAD_COLOR,
			NoteEntryCaret.VOICE_4_NOTEHEAD_COLOR,
		];

		return colors[this.voice] ?? NoteEntryCaret.VOICE_1_NOTEHEAD_COLOR;
	}

	private _getVoicePreviewColor(): string {
		const colors = [
			NoteEntryCaret.VOICE_1_PREVIEW_NOTEHEAD_COLOR,
			NoteEntryCaret.VOICE_2_PREVIEW_NOTEHEAD_COLOR,
			NoteEntryCaret.VOICE_3_PREVIEW_NOTEHEAD_COLOR,
			NoteEntryCaret.VOICE_4_PREVIEW_NOTEHEAD_COLOR,
		];

		return colors[this.voice] ?? NoteEntryCaret.VOICE_1_PREVIEW_NOTEHEAD_COLOR;
	}

	private _getVoiceCursorRectangleColor(): string {
		const colors = [
			NoteEntryCaret.VOICE_1_CURSOR_RECTANGLE_COLOR,
			NoteEntryCaret.VOICE_2_CURSOR_RECTANGLE_COLOR,
			NoteEntryCaret.VOICE_3_CURSOR_RECTANGLE_COLOR,
			NoteEntryCaret.VOICE_4_CURSOR_RECTANGLE_COLOR,
		];

		return colors[this.voice] ?? NoteEntryCaret.VOICE_1_PREVIEW_NOTEHEAD_COLOR;
	}

	//todo: vexnote has maxLine and minLine and maybe we should use these properties instead of calculating
	private _getLedgerLinePositions(staffLine: number): number[] {
		const positions: number[] = [];

		if (staffLine >= 6) {
			// Find highest existing pitch above staff
			const occupiedAbove = this.occupiedStaffLines.filter(l => l >= 6);
			const highestOccupied = occupiedAbove.length > 0 ? Math.max(...occupiedAbove) : 5;

			// Only draw ledger lines beyond the highest existing pitch
			const startLine = Math.max(6, Math.floor(highestOccupied + 1));
			for (let line = startLine; line <= Math.floor(staffLine); line++) {
				positions.push(line);
			}
		} else if (staffLine <= 0) {
			// Find lowest existing pitch below staff
			const occupiedBelow = this.occupiedStaffLines.filter(l => l <= 0);
			const lowestOccupied = occupiedBelow.length > 0 ? Math.min(...occupiedBelow) : 1;

			// Only draw ledger lines beyond the lowest existing pitch
			const startLine = Math.min(0, Math.ceil(lowestOccupied - 1));
			for (let line = startLine; line >= Math.ceil(staffLine); line--) {
				positions.push(line);
			}
		}

		return positions;
	}

	private _createLedgerLineElement(staffLine: number, color: string): SVGLineElement {
		const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

		// already local to this page
		const y = this._calculateYFromStaffLine(staffLine);
		// const x = this.vexNoteAbsoluteX + this.vexNoteXShift;

		const ledgerLineWidth = 15;
		const x1 = this.vexNoteAbsoluteX + this.vexNoteXShift - 3;
		const x2 = x1 + ledgerLineWidth + 3;

		line.setAttribute('x1', x1.toString());
		line.setAttribute('y1', y.toString());
		line.setAttribute('x2', x2.toString());
		line.setAttribute('y2', y.toString());
		line.setAttribute('stroke-width', '1.4');
		line.setAttribute('fill', 'none');
		line.setAttribute('stroke', color);
		line.setAttribute('class', 'pitch-preview-ledger');

		return line;
	}

	/**
	 * The distance from the top of the caret box down to the lowest ledger position, for converting
	 * between y and staff line.
	 */
	private static get _bottomOffset(): number {
		return NoteEntryCaret.LEDGER_POSITIONS_ABOVE * NoteEntryCaret.STAFF_LINE_HEIGHT + NoteEntryCaret.STAFF_HEIGHT;
	}

	/**
	 * The staff line under the mouse.  The mouse position, once converted to SVG coordinates, is
	 * measured from the top of the first page, but the caret box is local to the page the selected note
	 * is on, so the caret's position has to be brought into the same coordinates first.  (Without that,
	 * every page after the first reports a staff line that is a whole page too low.)
	 */
	private _calculateStaffLineFromY(mouseY: number): number {
		const scrollState = this.tracker?.scroller.scrollState;
		const bb = SvgHelpers.boxPoints(0, mouseY + scrollState.y, 1, 1);
		const mouseSvgPoint = this.tracker.renderer.pageMap.clientToSvg(bb);

		const caretTopAbsolute = this.caretBoundaryBox.y + (this.context?.box.y ?? 0);
		return staffLineFromY(mouseSvgPoint.y, caretTopAbsolute, NoteEntryCaret._bottomOffset, NoteEntryCaret.STAFF_LINE_HEIGHT);
	}

	/**
	 * The y of a staff line, local to the page the selected note is on (the same coordinates the
	 * caret box and the elements drawn on the page use).  Callers must not subtract the page's
	 * offset again.
	 */
	private _calculateYFromStaffLine(staffLine: number): number {
		return yFromStaffLine(staffLine, this.caretBoundaryBox.y, NoteEntryCaret._bottomOffset, NoteEntryCaret.STAFF_LINE_HEIGHT);
	}

	private _unrender(): void {
		// Restore pitch highlight colors before removing elements
		this._unrenderPitchHighlight();

		// Remove caret from display
		if (this.cursorRectangleElement) {
			this.cursorRectangleElement.remove();
			this.cursorRectangleElement = null;
		}
		// Also remove the pitch preview.  What the mouse is doing is kept: render draws the preview
		// again if the mouse is still inside the caret (see _restoreInteraction).
		this._unrenderPitchPreview();
	}

	/**
	 * Forget what the mouse was doing on the caret: called when the mouse leaves the caret, and when
	 * the caret moves to another note.
	 */
	public resetInteraction(): void {
		// Clear drag-init highlight when mouse leaves the caret boundary
		// but preserve pitch selection highlight (if any)
		this._unrenderPitchDragInitHighlight();
		this._unrenderPitchPreview();
		this.currentStaffLine = null;
		this.staffLineOnMouseDown = null;
		this.staffLineOnMouseUp = null;
		this.lastMouse = null;
	}

	private _getActiveVexNote(): Note | GraceNote | null {
		if (this.graceNote) {
			return this.graceNote.vexGraceNote as GraceNote | null;
		}
		return (this.note?.vexNote as Note | null) ?? null;
	}

	private static _hasMultipleNoteHeadsOnSameLine(noteHeads: any[]): boolean {
		const staffLineCounts = new Map<number, number>();

		for (const noteHead of noteHeads) {
			const staffLine = noteHead.getLine();
			const count = (staffLineCounts.get(staffLine) || 0) + 1;

			// Found two noteheads on the same line
			if (count > 1) {
				return true;
			}

			staffLineCounts.set(staffLine, count);
		}

		return false;
	}

	private _findPitchIndexForStaffLineAndMouseX(staffLine: number, mouseX: number): number {
		if (!this.selection || !this.activeNote) {
			return -1;
		}

		const vexNote = this._getActiveVexNote();
		if (!vexNote) {
			return -1;
		}

		const staveNote = vexNote as StaveNote;
		const noteHeads = staveNote.noteHeads;

		// Find all noteheads on this staff line
		const matchingNoteHeads: { index: number; noteHead: any; x: number }[] = [];

		noteHeads.forEach((noteHead, index) => {
			if (noteHead.getLine() === staffLine) {
				// Get the X position of the notehead
				const noteHeadX = noteHead.getAbsoluteX();
				matchingNoteHeads.push({ index, noteHead, x: noteHeadX });
			}
		});

		if (matchingNoteHeads.length === 0) {
			return -1;
		}

		// If only one notehead on this staff line, return it
		if (matchingNoteHeads.length === 1) {
			return matchingNoteHeads[0].index;
		}

		// Multiple noteheads on same staff line - find which one contains the mouse X
		// Convert mouse clientX to SVG coordinates
		const scrollState = this.tracker?.scroller.scrollState;
		const bb = SvgHelpers.boxPoints(mouseX + scrollState.x, 0, 1, 1);
		const mouseSvgPoint = this.tracker.renderer.pageMap.clientToSvg(bb);
		const mouseSvgX = mouseSvgPoint.x;

		// Find the notehead that contains the mouse X position
		for (const match of matchingNoteHeads) {
			const noteHeadWidth = match.noteHead.getWidth();
			const noteHeadStartX = match.x;
			const noteHeadEndX = noteHeadStartX + noteHeadWidth;

			// Check if mouse X is within this notehead's bounds
			if (mouseSvgX >= noteHeadStartX && mouseSvgX <= noteHeadEndX) {
				return match.index;
			}
		}

		// If no notehead contains the mouse (clicked between noteheads), return -1
		return -1;
	}
}