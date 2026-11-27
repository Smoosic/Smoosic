// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
/**
 * Records the layout each line (system) of the score was drawn with, and compares it with a later
 * layout, so the renderer redraws only the lines that changed.
 *
 * Everything here is computed from the score and from what the formatter wrote into the measures.
 * There are no DOM or UI dependencies, so it runs (and is tested) without a browser.
 * @module /render/sui/layoutSnapshot
 */
import { SvgBox } from '../../smo/data/common';
import { SmoMeasure } from '../../smo/data/measure';
import { SmoScore } from '../../smo/data/score';
import { SmoSelection } from '../../smo/xform/selections';

/**
 * The columns of one line, as the formatter keeps them (see LineRender in formatter.ts): the key is
 * the position of the column in the line, the value the measures of that column, one per staff.
 * @category SuiRender
 */
export interface LineColumns {
  systems: Record<number, SmoMeasure[]>
}
/**
 * The layout the formatter gave one line.  Two lines with the same signature and the same music are
 * drawn the same.
 * @category SuiRender
 */
export interface LineLayout {
  lineIndex: number,
  pageIndex: number,
  firstMeasure: number,
  lastMeasure: number,
  signature: string,
  /**
   * the box the formatter estimated for each measure, by {@link measureKey}.  Things drawn beside a
   * measure (its number, markers, endings) are placed from this, so they come out the same whether
   * or not the measure has been measured on screen since.
   */
  estimatedBoxes: Record<string, SvgBox>
}
/**
 * What is known about a line that is on the screen.
 * @category SuiRender
 */
export interface DrawnLine {
  /** the layout the line was drawn with */
  layout: LineLayout,
  /** the on-screen box of each measure of the line, by {@link measureKey}, once the line is measured */
  measuredBoxes: Record<string, SvgBox>,
  /**
   * the staff markings (slurs, ties, hairpins...) that covered the line when it was drawn, and the
   * labels it was drawn with (rehearsal marks, measure number, part names), see markingsForMeasures
   */
  markings: string
}
/**
 * The lines on the screen.
 * @category SuiRender
 */
export interface DrawnLayout {
  lines: Map<number, DrawnLine>,
  pageCount: number
}
/**
 * The class given to every SVG element that is drawn for a line, so that the drawing of one line
 * can be removed without touching the other lines on the page.
 */
export function lineClass(lineIndex: number): string {
  return 'smo-line-' + lineIndex;
}
export function emptyDrawnLayout(): DrawnLayout {
  return { lines: new Map(), pageCount: 0 };
}
export function measureKey(measure: SmoMeasure): string {
  return measure.measureNumber.staffId + '-' + measure.measureNumber.measureIndex;
}
/**
 * The measures of a line, column by column and staff by staff within a column.
 */
export function lineMeasures(columns: LineColumns | undefined): SmoMeasure[] {
  const rv: SmoMeasure[] = [];
  if (!columns) {
    return rv;
  }
  Object.keys(columns.systems).map((key) => parseInt(key, 10)).sort((a, b) => a - b).forEach((column) => {
    columns.systems[column].forEach((measure) => rv.push(measure));
  });
  return rv;
}
/**
 * Everything the formatter decides about one measure that drawing later depends on.  The on-screen
 * box is deliberately left out: drawing replaces it with a measured value, so only the height the
 * formatter estimated is used, and this has to be read right after the formatter has run.
 */
