# Cover Story Redesign — Design

Replaces the look, layout and navigation of `2026-12-01-anniversary-greeting-design.md`. The concept stays.

## Intent

A first-anniversary gift from Dodong to Steffi. The current version looks generic ("AI slop"). The redesign should feel like a magazine issue that is all about her: huge lettering, one thing per screen, full-screen photos.

Same story as before: she opens it, pink lilies bloom while "Libu-Libong Buwan (Uuwian)" plays, she reads the note, then sees the photos.

## Goals

- A bold "cover story" look that is clearly made for Steffi.
- Twelve stars on the cover, one for each month.
- The React Bits Stardust particles as the background.
- Keep the animated ASCII lilies, the song, and the note's exact words.

## Non-goals

- No backend, upload form, or link builder.
- No change to the lily growth animation or palettes.
- No dated month-by-month timeline. The twelve stars are on the cover only.

## Anti-goals

None of the current template tells: frosted-glass cards, pink text glow, blurred pill buttons, wide-spaced uppercase monospace labels, italic Cormorant serif, radial gradient backdrops.

## The screens

One vertical story, one screen at a time. She swipes up (wheel or arrow keys on desktop).

1. **Cover.** "Steffi" huge and vertical in Pearlington. Twelve stars on an arch above it light one by one (about 2.5 s), the twelfth larger. Small line: "issue one · tap to open". Tapping anywhere (or Enter/Space) starts the music and moves to screen 2. She does not have to wait for the stars. Nothing else is reachable before this tap.
2. **Bloom.** "Steffi" across the top, the ASCII lilies growing up over the lettering. The bloom starts when this screen is first shown.
3. **Note**, four screens, big type, one highlighted phrase each, words unchanged from `GREETING.note`, split as:
   1. "Happy 1st anniversary baby!"
   2. "I love you so much, thank you for always choosing to stay."
   3. The sentence beginning "Like what the music says".
   4. The sentence beginning "Love na love", followed by "— Dodong".
4. **Photos.** One per screen, edge to edge, optional short caption in Pearlington. A photo fills the screen when its orientation matches the screen's; otherwise it is shown whole over the particles.
5. **Closing.** "Madam baby & Dodong" and a "read it again" button that returns to the cover with the music still playing. The lilies replay when she reaches screen 2 again.

A small mute button stays in a corner after opening (and offers "tap for music" if playback was blocked). Music pauses when the tab is hidden, as now. Tapping the cover again later moves on without restarting the song.

The old heading "Happy 1st Anniversary, Steffi" is no longer shown on screen, since the cover and the first note screen say it between them. It stays as the browser tab title.

## Look

- **Background:** one particles layer behind all screens, never remounted. Settings: colors `#ec4899 #f43f5e #ef4444`, count 420, spread 10, speed 0.1, base size 120, size randomness 1, glow 0.9, twinkle 0.7, shape `sparkle`, hover `parallax`, click burst and intro on.
- **Type:** Pearlington for her name, captions and the closing line. Georgia for the note and small text. No Google Fonts requests.
- **Color:** near-black plum (`#0b0710`), warm white text, pink for the highlighted phrase.

## Approaches

**Design direction** (chosen with mockups):

| Option | Trade-off | Result |
|---|---|---|
| A. Love letter (envelope, paper, prints) | Warm; medium effort | Not chosen |
| B. Twelve months of stars (photos as a constellation) | Most personal; needs a photo per month | Not chosen; its twelve stars carried into C |
| C. Cover story (huge lettering, full-screen photos) | Boldest, simplest; needs sharp photos | **Chosen** |

**Moving between screens** (builder's call):

| Option | Trade-off | Result |
|---|---|---|
| Native CSS scroll snapping | No dependency; touch, wheel and keyboard come free | **Chosen** |
| A swipe/carousel library | New dependency for what the browser already does | Rejected |
| Hand-written gesture and state code | More code, usually worse on phones | Rejected |

## How it gets built

- Vite + React + TypeScript as now. No new runtime dependencies.
- **Particles:** copy the TypeScript + CSS source of React Bits `Particles` into `src/components/`. It needs only React and WebGL2; without WebGL2 the background is plain.
- **`AsciiBouquet`:** today its canvas is opaque black, draws its own stars, is `position: fixed`, and has `touch-action: none`. Make it transparent (both the WebGL path and the 2D fallback), remove its stars, keep it inside screen 2, and let vertical swipes pass through. A tap still replays the bloom. Stop its frame loop while screen 2 is off-screen.
- **Removed:** `ReelGallery.tsx`, `computeReelStripPlan` and its test, the greeting card, the "Our Memories" and "Back to Bouquet" buttons, the opening glow animation, unused font classes, and the Google Fonts links (including the uncommitted `Xmind` one).
- **Photos:** `PHOTOS` in `src/data/greeting.ts` becomes `{ src, caption? }` entries; any number works.
- **Font files:** `public/font/` is untracked today and must be committed.
- **Tests:** update `tests/anniversary.test.mjs` to match; assert that the four note parts join back to the exact note.

## Accessibility and motion

- With reduced motion: stars appear already lit, lilies show in full bloom, no animated scrolling. The particles component stops moving on its own.
- Every screen reachable by keyboard; visible focus on buttons; photos have alt text (the caption, or "Photo N of Steffi and Dodong").

## Constraints

- Phone portrait first, desktop must work. Respect safe areas.
- The current uncommitted edits (Pearlington font, "Madam baby & Dodong", hint removed) are carried into the redesign.

## Photos

Ten real photos are now in `public/photos/` (`.jpg`, `.jpeg`, `.png`), replacing the placeholders; `PHOTOS` still lists the old `.svg` names and must be updated. Eight are portrait. `photo-9` (720×540) and `photo-10` (640×480) are landscape and small, so they may look soft on a large screen. Captions are Dodong's to write; without one, a photo has no caption. The test that expects ten `.svg` placeholders follows the new list.

## Left to the builder

Exact sizes and spacing, which phrase is highlighted on each note screen, star timing, transitions, and the mute button's shape.
