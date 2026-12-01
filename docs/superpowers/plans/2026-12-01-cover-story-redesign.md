# Cover Story Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the anniversary greeting into a vertical "cover story": twelve-star cover, lily bloom, note, full-screen photos, closing page, over a Stardust particle sky.

**Architecture:** One fixed particles layer behind one native scroll-snap column of full-height screens. `App.tsx` owns audio and the screens; `AsciiBouquet` decides for itself when to animate; story text and photo list stay in `src/data/greeting.ts`.

**Tech Stack:** Vite, React 19, TypeScript, plain CSS, WebGL. No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-01-cover-story-redesign-design.md`

## Global Constraints

- No new runtime dependencies; no Google Fonts requests.
- `GREETING.note` is not edited, not by one character.
- Particles: `particleColors={["#ec4899","#f43f5e","#ef4444"]} particleCount={420} particleSpread={10} speed={0.1} particleBaseSize={120} sizeRandomness={1} glow={0.9} twinkle={0.7} shape="sparkle" hoverEffect="parallax" moveParticlesOnHover clickBurst intro`.
- Type: Pearlington for her name, captions and closing line; Georgia for everything else. Background `#0b0710`, warm white text, pink highlight.
- None of: frosted-glass cards, pink text glow, blurred pill buttons, wide-spaced uppercase monospace labels, italic Cormorant serif, radial gradient backdrops.
- Phone portrait first, desktop works, safe areas respected, reduced motion respected.
- Do not `git add public/photos` unless Dodong says so. Never `git add -A`. Leave `.claude/` and `.gemini/` alone.

## Review Focus

- Short or sideways screens (375×560, 812×375): the longest note part, the vertical name and the stars stay fully visible.
- A swipe that starts on the bouquet scrolls the story and does not replay the bloom.
- Music blocked or failing: she can still open and swipe; the sound button reads "tap for music".
- Photo filenames mix `.jpg`, `.jpeg`, `.png`: each listed name matches the file exactly, including case (a Linux host is case-sensitive).
- Rotating or resizing mid-story: she stays on the same screen and the photo fit updates.

---

### Task 1: Stardust sky behind the current app

**Files:**
- Create: `src/components/Particles.tsx`, `src/components/Particles.css`
- Modify: `src/App.tsx`, `src/App.css`, `src/components/AsciiBouquet.tsx`

**Interfaces:**
- Produces: default export `Particles` (props as listed in Global Constraints), rendered once as the first child of `.anniversary-app` inside `<div className="sky">` (fixed, `inset: 0`, behind all screens).

- [ ] **Step 1: Checkpoint Dodong's uncommitted work** so the rewrite cannot lose it.

```bash
git add index.html src/App.tsx src/App.css public/font docs/superpowers/plans/2026-12-01-cover-story-redesign.md
git commit -m "chore: checkpoint font and copy tweaks before redesign"
```

- [ ] **Step 2: Copy React Bits `Particles`** into the two new files, from the Code tab (TS, CSS variant) of `https://reactbits.dev/c/backgrounds/particles`. Copy verbatim; keep its header comments if any.
- [ ] **Step 3: Make the bouquet see-through** in `AsciiBouquet.tsx`:
  - delete the `stars` array, its setup in `updateLayout`, and its drawing loop in `paintScene`;
  - `makeGL`: `alpha: true`; the empty-cell branch returns `vec4(glow, max(glow.r, max(glow.g, glow.b)))` (premultiplied). Lit cells stay alpha 1.
  - `make2D`: delete the `destination-over` black fill.
  - Keep the internal `scene` canvas black.
- [ ] **Step 4: Wire the sky** in `App.tsx`. In `App.css` remove the black canvas background, the `.stage-bouquet::before` glow and `bouquet-light` keyframes, and the `.stage-gallery` gradient; set `--bg: #0b0710`.
- [ ] **Step 5: Verify.** Run `npx tsc --noEmit` and `npm run build` (both succeed). In the dev server: sparkles show behind the opening screen, the lilies and the gallery; no black rectangle around the bouquet; no console errors.
- [ ] **Step 6: Commit** the four files: `feat: add stardust particle sky`.

### Task 2: Story data

**Files:**
- Modify: `src/data/greeting.ts`, `src/App.tsx`
- Test: `tests/anniversary.test.mjs`

**Interfaces:**
- Produces:
  - `NOTE_PARTS: string[]` = `GREETING.note.split(/(?<=[!.]) (?=I love|Like|Love)/)`
  - `NOTE_HIGHLIGHTS: string[]` = `["anniversary baby", "always choosing", "I will always choose you", "never get tired"]`
  - `PHOTOS: { src: string; caption?: string }[]`, `photo-1` … `photo-10` in order: `.jpg` for 1–3, `.png` for 4, `.jpeg` for 5–10; no captions yet
  - `GREETING.coverLine = "issue one · tap to open"`, `GREETING.closing = "Madam baby & Dodong"`, `GREETING.again = "read it again"`

- [ ] **Step 1: Write the failing tests.** Replace the placeholder-photo test and add the note test.

