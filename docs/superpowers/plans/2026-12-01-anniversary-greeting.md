# 1st Anniversary Greeting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 3-stage React anniversary web experience for Steffi featuring a 3D Pink Lily ASCII bouquet, a personal anniversary greeting from Dodong set to *"Libu-Libong Buwan (Uuwian)"*, and an interactive React Bits Pro WebGL Reel Gallery of their photos.

**Architecture:** A lightweight Vite + React + TypeScript single-page app with zero third-party runtime UI or 3D libraries. `AsciiBouquet.tsx` renders 13 3D six-petal pink lilies onto an offscreen 2D canvas and passes them through a WebGL ASCII glyph-atlas shader (with 2D fallback); `ReelGallery.tsx` packs couple photos into a horizontal rounded-plate texture strip and renders tilted, arched scrolling reels with a cursor color spotlight on a native WebGL `<canvas>`; `App.tsx` coordinates the opening audio gate, the timed greeting overlay, and crossfades between the bouquet and gallery.

**Tech Stack:** React 19, TypeScript, Vite, raw WebGL / HTML5 Canvas 2D, Node.js built-in test runner (`node --test`), `yt-dlp` (for local MP3 extraction).

**Spec:** `docs/superpowers/specs/2026-12-01-anniversary-greeting-design.md`

## Global Constraints

- Zero runtime dependencies beyond `react` and `react-dom` (no `three`, `@react-three/fiber`, or icon libraries).
- Exact greeting copy in `src/data/greeting.ts`:
  - `recipient`: `"Steffi"`
  - `title`: `"Happy 1st Anniversary, Steffi"`
  - `note`: `"Happy 1st anniversary baby! I love you so much, thank you for always choosing to stay. Like what the music says \"At kahit madalas na tayong 'di magkasunduan, Ikaw pa rin ang uuwian\", I will always choose you no matter the situation. Love na love ikaw lagi ni dodong, I love you, I will never get tired of telling you how much I love you."`
  - `signature`: `"— Dodong"`
- All 13 blooming lilies must use the Pink Lily palettes (`stargazer`, `blush`, `rose`, `softPink`, `coralPink`, `creamPink`, `magenta`, `raspberry`), never yellow/tan/red/oxblood.
- Bouquet stays in full bloom swaying in the breeze after `GROW_END = 3.3s` (no 11-second auto-wipe loop while reading the note; clicking/tapping the bouquet canvas replays the bloom).
- Music (`public/music.mp3`, extracted from `https://www.youtube.com/watch?v=8lbRDzhjqeM`) starts on the initial gate tap and continues uninterrupted when switching between the Bouquet and the Reel Gallery.
- Respect `prefers-reduced-motion: reduce` in both `AsciiBouquet` and `ReelGallery`.

## Review Focus

- **Missing or slow-loading photo in `public/photos/`:** If one photo URL fails to load (`onerror`), `ReelGallery` must still build the texture atlas from the remaining loaded photos instead of hanging on a blank canvas.
- **Audio autoplay rejection or missing audio file:** If `audio.play()` rejects or errors, the gate must still open and start the bouquet bloom immediately so Steffi is never stuck on the opening screen.
- **WebGL context unavailable:** `AsciiBouquet` must fall back cleanly to its 2D canvas renderer when `canvas.getContext("webgl")` returns `null`.
- **Zero-dimension canvas on initial mount/hidden tab:** Both `AsciiBouquet` and `ReelGallery` must clamp canvas width/height to at least `1px` so WebGL texture allocation never throws on `0×0` dimensions.
- **Rapid stage switching (`Bouquet` ↔ `Gallery`):** Switching views must cancel/clean up animation frames cleanly without leaking WebGL contexts or restarting the `<audio>` element.

---

## File Map

- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore` — Vite + React + TypeScript project setup.
- `public/music.mp3` — Local audio track extracted from `https://www.youtube.com/watch?v=8lbRDzhjqeM` via `yt-dlp`.
- `public/photos/photo-1.svg` … `public/photos/photo-10.svg` — 10 romantic placeholder cards so the gallery works immediately out of the box until real photos are dropped into `public/photos/`.
- `src/data/greeting.ts` — Exports `GREETING` copy constants, `PINK_LILY_PALETTES`, and `PHOTOS` array.
- `src/lib/bouquetMath.ts` — Pure 3D vector, stem curve, wind sway, and 6-tepal lily geometry helpers (`clamp`, `lerp`, `smooth`, `easeOut`, `easeInOut`, `stemPoint`, `swayX`, `buildPetal`) testable in Node.
- `src/components/AsciiBouquet.tsx` — Full-screen canvas component rendering the 13 3D Pink Lilies + 2 buds in colored ASCII via WebGL (with 2D fallback).
- `src/components/ReelGallery.tsx` — React Bits Pro `ReelGallery` WebGL shader component with offscreen rounded-plate strip builder, drag/wheel/keyboard inertia, and cursor color spotlight.
- `src/App.tsx`, `src/App.css`, `src/main.tsx` — 3-stage UI flow (`Gate` → `Bouquet + Greeting` ↔ `ReelGallery`) and persistent audio controller.
- `tests/anniversary.test.mjs` — Node test suite (`node --test`) verifying greeting copy, Pink Lily palettes, 3D lily math, atlas resilient loading logic, and asset existence.

---

### Task 1: Project Scaffolding, Greeting Data, Assets & Pure Bouquet Math

**Files:**
- Create: `.gitignore`
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/data/greeting.ts`
- Create: `src/lib/bouquetMath.ts`
- Create: `public/music.mp3` (via `yt-dlp`)
- Create: `public/photos/photo-1.svg` … `public/photos/photo-10.svg`
- Test: `tests/anniversary.test.mjs`

**Interfaces:**
- Produces:
  - `src/data/greeting.ts`:
    - `GREETING`: `{ recipient: string; title: string; note: string; signature: string; ctaGallery: string; ctaBack: string }`
    - `PINK_LILY_PALETTES`: `Record<"stargazer" | "blush" | "rose" | "softPink" | "coralPink" | "creamPink" | "magenta" | "raspberry" | "budgreen" | "budpink", { c: [string, string, string]; an: string; fk: string | null; rays?: boolean; longStamens?: boolean }>`
    - `LILY_DEFS`: `Array<[number, number, number, keyof typeof PINK_LILY_PALETTES, [number, number, number], number, number]>` (13 lilies)
    - `PHOTOS`: `string[]` (10 paths `/photos/photo-1.svg` … `/photos/photo-10.svg`)
  - `src/lib/bouquetMath.ts`:
    - `clamp(v: number, a?: number, b?: number): number`
    - `lerp(a: number, b: number, t: number): number`
    - `smooth(t: number): number`
    - `easeOut(t: number): number`
    - `easeInOut(t: number): number`
    - `mulberry(seed: number): () => number`
    - `stemPoint(st: { bx: number; by: number; cx: number; cy: number; x: number; y: number }, u: number): [number, number]`
    - `swayX(y: number, t: number): number`
    - `buildPetal(A: number[], U: number[], V: number[], phi: number, L: number, hwMax: number, thB: number, thT: number, cup: number, twist: number, fold: number): { ctr: number[][]; hws: number[]; nrm: number[][]; T: number[]; at: (i: number, v: number) => number[]; cup: number; fold: number; z: number; nMid: number[] }`

- [ ] **Step 1: Initialize git repo, scaffold `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, and install dependencies**

Create `.gitignore` ignoring `node_modules/`, `dist/`, and `.superpowers/`. Create `package.json` with `"type": "module"`, scripts `"dev": "vite"`, `"build": "vite build"`, `"test": "node --experimental-strip-types --test tests/anniversary.test.mjs"`, dependencies `react` and `react-dom`, and devDependencies `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`. Include Google Font `Cormorant Garamond:ital,wght@0,500;1,500;1,600` in `index.html`. Run `git init` and `npm install`.

- [ ] **Step 2: Write the failing test in `tests/anniversary.test.mjs`**

