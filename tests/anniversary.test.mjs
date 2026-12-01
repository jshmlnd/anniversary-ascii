import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GREETING, PINK_LILY_PALETTES, LILY_DEFS, PHOTOS, NOTE_PARTS, NOTE_HIGHLIGHTS } from "../src/data/greeting.ts";
import { clamp, smooth, stemPoint, swayX, buildPetal, computeGridLayout, computeReelStripPlan } from "../src/lib/bouquetMath.ts";

test("GREETING contains exact personal copy for Steffi and Dodong", () => {
  assert.equal(GREETING.recipient, "Steffi");
  assert.equal(GREETING.title, "Happy 1st Anniversary, Steffi");
  assert.match(GREETING.note, /At kahit madalas na tayong 'di magkasunduan, Ikaw pa rin ang uuwian/);
  assert.match(GREETING.note, /Love na love ikaw lagi ni dodong/);
  assert.equal(GREETING.signature, "— Dodong");
});

test("All 13 lilies use only Pink Lily palettes", () => {
  assert.equal(LILY_DEFS.length, 13);
  const allowed = new Set(["stargazer", "blush", "rose", "softPink", "coralPink", "creamPink", "magenta", "raspberry"]);
  for (const [, , , key] of LILY_DEFS) {
    assert.ok(allowed.has(key), `Unexpected lily palette: ${key}`);
    assert.equal(PINK_LILY_PALETTES[key].c.length, 3);
  }
});

test("Bouquet 3D math helpers compute bounded curves and 17-sample petals", () => {
  assert.equal(clamp(1.5, 0, 1), 1);
  assert.equal(smooth(0.5), 0.5);
  assert.deepEqual(stemPoint({ bx: 0, by: 0, cx: 50, cy: -200, x: 100, y: -400 }, 1), [100, -400]);
  assert.equal(swayX(-500, 1.0), 0); // no wind before t=2.9s
  assert.notEqual(swayX(-500, 5.0), 0); // wind active after bloom
  const pt = buildPetal([0, 0, 1], [1, 0, 0], [0, 1, 0], 0, 200, 50, 0.8, 2.4, 0.12, 0.02, 0.3);
  assert.equal(pt.ctr.length, 17);
  assert.equal(pt.at(8, 0).length, 3);
});

test("note splits into four screens without changing a character", () => {
  assert.equal(NOTE_PARTS.length, 4);
  assert.equal(NOTE_PARTS.join(" "), GREETING.note);
  assert.equal(NOTE_PARTS[0], "Happy 1st anniversary baby!");
  assert.equal(NOTE_HIGHLIGHTS.length, 4);
  NOTE_HIGHLIGHTS.forEach((h, i) => assert.ok(NOTE_PARTS[i].includes(h), h));
});

test("music and every listed photo exist with exact filenames", () => {
  assert.ok(fs.statSync("public/music.mp3").size > 100_000);
  const files = fs.readdirSync("public/photos"); // exact case, unlike existsSync on Windows
  assert.equal(PHOTOS.length, 10);
  for (const { src } of PHOTOS) assert.ok(files.includes(src.replace("/photos/", "")), src);
});

test("computeGridLayout clamps 0x0 dimensions and computes positive ASCII cell grid", () => {
  const zero = computeGridLayout(0, 0, 1, 0);
  assert.ok(zero.W >= 1 && zero.H >= 1);
  assert.ok(zero.cols >= 1 && zero.rows >= 1);

  const hd = computeGridLayout(1280, 800, 1.5, 0);
  assert.ok(hd.cw >= 3 && hd.ch >= 5);
  assert.ok(hd.cols > 50 && hd.rows > 50);
});

test("computeReelStripPlan tiles photo plates across target span and handles empty/partial lists", () => {
  assert.deepEqual(computeReelStripPlan([], 100, 1000, 16), { items: [], totalSpan: 0 });
  const plan = computeReelStripPlan([1.5, 0.8, 1.2], 100, 800, 16, 0.6, 2.0);
  assert.ok(plan.items.length >= 3);
  assert.ok(plan.totalSpan >= 800);
  for (const item of plan.items) {
    assert.ok(item.width >= 60 && item.width <= 200);
  }
});

test("App entry files exist and wire AsciiBouquet, ReelGallery, and music.mp3", () => {
  const appSrc = fs.readFileSync("src/App.tsx", "utf8");
  assert.match(appSrc, /AsciiBouquet/);
  assert.match(appSrc, /ReelGallery/);
  assert.match(appSrc, /\/music\.mp3/);
  assert.match(appSrc, /GREETING/);
});