```js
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
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, `NOTE_PARTS` is not exported.
- [ ] **Step 3: Implement** the exports above. In `App.tsx` pass `PHOTOS.map((p) => p.src)` to `ReelGallery` (removed in Task 3).
- [ ] **Step 4: Run** `npm test` and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** the three files: `feat: add story data and real photo list`.

### Task 3: The cover story

**Files:**
- Modify: `src/App.tsx`, `src/App.css`, `src/components/AsciiBouquet.tsx`, `src/data/greeting.ts`, `src/lib/bouquetMath.ts`, `index.html`
- Delete: `src/components/ReelGallery.tsx`
- Test: `tests/anniversary.test.mjs`

**Interfaces:**
- Consumes: `Particles` and `.sky` (Task 1); `NOTE_PARTS`, `NOTE_HIGHLIGHTS`, `PHOTOS`, `GREETING.coverLine/closing/again` (Task 2).
- Produces: `AsciiBouquet({ run }: { run: number })`; a change of `run` restarts the bloom the next time it is visible.

- [ ] **Step 1: Update tests** first: drop the `computeReelStripPlan` test and import; in the App wiring test assert `Particles`, `AsciiBouquet`, `/music.mp3`, `NOTE_PARTS`, `PHOTOS`, and assert `ReelGallery` is absent. Run `npm test`; expected FAIL.
- [ ] **Step 2: `AsciiBouquet`.**
  - Props become `{ run }`; remove `started`, `onBloomComplete`, `className`.
  - An `IntersectionObserver` on its own canvas (thresholds `0` and `0.6`): the bloom's start time is set the first time it is 60% visible; the frame loop is cancelled when not intersecting and resumed on return (no replay).
  - Replay on `click` and Enter/Space, not `pointerdown` (a swipe fires `pointerdown`).
  - Reduced motion: one full-bloom frame when visible.
  - It must not replace its canvas or GL context on replay.
- [ ] **Step 3: `App.tsx`.** Keep the existing audio logic (`playMusic`, sound toggle, `soundState`, visibility pause). Replace the markup with `.sky`, then a `.story` scroller (`tabIndex={0}`) of `.screen` sections:
  1. Cover: a `<button>` with the vertical name, twelve stars and `coverLine`. Click: if not yet opened, set `opened` and start music from the beginning; always scroll to screen 2 and focus the scroller.
  2. Bloom: her name behind `<AsciiBouquet run={run} />`.
  3. Four note screens from `NOTE_PARTS`, the matching `NOTE_HIGHLIGHTS` substring wrapped in `<em>`; `signature` on the last.
  4. One screen per photo: `<img loading="lazy">`, `alt` = caption or `Photo N of Steffi and Dodong`, `onLoad` sets `data-orient` to `portrait` or `landscape` from natural size; caption if present.
  5. Closing: `closing` and an `again` button (increments `run`, scrolls to cover).

  Screens 2–5 render only once `opened`, so nothing is reachable before the first tap; the scroll to screen 2 happens in an effect after they mount.
- [ ] **Step 4: `App.css`** rewrite.
  - `.story`: fixed, `overflow-y: auto`, `scroll-snap-type: y mandatory`; `.screen`: full height, `scroll-snap-align: start`, `scroll-snap-stop: always`.
  - `scroll-behavior: smooth` only inside `prefers-reduced-motion: no-preference`.
  - Stars: arch at angle `π·(1 − i/11)`, fade in with delay `300 + i·180` ms, twelfth larger; reduced motion shows them lit.
  - Type sizes scale with the smaller of width and height (`vmin`) so short screens fit.
  - Photos: `object-fit: contain` by default; `cover` when `data-orient` matches the screen's `orientation` media query.
  - Bouquet canvas: no `position: fixed`, no `touch-action: none`.
  - Visible `:focus-visible` outline on buttons and the scroller. Small mute button in a corner, safe-area inset.
- [ ] **Step 5: Remove** `ReelGallery.tsx`, `computeReelStripPlan`, `ctaGallery`, `ctaBack`; in `index.html` remove all Google Fonts links and set `theme-color` to `#0b0710`.
- [ ] **Step 6: Run** `npm test`, `npx tsc --noEmit`, `npm run build`. Expected: all pass.
- [ ] **Step 7: Verify in the browser** at 375×812, 375×560, 812×375 and 1280×800, one screenshot per screen type at 375×812:
  - before the tap, wheel and swipe do nothing;
  - tap → music, screen 2, bloom runs; arrows and wheel move one screen at a time;
  - swiping from the bouquet scrolls without replaying; tapping it replays;
  - longest note part, name and stars are not clipped at any size;
  - resizing on a note screen and a photo screen keeps the same screen;
  - with `HTMLMediaElement.prototype.play` stubbed to reject, the story still works and the button reads "tap for music";
  - "read it again" returns to the cover, the song keeps playing, the bloom replays;
  - no console errors, no request to `fonts.googleapis.com`.
- [ ] **Step 8: Commit** the changed and deleted files: `feat: redesign as cover story`.
