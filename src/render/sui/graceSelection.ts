// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * How selected grace notes are shown.  One selected grace note has the note entry caret on it and
 * nothing else.  Several are outlined together, as several selected notes are.  The grace note
 * dialog is kept off the grace notes it is for.
 * Only a type is imported, so it can be tested without a DOM.
 * @module /render/sui/graceSelection
 */
import { SvgBox } from '../../smo/data/common';

/**
 * The smallest box that holds all the boxes.
 * @param boxes one that hasn't been drawn has none
 * @returns null when none of them has a box
 */
export function boxAround(boxes: (SvgBox | null | undefined)[]): SvgBox | null {
  const drawn = boxes.filter((box) => !!box) as SvgBox[];
  if (drawn.length < 1) {
    return null;
  }
  const x = Math.min(...drawn.map((box) => box.x));
  const y = Math.min(...drawn.map((box) => box.y));
  const right = Math.max(...drawn.map((box) => box.x + box.width));
  const bottom = Math.max(...drawn.map((box) => box.y + box.height));
  return { x, y, width: right - x, height: bottom - y };
}

/**
 * The box to draw around several selected grace notes.
 * @param boxes the boxes of the selected grace notes; one that hasn't been drawn has none
 * @returns the smallest box that holds them all, or null when fewer than two have a box
 */
export function severalGraceBox(boxes: (SvgBox | null | undefined)[]): SvgBox | null {
  return boxes.filter((box) => !!box).length < 2 ? null : boxAround(boxes);
}

/**
 * Where to put a dialog that lies over a part of the score that must stay in view: under it, or
 * above it when there is no room under it.  The dialog moves up or down only.  Everything is in
 * the same coordinates.
 * @param dialog the dialog where it is now
 * @param keep what must stay in view
 * @param top the top of the area the dialog may be in
 * @param bottom the bottom of that area
 * @param gap the space to leave between the dialog and `keep`
 * @returns the dialog's new top; null when it doesn't lie over `keep`, or when it fits neither
 * under nor above it
 */
export function topClearOf(dialog: SvgBox, keep: SvgBox, top: number, bottom: number, gap: number): number | null {
  const apart = dialog.x >= keep.x + keep.width || dialog.x + dialog.width <= keep.x ||
    dialog.y >= keep.y + keep.height || dialog.y + dialog.height <= keep.y;
  if (apart) {
    return null;
  }
  const under = keep.y + keep.height + gap;
  if (under + dialog.height <= bottom) {
    return under;
  }
  const above = keep.y - gap - dialog.height;
  return above >= top ? above : null;
}