function measureSignature(measure: SmoMeasure): string {
  const svg = measure.svg;
  let lyricYOffset = 0;
  measure.voices.forEach((voice) => {
    voice.notes.forEach((note) => {
      note.getTrueLyrics().forEach((lyric) => {
        lyricYOffset = Math.max(lyricYOffset, lyric.musicYOffset ?? 0);
      });
    });
  });
  const tab = svg.tabStaveBox ?
    [svg.tabStaveBox.x, svg.tabStaveBox.y, svg.tabStaveBox.width, svg.tabStaveBox.height].join(',') : '';
  const endSymbol = svg.multimeasureEndSymbol ? svg.multimeasureEndSymbol.symbol : '';
  return [
    measure.measureNumber.staffId, measure.measureNumber.measureIndex, measure.measureNumber.systemIndex,
    svg.staffX, svg.staffY, svg.staffWidth, svg.adjX, svg.adjRight, svg.maxColumnStartX, svg.yTop,
    svg.logicalBox.height, svg.lineIndex, svg.pageIndex, svg.rowInSystem,
    svg.forceClef, svg.forceKeySignature, svg.forceTimeSignature, svg.forceTempo, measure.canceledKeySignature,
    svg.hideEmptyMeasure, svg.hideMultimeasure, svg.multimeasureLength, svg.multimeasureEndBarline, endSymbol,
    tab, lyricYOffset
  ].join('|');
}
/**
 * Record the layout of every line.  Call this right after `SuiLayoutFormatter.layout()`, with the
 * formatter's `lines` and `systems`, before anything is drawn.
 */
export function captureLayout(lines: number[], systems: Record<number, LineColumns>): Map<number, LineLayout> {
  const rv: Map<number, LineLayout> = new Map();
  lines.forEach((lineIndex) => {
    const measures = lineMeasures(systems[lineIndex]);
    if (measures.length < 1) {
      return;
    }
    let firstMeasure = measures[0].measureNumber.measureIndex;
    let lastMeasure = firstMeasure;
    measures.forEach((measure) => {
      firstMeasure = Math.min(firstMeasure, measure.measureNumber.measureIndex);
      lastMeasure = Math.max(lastMeasure, measure.measureNumber.measureIndex);
    });
    const estimatedBoxes: Record<string, SvgBox> = {};
    measures.forEach((measure) => {
      const box = measure.svg.logicalBox;
      estimatedBoxes[measureKey(measure)] = { x: box.x, y: box.y, width: box.width, height: box.height };
    });
    rv.set(lineIndex, {
      lineIndex,
      pageIndex: measures[0].svg.pageIndex,
      firstMeasure,
      lastMeasure,
      signature: measures.map((measure) => measureSignature(measure)).join(';'),
      estimatedBoxes
    });
  });
  return rv;
}
/**
 * Compare a new layout with the lines on the screen.
 * @returns `changed`: the lines of the new layout that are not on the screen or were drawn with a
 *   different layout.  `removed`: the lines on the screen that the new layout no longer has.
 */
export function changedLines(drawn: DrawnLayout, next: Map<number, LineLayout>): { changed: number[], removed: number[] } {
  const changed: number[] = [];
  const removed: number[] = [];
  next.forEach((layout, lineIndex) => {
    const line = drawn.lines.get(lineIndex);
    if (!line || line.layout.signature !== layout.signature) {
      changed.push(lineIndex);
    }
  });
  drawn.lines.forEach((_line, lineIndex) => {
    if (!next.has(lineIndex)) {
      removed.push(lineIndex);
    }
  });
  changed.sort((a, b) => a - b);
  removed.sort((a, b) => a - b);
  return { changed, removed };
}
/**
 * What is drawn with the given measures, apart from the notes and the staff markings, that an edit
 * to another line or a score preference can change:
 *
 * - the text of each rehearsal mark.  Adding or removing a mark gives the later marks a new letter,
 *   and a mark can show the number of its measure;
 * - the measure number and the line-break marker at the start of the line;
 * - the part names, when the score shows them.
 */
export function labelsForMeasures(score: SmoScore, firstMeasure: number, lastMeasure: number): string {
  const rv: string[] = [];
  score.staves.forEach((staff) => {
    for (let i = firstMeasure; i <= lastMeasure; ++i) {
      const measure = staff.measures[i];
      const text = measure ? measure.getRehearsalMarkText() : undefined;
      if (typeof(text) === 'string') {
        rv.push(['mark', staff.staffId, i, text].join(':'));
      }
    }
  });
  const first = score.staves.length > 0 ? score.staves[0].measures[firstMeasure] : undefined;
  if (first && firstMeasure > 0) {
    rv.push(['number', first.measureNumber.displayMeasure, first.format.systemBreak ? 'break' : ''].join(':'));
  }
  if (score.preferences.showPartNames && !score.isPartExposed()) {
    score.staves.forEach((staff) => {
      if (staff.partInfo.partAbbreviation.length > 0) {
        rv.push(['part', staff.staffId, staff.partInfo.partAbbreviation].join(':'));
      }
    });
  }
  return rv.join(',');
}
/**
 * What a line of the given measures is drawn with that an edit to another line can change: the
 * staff markings (slurs, ties, hairpins, pedal markings, text brackets) of any staff that cover
 * some measure in the range, each with its end points, and the labels of the line (see
 * {@link labelsForMeasures}).  A line has to be drawn again when this differs from what it was when
 * the line was drawn: a marking was added, removed, or moved, or a label changed.
 */
