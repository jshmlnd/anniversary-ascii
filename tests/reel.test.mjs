import test from "node:test";
import assert from "node:assert/strict";
import { cardAt, layoutReel, planLines, rowAt, visibleCards } from "../src/lib/reelMath.ts";

const ASPECTS = [0.75, 0.75, 0.75, 0.56, 0.75, 0.75, 0.75, 0.75, 1.33, 1.33];
const still = (layout) => Array(layout.rows).fill(0);

test("rows cover the whole screen, tilted corners included", () => {
  for (const [w, h] of [[375, 812], [812, 375], [940, 889], [1280, 800], [2560, 1440]]) {
    const l = layoutReel(w, h);
    assert.ok(l.rows % 2 === 1 && l.rows <= 9, `${w}x${h}: ${l.rows} rows`);
    assert.ok(l.rows * l.pitch >= h * Math.cos(l.lean) + w * Math.sin(l.lean), `${w}x${h} leaves a gap`);
  }
});

test("neighbouring rows never share a photo, and a row shows none twice before all of its own", () => {
  const lines = planLines(ASPECTS);
  const [a, b] = lines.map((line) => line.cards.map((c) => c.index));
  assert.deepEqual([...a, ...b].sort((x, y) => x - y), ASPECTS.map((_, i) => i));
  assert.equal(new Set([...a, ...b]).size, ASPECTS.length);
});

test("photos that failed to load are left out and the others keep their number", () => {
  const lines = planLines([0.75, null, 0.75]);
  assert.deepEqual(lines.flatMap((l) => l.cards.map((c) => c.index)), [0, 2]);
  assert.deepEqual(planLines([null, null]), []);
});

test("a tap in the middle of any card finds that card, also far into the drift", () => {
  const lines = planLines(ASPECTS);
  for (const [w, h] of [[375, 812], [1280, 800]]) {
    const l = layoutReel(w, h);
    for (const shifts of [still(l), still(l).map((_, r) => 98765.4 * (r % 2 ? -1 : 1.1))]) {
      const cards = visibleCards(l, lines, shifts);
      assert.ok(cards.length >= 12, `${w}x${h}: only ${cards.length} cards`);
      for (const card of cards) {
        const hit = cardAt(cards, card.x, card.y);
        assert.equal(hit, card);
        assert.equal(rowAt(l, card.x, card.y), card.row);
      }
    }
  }
});

test("a thumb that lands in a gap still opens the nearest photo, anywhere on the screen", () => {
  const l = layoutReel(375, 812);
  const cards = visibleCards(l, planLines(ASPECTS), still(l));
  const c = cards.find((card) => card.row === (l.rows - 1) / 2);
  const beside = (far) => cardAt(cards, c.x + far * Math.cos(c.angle), c.y + far * Math.sin(c.angle));
  assert.equal(beside(c.width / 2 + 3), c);
  for (let x = -180; x <= 180; x += 9) for (let y = -390; y <= 390; y += 9) assert.ok(cardAt(cards, x, y), `nothing at ${x},${y}`);
});
