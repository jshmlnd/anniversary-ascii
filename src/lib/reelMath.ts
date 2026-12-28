// Where every photo of the reel is. The shader in ReelGallery draws with the same formulas, so a tap finds what is seen.
import { clamp } from "./bouquetMath.ts";

export const GAP = 0.09; // between two photos, in row heights
export const TAPER = 0.1; // how much smaller the outermost rows are
export const MAX_ROWS = 9; // as in the shader

/** Sizes in CSS px, angles in radians. */
export interface ReelLayout {
  width: number;
  height: number;
  rows: number;
  rowHeight: number;
  pitch: number;
  lean: number;
  arch: number;
}

/** The photos of one kind of row, side by side, in row heights. */
export interface ReelLine {
  cards: { index: number; left: number; width: number }[];
  span: number;
}

/** A photo on screen: its middle from the middle of the reel, y down, and turned clockwise by `angle`. */
export interface ReelCard {
  index: number;
  row: number;
  /** its middle along the strip, in px of an untapered row */
  strip: number;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
}

export function layoutReel(width: number, height: number): ReelLayout {
  const rowHeight = clamp(height / (width < 700 ? 4.6 : 3.4), 110, 360);
  const pitch = rowHeight * (1 + GAP * 1.2);
  const lean = (7 * Math.PI) / 180;
  const needed = Math.ceil((height * Math.cos(lean) + width * Math.sin(lean)) / pitch);
  return { width, height, rowHeight, pitch, lean, arch: width * 0.07, rows: Math.min(MAX_ROWS, needed + 1 - (needed % 2)) }; // odd: one row runs through the middle
}

/** Deals the photos over two lines that take turns, so neighbouring rows never show the same one. `null` is a photo that failed to load. */
export function planLines(aspects: (number | null)[]): ReelLine[] {
  const there = aspects.flatMap((aspect, index) => (aspect ? [{ index, width: clamp(aspect, 0.65, 1) }] : [])); // wide ones are cropped, or two of them fill a row
  const lines = there.length < 6 ? [there] : [there.filter((_, i) => i % 2 === 0), there.filter((_, i) => i % 2 === 1)];
  return lines
    .filter((line) => line.length)
    .map((line) => {
      let span = 0;
      const cards = line.map((card) => {
        const left = span;
        span += card.width + GAP;
        return { ...card, left };
      });
      return { cards, span };
    });
}

const shrinkOf = (l: ReelLayout, row: number) => {
  const middle = (l.rows - 1) / 2;
  return 1 - (TAPER * Math.abs(row - middle)) / Math.max(1, middle);
};

/** Which row runs through a point given from the middle, y down. */
export function rowAt(l: ReelLayout, x: number, y: number): number {
  const c = Math.cos(l.lean), s = Math.sin(l.lean);
  const along = x * c + y * s, up = x * s - y * c;
  const f = along / l.width;
  return clamp(Math.round((l.rows - 1) / 2 - (up + f * f * l.arch) / l.pitch), 0, l.rows - 1);
}

/** How far a row's strip moves, in untapered px, when a point on it moves by 1 px. */
export const dragScale = (l: ReelLayout, row: number) => 1 / (shrinkOf(l, row) * Math.cos(l.lean));

/** Every photo that is at least partly on screen. `shifts` is how far each row's strip has moved, in untapered px. */
export function visibleCards(l: ReelLayout, lines: ReelLine[], shifts: number[]): ReelCard[] {
  if (!lines.length) return [];
  const c = Math.cos(l.lean), s = Math.sin(l.lean), out: ReelCard[] = [];
  for (let row = 0; row < l.rows; row++) {
    const line = lines[row % lines.length], shrink = shrinkOf(l, row);
    const span = line.span * l.rowHeight, reach = (0.5 * (l.width * c + l.height * s)) / shrink;
    for (const card of line.cards) {
      const width = card.width * l.rowHeight, strip = card.left * l.rowHeight + width / 2;
      const lowest = -reach - width / 2;
      let u = strip - shifts[row];
      u += Math.ceil((lowest - u) / span) * span;
      for (; u < reach + width / 2; u += span) {
        const along = u * shrink, f = along / l.width;
        const up = ((l.rows - 1) / 2 - row) * l.pitch - f * f * l.arch;
        const x = along * c + up * s, y = along * s - up * c;
        if (Math.abs(x) > (l.width + width) / 2 || Math.abs(y) > (l.height + l.rowHeight) / 2) continue;
        out.push({ index: card.index, row, strip, x, y, width: width * shrink, height: l.rowHeight * shrink, angle: l.lean + Math.atan((2 * f * l.arch) / l.width) });
      }
    }
  }
  return out;
}

/** The photo at a point given from the middle, y down. In a gap it is the nearest one: a thumb is wider than the gaps. */
export function cardAt(cards: ReelCard[], x: number, y: number): ReelCard | null {
  let best: ReelCard | null = null, least = Infinity;
  for (const card of cards) {
    const dx = x - card.x, dy = y - card.y, c = Math.cos(card.angle), s = Math.sin(card.angle);
    const beside = Math.max(0, Math.abs(dx * c + dy * s) - card.width / 2), above = Math.max(0, Math.abs(dy * c - dx * s) - card.height / 2);
    const off = Math.hypot(beside, above);
    if (off < least) [best, least] = [card, off];
  }
  return best;
}
