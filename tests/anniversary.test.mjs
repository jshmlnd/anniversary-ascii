import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GREETING, PINK_LILY_PALETTES, LILY_DEFS, PHOTOS, NOTE_PARTS, NOTE_HIGHLIGHTS } from "../src/data/greeting.ts";
import { clamp, smooth, stemPoint, swayX, buildPetal, computeGridLayout } from "../src/lib/bouquetMath.ts";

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

test("App wires the sky, bouquet, song, note and photos", () => {
  const appSrc = fs.readFileSync("src/App.tsx", "utf8");
  for (const re of [/<Particles/, /<AsciiBouquet run=/, /"\/music\.mp3"/,/NOTE_PARTS/, /PHOTOS/]) assert.match(appSrc, re);
  assert.match(appSrc, /<ReelGallery images=\{REEL_IMAGES\}/);
  // the reel must not swallow the vertical wheel, or she cannot get past it
  const reel = fs.readFileSync("src/components/ReelGallery.tsx", "utf8");
  assert.match(reel, /Math\.abs\(e\.deltaX\) <= Math\.abs\(e\.deltaY\)\) return;/);
});

test("her name sits in front of the bouquet and lets taps through to it", () => {
  const css = fs.readFileSync("src/App.css", "utf8");
  const start = css.indexOf(".bloom-name {");
  const body = css.slice(start, css.indexOf("}", start));
  assert.match(body, /z-index: 1;/);
  assert.match(body, /pointer-events: none;/);
});

test("one sticky page number counts up out of the real total", () => {
  const app = fs.readFileSync("src/App.tsx", "utf8");
  // bloom, the note parts, one photo reel, closing
  assert.match(app, /const pageCount = NOTE_PARTS\.length \+ 3;/);
  assert.match(app, /onScroll=/);
  assert.equal(app.match(/className="page-number"/g)?.length, 1);
  const css = fs.readFileSync("src/App.css", "utf8");
  assert.match(css, /\.page-number \{\s*position: fixed;/);
  assert.doesNotMatch(css, /counter\(page\)/);
});

test("the bloom screen tells her to scroll up, without blocking taps", () => {
  assert.equal(GREETING.scrollHint, "scroll up for a surprise");
  assert.match(fs.readFileSync("src/App.tsx", "utf8"), /GREETING\.scrollHint/);
  const css = fs.readFileSync("src/App.css", "utf8");
  const start = css.indexOf(".scroll-hint {");
  const body = css.slice(start, css.indexOf("}", start));
  assert.ok(start >= 0, "no .scroll-hint rule");
  assert.match(body, /z-index: 1;/);
  assert.match(body, /pointer-events: none;/);
});

test("cover and bloom name size from the visible screen, so phone toolbars cannot push them off", () => {
  const css = fs.readFileSync("src/App.css", "utf8").replace(/\r\n/g, "\n");
  for (const selector of [".cover", ".stars", ".cover-name", ".bloom-name"]) {
    const start = css.indexOf(`\n${selector} {`);
    assert.ok(start >= 0, `no rule for ${selector}`);
    const body = css.slice(start, css.indexOf("}", start));
    for (const [, property, value] of body.matchAll(/^\s*([\w-]+):\s*([^;]*\dvh[^;]*);/gm)) {
      // the vh line stays as the fallback for old browsers; an svh line must follow it
      assert.ok(body.includes(`${property}: ${value.replace(/(\d)vh/g, "$1svh")};`), `${selector} ${property}`);
    }
  }
});