export function markingsForMeasures(score: SmoScore, firstMeasure: number, lastMeasure: number): string {
  const rv: string[] = [];
  score.staves.forEach((staff) => {
    staff.renderableModifiers.forEach((modifier) => {
      const start = modifier.startSelector;
      const end = modifier.endSelector;
      if (start.measure <= lastMeasure && end.measure >= firstMeasure) {
        rv.push([modifier.attrs.id, start.staff, start.measure, start.voice, start.tick,
          end.staff, end.measure, end.voice, end.tick].join(':'));
      }
    });
  });
  return rv.sort().join(',') + '|' + labelsForMeasures(score, firstMeasure, lastMeasure);
}
/**
 * The lines on the screen whose staff markings or labels are not the ones they were drawn with.
 */
export function linesWithChangedMarkings(score: SmoScore, drawn: DrawnLayout): number[] {
  const rv: number[] = [];
  drawn.lines.forEach((line, lineIndex) => {
    if (markingsForMeasures(score, line.layout.firstMeasure, line.layout.lastMeasure) !== line.markings) {
      rv.push(lineIndex);
    }
  });
  return rv.sort((a, b) => a - b);
}
/**
 * The line a measure is laid out on, or -1.  Found from the lines of a layout, not from the
 * measure, because a measure hidden inside a multimeasure rest is not laid out.
 */
export function lineOfMeasure(layout: Map<number, LineLayout>, measureIndex: number): number {
  let rv = -1;
  layout.forEach((line, lineIndex) => {
    if (line.firstMeasure <= measureIndex && line.lastMeasure >= measureIndex) {
      rv = lineIndex;
    }
  });
  return rv;
}
/**
 * The lines to draw again, at once, after an edit to the given measures:
 *
 * 1. the lines of the edited measures;
 * 2. the line of the measure after each edited measure, because a tie changes how the next measure
 *    is drawn;
 * 3. every line covered by a staff marking that starts or ends in an edited measure.  The part of
 *    a marking that is on another line can depend on the note at its far end: the half of a tie
 *    on the line above has one curve for each pitch of the chord the tie ends on;
 * 4. every line on the screen whose staff markings or labels are not the ones it was drawn with
 *    (see markingsForMeasures).  This covers a marking that was added, removed or moved, on each
 *    line it crossed or now crosses, and a rehearsal mark or measure number that the edit changed
 *    on a later line.
 *
 * @param layout the layout from the last run of the formatter.  A line is found from it, so a line
 *   that a pass in progress has not drawn yet is still returned.
 * @param drawn the lines on the screen
 */
export function linesForEdit(score: SmoScore, queued: SmoSelection[], layout: Map<number, LineLayout>,
  drawn: DrawnLayout): number[] {
  const lines: Set<number> = new Set();
  const add = (lineIndex: number) => {
    if (lineIndex >= 0 && layout.has(lineIndex)) {
      lines.add(lineIndex);
    }
  };
  const edited: Set<string> = new Set();
  queued.forEach((selection) => {
    add(lineOfMeasure(layout, selection.selector.measure));
    add(lineOfMeasure(layout, selection.selector.measure + 1));
    edited.add(selection.selector.staff + '-' + selection.selector.measure);
  });
  if (edited.size > 0) {
    score.staves.forEach((staff) => {
      staff.renderableModifiers.forEach((modifier) => {
        const start = modifier.startSelector;
        const end = modifier.endSelector;
        if (edited.has(start.staff + '-' + start.measure) || edited.has(end.staff + '-' + end.measure)) {
          layout.forEach((line, lineIndex) => {
            if (start.measure <= line.lastMeasure && end.measure >= line.firstMeasure) {
              add(lineIndex);
            }
          });
        }
      });
    });
  }
  linesWithChangedMarkings(score, drawn).forEach((lineIndex) => add(lineIndex));
  return Array.from(lines).sort((a, b) => a - b);
}
/**
 * Remember where the measures of a line are on the screen.  Call after the line is measured.
 */