```js
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { GREETING, PINK_LILY_PALETTES, LILY_DEFS, PHOTOS } from "../src/data/greeting.ts";
import { clamp, smooth, stemPoint, swayX, buildPetal } from "../src/lib/bouquetMath.ts";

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

test("Local music.mp3 and 10 placeholder photos exist in public/", () => {
  assert.ok(fs.existsSync("public/music.mp3"), "public/music.mp3 must exist");
  assert.ok(fs.statSync("public/music.mp3").size > 100_000, "public/music.mp3 must not be empty");
  assert.equal(PHOTOS.length, 10);
  for (const p of PHOTOS) {
    assert.ok(fs.existsSync(`public${p}`), `Missing public${p}`);
  }
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `../src/data/greeting.ts`.

- [ ] **Step 4: Implement `src/data/greeting.ts`, `src/lib/bouquetMath.ts`, download `public/music.mp3`, and generate `public/photos/photo-1.svg` … `photo-10.svg`**

- In `src/data/greeting.ts`, define `GREETING`, `PINK_LILY_PALETTES` (exact hex triples from Spec §5.2), `LILY_DEFS` (13 lilies using the 3D positions/orientations from the reference mapped to the 8 pink lily keys), and `PHOTOS` (`/photos/photo-1.svg` … `/photos/photo-10.svg`).
- In `src/lib/bouquetMath.ts`, implement the 3D vector helpers (`add`, `mul`, `dot`, `cross`, `norm`, `mix3`, `frame3`, `rotTo`), `clamp`, `lerp`, `smooth`, `easeOut`, `easeInOut`, `mulberry`, `stemPoint`, `stemAngle`, `swayX`, `flutter`, `mixHex`, and `buildPetal`.
- Extract `public/music.mp3` using `yt-dlp --no-playlist -x --audio-format mp3 -o "public/music.mp3" "https://www.youtube.com/watch?v=8lbRDzhjqeM"`.
- Create `public/photos/photo-1.svg` … `public/photos/photo-10.svg` (10 warm gradient/illustrated couple memory placeholder SVGs with `width="600" height="420"` so `Image.naturalWidth/naturalHeight` is valid when drawn to canvas).

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS (4 tests passing).

- [ ] **Step 6: Commit**

```bash
git add .gitignore package.json package-lock.json tsconfig.json vite.config.ts index.html src/data/greeting.ts src/lib/bouquetMath.ts public/ tests/anniversary.test.mjs
git commit -m "feat: scaffold project, greeting data, 3D lily math, and audio/photo assets"
```

---

### Task 2: 3D Pink Lily ASCII Bouquet Component (`src/components/AsciiBouquet.tsx`)

**Files:**
- Create: `src/components/AsciiBouquet.tsx`
- Modify: `tests/anniversary.test.mjs`

**Interfaces:**
- Consumes: `PINK_LILY_PALETTES`, `LILY_DEFS` from `src/data/greeting.ts`; math helpers from `src/lib/bouquetMath.ts`.
- Produces:
  - `export interface AsciiBouquetProps { started: boolean; onBloomComplete?: () => void; className?: string }`
  - `export function computeGridLayout(width: number, height: number, dpr: number, qualityDrop?: number): { W: number; H: number; cw: number; ch: number; cols: number; rows: number; S: number; ox: number; oy: number; bottom: number }`
  - `export default function AsciiBouquet(props: AsciiBouquetProps): JSX.Element`

- [ ] **Step 1: Add failing test for `computeGridLayout` (including zero-dimension clamping) in `tests/anniversary.test.mjs`**

```js
import { computeGridLayout } from "../src/components/AsciiBouquet.tsx";

