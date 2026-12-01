# 1st Anniversary Greeting for Steffi — Design Spec

## 1. Intent & Why

An interactive 1st-anniversary gift web app from **Dodong** for his partner **Steffi**. Instead of a static card, the experience unfolds in steps set to Kyle Raphael's *"Libu-Libong Buwan (Uuwian)"*:
1. **A 3D Pink Lily ASCII Bouquet** that grows from stems, swells into buds, blooms into 6-petal pink lilies, and sways in the breeze—rendered live as glowing colored ASCII characters on a starry night canvas.
2. **An Anniversary Greeting & Personal Note** that gently fades in above the swaying bouquet once the flowers open.
3. **An Interactive Reel Gallery** (modeled on React Bits Pro's `ReelGallery`) displaying tilted, arched horizontal reels of the couple's photos that drift and glide with inertia and light up in full color under her cursor or finger.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Build the 3D animated ASCII lily bouquet from scratch in React, customized so the bouquet features **Pink Lilies** (stargazer pink, blush pink, rose, coral-pink, raspberry, and cream-pink accents) with lush green stems and arching leaves.
- Unfold the experience in steps (`Gate` → `Bouquet` → `Greeting overlay above Bouquet` → `Reel Gallery`), with smooth transitions and a way to return from the gallery to the bouquet.
- Display the exact personal greeting for Steffi:
  - **Recipient / Title:** `Happy 1st Anniversary, Steffi`
  - **Personal Note:** `"Happy 1st anniversary baby! I love you so much, thank you for always choosing to stay. Like what the music says \"At kahit madalas na tayong 'di magkasunduan, Ikaw pa rin ang uuwian\", I will always choose you no matter the situation. Love na love ikaw lagi ni dodong, I love you, I will never get tired of telling you how much I love you."`
  - **Signature:** `— Dodong`
- Implement the React Bits Pro `ReelGallery` shader effect (tilted, arched, tapering horizontal photo strips with rounded corners, drag/wheel/keyboard inertia, and a cursor/touch color-restoring spotlight) directly on a native WebGL `<canvas>`.
- Bundle *"Libu-Libong Buwan (Uuwian)"* (`https://www.youtube.com/watch?v=8lbRDzhjqeM`) locally as `public/music.mp3` via `yt-dlp` so it starts reliably on the initial tap and plays continuously across all steps without ads or autoplay blocks.
- Make swapping in real couple photos effortless via a `public/photos/` directory and a simple list in `src/data/photos.ts`, seeded with initial placeholder images so the app works immediately out of the box.

### Non-Goals
- No backend server, database, or browser upload form.
- No multi-recipient link builder or QR code generator.

### Anti-Goals
- **No Three.js / `@react-three/fiber` bloat:** Do not add 600 KB of 3D libraries just to draw a single 2D fullscreen shader quad.
- **No YouTube iframe embed:** Avoid YouTube overlays, ads, or mobile autoplay failures.
- **No jarring cuts:** Moving between the bouquet+greeting and the photo gallery must not restart or interrupt the music.

---

## 3. Constraints

- **Stack:** Vite + React + TypeScript in `E:\GitHub\anniversary-greeting`.
- **Dependencies:** Minimal (`react`, `react-dom`, and devDependencies `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`). Zero runtime third-party UI or WebGL libraries.
- **Accessibility & Motion:** Respect `prefers-reduced-motion: reduce` (skip grow animation to full bloom in `AsciiBouquet`, pause auto-scroll in `ReelGallery`) and provide keyboard navigation (`Enter`/`Space` to open gate or replay bouquet, `ArrowLeft`/`ArrowRight` in `ReelGallery`).
- **Responsiveness:** Works cleanly on both mobile portrait screens and desktop monitors, respecting safe-area insets for floating controls.

---

## 4. Approaches Considered

### Approach 1: Vite + React with Direct WebGL `<canvas>` Components (Selected)
- Both `AsciiBouquet.tsx` and `ReelGallery.tsx` render using native HTML `<canvas>` and raw WebGL shaders (with a 2D canvas fallback for `AsciiBouquet`), and audio is served from `public/music.mp3` downloaded via `yt-dlp`.
- **Pros:** Zero external runtime dependencies beyond React, tiny bundle, instant startup, no React peer-dependency conflicts, and full control over the shaders and transitions.
- **Cons:** ~40 lines of raw WebGL setup in `ReelGallery.tsx`.

### Approach 2: Vite + React with `three` + `@react-three/fiber` for `ReelGallery` (Rejected)
- Uses `@react-three/fiber` and `three` to host the `ReelGallery` plane mesh and `ShaderMaterial`.
- **Pros:** Matches React Bits Pro's internal wrapper verbatim.
- **Cons:** Adds ~600 KB of Three.js dependencies and React version constraints to draw one flat fullscreen quad.

---

## 5. Architecture & Decided Behavior

### 5.1 Step Flow & State (`src/App.tsx`)
1. **Opening Gate (`started = false`):**
   - Full-screen dark overlay over the starry night canvas.
   - Displays *"For Steffi"* in italic serif (`Cormorant Garamond`, Georgia fallback) and *"tap to open"* pulsing softly below.
   - Clicking or pressing `Enter`/`Space` starts `<audio src="/music.mp3" loop>`, fades out the gate (`700ms`), and begins the bouquet growth timeline (`t = 0`).
2. **Step 1 — Blooming Pink Lily ASCII Bouquet (`view = "bouquet"`, `0s → 3.3s`):**
   - Full-bleed `<canvas>` running `AsciiBouquet`.
   - Over `0 → 3.3s`, 15 green stems fan up from the bottom edge, lance-shaped leaves unfurl, buds swell, and 13 3D six-petal Pink Lilies open, turn toward the viewer, and gently sway in a continuous breeze (no auto-reset loop that wipes out the bouquet while she is reading; clicking/tapping the bouquet canvas replays the bloom on demand).
3. **Step 2 — Anniversary Greeting Overlay (`view = "bouquet"`, reveals at `t >= 2.8s`):**
   - Fades in smoothly (`opacity` + `translateY`) at the top/upper-center of the screen above the swaying Pink Lily bouquet, with soft dark text-shadow / backdrop readability so both the note and the lilies remain clear:
     - Heading: `Happy 1st Anniversary, Steffi`
     - Body: `"Happy 1st anniversary baby! I love you so much, thank you for always choosing to stay. Like what the music says \"At kahit madalas na tayong 'di magkasunduan, Ikaw pa rin ang uuwian\", I will always choose you no matter the situation. Love na love ikaw lagi ni dodong, I love you, I will never get tired of telling you how much I love you."`
     - Footer: `— Dodong`
     - CTA Button: `Our Memories →` (switches `view` to `"gallery"`).
4. **Step 3 — Interactive Reel Gallery (`view = "gallery"`):**
   - Crossfades (`600ms`) into the full-screen `ReelGallery` component while the music continues uninterrupted.
   - Top-left floating pill button: `← Back to Bouquet` (switches `view` back to `"bouquet"`).
   - Subtle top header overlay (`pointer-events: none`): `Happy 1st Anniversary · Steffi & Dodong`.
5. **Persistent Sound Control:**
   - Bottom-right pill button (`Mute` / `Sound On`) visible once opened, plus `visibilitychange` handling that pauses audio when the tab is hidden and resumes when visible (if not muted).

### 5.2 Pink Lily ASCII Bouquet (`src/components/AsciiBouquet.tsx`)
- **Hidden 2D Scene Canvas + WebGL ASCII Shader Pass (with 2D fallback):**
  - Every frame draws twinkling background stars, 13 blooming 3D lilies + 2 closed top buds, curved stems with 3-tone shading, and arching base/stem leaves onto an offscreen 2D canvas (`SCN = 2` pixels per ASCII cell).
  - **Pink Lily Palettes (`PAL`):** Replaces the mixed yellow/tan/red palettes from the reference with rich Pink Lily varieties:
    - `stargazer`: `["#5c0632", "#d82b82", "#ff9ec8"]`, anther `"#f4b840"`, freckles `"#4a0424"`
    - `blush`: `["#6e2246", "#f08cae", "#ffe4ef"]`, anther `"#d97a2b"`, freckles `"#6b1d3e"`
    - `rose`: `["#520925", "#c91e63", "#ff7eb3"]`, anther `"#f6c444"`, freckles `"#3d0419"`
    - `softPink`: `["#7c3f58", "#f4a6c4", "#fff0f6"]`, anther `"#c86d28"`, freckles `"#692440"`
    - `coralPink`: `["#6b182b", "#e65c84", "#ffc2d4"]`, anther `"#f0b840"`, freckles `"#4d0c1d"`, `rays: true`
    - `creamPink`: `["#8c6270", "#f7d4e0", "#fff7fa"]`, anther `"#b05822"`, freckles `"#7a3b52"`
    - `magenta`: `["#4a0836", "#b81d8c", "#f27ce5"]`, anther `"#f5c048"`, freckles `"#380328"`, `longStamens: true`
    - `raspberry`: `["#3d051c", "#961447", "#e05a8e"]`, anther `"#ffd24c"`, freckles `"#2b0212"`, `longStamens: true`
    - Closed buds: `budgreen` and `budpink` (`["#2e5e22", "#a82258", "#e86496"]`).
  - **ASCII Atlas & Shader:**
    - 10 density levels × 4 glyph variants rendered into a monospace glyph atlas.
    - WebGL fragment shader samples the hidden scene, computes radial bloom glow, picks glyph density + variant with hash jitter, and outputs shimmering colored ASCII characters. Falls back to Canvas 2D composite rendering if WebGL is unavailable.

### 5.3 React Bits Pro Reel Gallery (`src/components/ReelGallery.tsx`)
- **Texture Strip Atlas:**
  - Loads image URLs from `src/data/photos.ts` (`HTMLImageElement` with `crossOrigin = "anonymous"` for remote URLs; local `/photos/*` paths need no CORS).
  - Draws the images side-by-side with rounded corners (`radius = 12px`) and horizontal spacing (`itemGap = 16px`) into an offscreen 2D `<canvas>` strip wide enough to tile seamlessly across the tilted plane.
  - Uploads the strip canvas to a WebGL texture (`uAtlas`) with `gl.REPEAT` on `TEXTURE_WRAP_S`, `gl.CLAMP_TO_EDGE` on `TEXTURE_WRAP_T`, `gl.LINEAR` filtering, and premultiplied alpha.
- **WebGL Shader Pass:**
  - Full-screen quad running the React Bits Pro `ReelGallery` fragment shader:
    - Rotates screen coordinates by `uLean` (`tilt = 7°`), curves rows vertically by parabolic `uArch` (`48px`), and divides into `uRows` (`6`) stacked reels with `uPitch = rowHeight + rowGap` and outer-row `uTaper` (`0.12`) and `uDim` (`0.35`).
    - Scrolls each row horizontally using `uAt * uSpeed * pace` (with per-row deterministic speed variance `uVariance = 0.55` and alternating row directions `uAlternate = 1.0`).
    - Applies partial desaturation at rest (`uGray = 0.45`) and restores full vivid color and `+28%` brightness inside a soft radial spotlight around the pointer/finger (`uPointer`, `uFocusRadius = 220`, `uFocusStrength = 0.9`).
    - Fades left and right edges smoothly (`uFade = 0.12`).
- **Interactions:**
  - Continuous gentle `autoScroll` (`26 px/s`), plus pointer drag (`pointerdown`/`pointermove`/`pointerup` with `setPointerCapture`), mouse wheel (`wheel`), and `ArrowLeft`/`ArrowRight` keys with smooth velocity inertia (`0.92`) and damping (`0.1`).
  - Also supports clicking/tapping a photo or a subtle caption/Instruction hint (`"Drag or scroll to explore our memories"`).

### 5.4 Photos & Audio Assets (`public/photos/`, `public/music.mp3`, `src/data/photos.ts`)
- `public/music.mp3`: Extracted from `https://www.youtube.com/watch?v=8lbRDzhjqeM` using `yt-dlp -x --audio-format mp3`.
- `public/photos/`: Directory where the user can drop their own `.jpg`/`.png`/`.webp` photos (`photo-1.jpg` ... `photo-10.jpg`).
- `src/data/photos.ts`: Exports the array of photo paths. To ensure the gallery works immediately before the user replaces files, we generate/include 10 warm, romantic placeholder images in `public/photos/` (`photo-1.svg` or `.jpg`) and document in a 3-line comment at the top of `src/data/photos.ts` how to swap in their own filenames.

---

## 6. What's Left to the Builder

- Exact CSS styling, responsive font clamp values, and glassmorphism polish on the greeting card and floating buttons.
- Generating the initial placeholder images in `public/photos/` so the gallery renders locally with zero network dependency.
- Writing a concise verification script / unit check for the math and configuration.