export function recordMeasuredBoxes(line: DrawnLine, measures: SmoMeasure[]) {
  line.measuredBoxes = {};
  measures.forEach((measure) => {
    const box = measure.svg.logicalBox;
    line.measuredBoxes[measureKey(measure)] = { x: box.x, y: box.y, width: box.width, height: box.height };
  });
}
/**
 * Put the on-screen boxes back on the measures of a line that is not drawn again.  The formatter
 * replaces them with its estimate each time it runs.
 */
export function restoreMeasuredBoxes(line: DrawnLine, measures: SmoMeasure[]) {
  measures.forEach((measure) => {
    const box = line.measuredBoxes[measureKey(measure)];
    if (box) {
      measure.setBox(box, 'restore measured box');
    }
  });
}
/**
 * Give the measures of a line the boxes the formatter estimated for them.  Call before the line is
 * drawn, so that drawing starts from the same values whether the formatter has just run or the
 * measures still hold boxes measured from an earlier drawing.
 */
export function applyEstimatedBoxes(layout: LineLayout, measures: SmoMeasure[]) {
  measures.forEach((measure) => {
    const box = layout.estimatedBoxes[measureKey(measure)];
    if (box) {
      measure.setBox(box, 'estimated box for drawing');
    }
  });
}
/**
 * Point the columns of a line at the measures that are in the score now.
 *
 * The columns come from the last run of the formatter.  Since then a measure may have been replaced
 * by a new object (undo and paste do this).  The new measure takes the place of the old one in the
 * columns and is given the layout the formatter computed for the old one, so the line can be drawn
 * before the formatter runs again.
 * @returns true if a measure had been replaced.  Values the formatter keeps on the notes are not
 *   carried over, so the caller should have the line drawn again after the next layout.
 */
export function bindLineToScore(score: SmoScore, columns: LineColumns | undefined): boolean {
  let replaced = false;
  if (!columns) {
    return replaced;
  }
  const layoutFields = ['staffWidth', 'unjustifiedWidth', 'adjX', 'maxColumnStartX', 'staffX', 'staffY', 'yTop', 'adjRight',
    'lineIndex', 'pageIndex', 'rowInSystem', 'forceClef', 'forceKeySignature', 'forceTimeSignature', 'forceTempo',
    'hideEmptyMeasure', 'hideMultimeasure', 'multimeasureLength', 'multimeasureEndBarline', 'multimeasureEndSymbol'];
  Object.keys(columns.systems).forEach((key) => {
    const column = columns.systems[parseInt(key, 10)];
    column.forEach((old, ix) => {
      const staff = score.staves.find((ss) => ss.staffId === old.measureNumber.staffId);
      const current = staff ? staff.measures[old.measureNumber.measureIndex] : undefined;
      if (!current || current === old) {
        return;
      }
      replaced = true;
      layoutFields.forEach((field) => {
        (current.svg as any)[field] = (old.svg as any)[field];
      });
      const box = old.svg.logicalBox;
      current.svg.logicalBox = { x: box.x, y: box.y, width: box.width, height: box.height };
      if (old.svg.tabStaveBox) {
        const tab = old.svg.tabStaveBox;
        current.svg.tabStaveBox = { x: tab.x, y: tab.y, width: tab.width, height: tab.height };
      }
      current.measureNumber.systemIndex = old.measureNumber.systemIndex;
      current.canceledKeySignature = old.canceledKeySignature;
      column[ix] = current;
    });
  });
  return replaced;
}