test("computeGridLayout clamps 0x0 dimensions and computes positive ASCII cell grid", () => {
  const zero = computeGridLayout(0, 0, 1, 0);
  assert.ok(zero.W >= 1 && zero.H >= 1);
  assert.ok(zero.cols >= 1 && zero.rows >= 1);

  const hd = computeGridLayout(1280, 800, 1.5, 0);
  assert.ok(hd.cw >= 3 && hd.ch >= 5);
  assert.ok(hd.cols > 50 && hd.rows > 50);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `../src/components/AsciiBouquet.tsx`.

- [ ] **Step 3: Implement `src/components/AsciiBouquet.tsx`**

Implement:
- `computeGridLayout(width, height, dpr, qualityDrop = 0)` clamping `W` and `H` to `Math.max(1, ...)`.
- Offscreen 2D `scene` canvas drawing twinkling stars, 15 fanned green stems (`drawStem`), 12 asymmetric base lance leaves (`drawBaseLeaf`), 2 closed top buds (`budgreen` and `budpink`), and 13 3D six-petal Pink Lilies (`drawLily` / `drawLily3` / `drawPetal3` with folded-band lighting, veins, midrib, freckles, throat rays, 6 curved stamens, and pistil).
- Monospace character atlas (`LEVELS`: 10 density levels × 4 glyph variants) + WebGL ASCII fragment shader (radial glow, density lookup, per-cell brightness jitter) with automatic `make2D()` Canvas 2D fallback when WebGL is unavailable.
- Continuous sway after `GROW_END = 3.3s` (no auto-fade/reset loop); invokes `onBloomComplete?.()` once when `t >= 2.8s` (or immediately if `prefers-reduced-motion: reduce`); clicking/tapping the canvas or pressing `Enter`/`Space` resets `t0 = performance.now()` to replay the bloom.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (5 tests passing).

- [ ] **Step 5: Commit**

```bash
git add src/components/AsciiBouquet.tsx tests/anniversary.test.mjs
git commit -m "feat: add 3D Pink Lily WebGL/2D ASCII bouquet component"
```

---

### Task 3: React Bits Pro Reel Gallery Component (`src/components/ReelGallery.tsx`)

**Files:**
- Create: `src/components/ReelGallery.tsx`
- Modify: `tests/anniversary.test.mjs`

**Interfaces:**
- Consumes: `PHOTOS` from `src/data/greeting.ts`.
- Produces:
  - `export interface ReelGalleryProps { images?: string[]; rows?: number; rowHeight?: number; rowGap?: number; itemGap?: number; tilt?: number; arch?: number; speed?: number; speedVariance?: number; alternate?: boolean; autoScroll?: number; inertia?: number; damping?: number; radius?: number; grayscale?: number; focusRadius?: number; focusStrength?: number; fade?: number; dim?: number; taper?: number; brightness?: number; paused?: boolean; className?: string }`
  - `export function computeReelStripPlan(aspects: number[], rowHeight: number, targetSpan: number, itemGap: number, minAspect?: number, maxAspect?: number): { items: Array<{ index: number; width: number }>; totalSpan: number }`
  - `export default function ReelGallery(props: ReelGalleryProps): JSX.Element`

- [ ] **Step 1: Add failing test for `computeReelStripPlan` in `tests/anniversary.test.mjs`**

```js
import { computeReelStripPlan } from "../src/components/ReelGallery.tsx";

test("computeReelStripPlan tiles photo plates across target span and handles empty/partial lists", () => {
  assert.deepEqual(computeReelStripPlan([], 100, 1000, 16), { items: [], totalSpan: 0 });
  const plan = computeReelStripPlan([1.5, 0.8, 1.2], 100, 800, 16, 0.6, 2.0);
  assert.ok(plan.items.length >= 3);
  assert.ok(plan.totalSpan >= 800);
  for (const item of plan.items) {
    assert.ok(item.width >= 60 && item.width <= 200);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `../src/components/ReelGallery.tsx`.

- [ ] **Step 3: Implement `src/components/ReelGallery.tsx`**

Implement:
- `computeReelStripPlan` to calculate plate widths (`Math.round(rowHeight * clamp(aspect, minAspect, maxAspect))`) until `totalSpan >= targetSpan` and at least 3 plates are queued.
- Resilient image loader that resolves once all URLs finish (`onload` or `onerror`), keeping every image with `naturalWidth > 0`.
- Offscreen 2D `<canvas>` strip builder drawing rounded-rect clipped plates side-by-side and uploading to a WebGL texture (`uAtlas`, `REPEAT` on S, `CLAMP_TO_EDGE` on T, `LINEAR` filter).
- Raw WebGL `<canvas>` running the React Bits Pro `ReelGallery` vertex and fragment shaders (`uAtlas`, `uSize`, `uRows = 6`, `uPitch`, `uRowHeight = 110`, `uArch = 48`, `uPlaneWidth`, `uLean = 7°`, `uReach`, `uEdge`, `uAt`, `uSpeed = 1`, `uVariance = 0.55`, `uAlternate = 1`, `uDim = 0.35`, `uTaper = 0.12`, `uGray = 0.45`, `uBright = 1.05`, `uReveal`, `uFade = 0.12`, `uPointer`, `uFocusRadius = 220`, `uFocusStrength = 0.9`).
- Pointer drag (`setPointerCapture`), wheel scroll, and `ArrowLeft`/`ArrowRight` keyboard controls with inertia (`0.92`), damping (`0.1`), and `autoScroll = 26` (paused when `prefers-reduced-motion: reduce`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (6 tests passing).

- [ ] **Step 5: Commit**

```bash
git add src/components/ReelGallery.tsx tests/anniversary.test.mjs
git commit -m "feat: add WebGL ReelGallery component with spotlight and inertia"
```

---

### Task 4: 3-Stage Anniversary App Shell, Audio Controller & Build Verification

**Files:**
- Create: `src/App.tsx`
- Create: `src/App.css`
- Create: `src/main.tsx`
- Modify: `tests/anniversary.test.mjs`

**Interfaces:**
- Consumes: `GREETING`, `PHOTOS` from `src/data/greeting.ts`; `AsciiBouquet` from `src/components/AsciiBouquet.tsx`; `ReelGallery` from `src/components/ReelGallery.tsx`.
- Produces: Complete application mounted by `src/main.tsx` and production bundle in `dist/`.

- [ ] **Step 1: Add build & bundle verification test in `tests/anniversary.test.mjs`**

```js
test("App entry files exist and wire AsciiBouquet, ReelGallery, and music.mp3", () => {
  const appSrc = fs.readFileSync("src/App.tsx", "utf8");
  assert.match(appSrc, /AsciiBouquet/);
  assert.match(appSrc, /ReelGallery/);
  assert.match(appSrc, /\/music\.mp3/);
  assert.match(appSrc, /GREETING/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with `ENOENT: no such file or directory, open 'src/App.tsx'`.

- [ ] **Step 3: Implement `src/App.tsx`, `src/App.css`, and `src/main.tsx`**

In `src/App.tsx` and `src/App.css`:
- Render `<audio ref={audioRef} src="/music.mp3" loop preload="auto" />`.
- **Opening Gate (`!started`):** Centered button `"For Steffi"` + `"tap to open"`. On click, call `audioRef.current?.play().catch(() => {})`, set `started = true`, and show the bottom-right sound toggle pill (`Mute` / `Sound On`).
- **Stage 1 & 2 (`view === "bouquet"`):** Full-screen `<AsciiBouquet started={started} onBloomComplete={() => setGreetingVisible(true)} />` plus the top-centered greeting card (`#card.show` when `greetingVisible` is true) displaying `GREETING.title`, `GREETING.note`, `GREETING.signature`, and the interactive pill button `GREETING.ctaGallery` (`"Our Memories →"`) which switches `view` to `"gallery"`.
- **Stage 3 (`view === "gallery"`):** Smooth crossfade layer hosting `<ReelGallery images={PHOTOS} paused={view !== "gallery"} />`, top-left `"← Back to Bouquet"` pill button, top-center subtle caption `"Happy 1st Anniversary · Steffi & Dodong"`, and bottom hint `"Drag or scroll to explore our memories"`.
- Pause audio on `document.hidden` and resume on return if not muted.

- [ ] **Step 4: Run tests and production build to verify everything passes**

Run: `npm test && npm run build`
Expected: All 7 tests PASS and `vite build` succeeds with zero TypeScript or bundler errors.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/App.css src/main.tsx tests/anniversary.test.mjs
git commit -m "feat: wire 3-stage anniversary greeting flow, audio controller, and styles"
```
