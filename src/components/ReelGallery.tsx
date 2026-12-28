import { useEffect, useRef, useState } from "react";
import { cardAt, dragScale, GAP, layoutReel, MAX_ROWS, planLines, rowAt, TAPER, visibleCards, type ReelCard, type ReelLine } from "../lib/reelMath.ts";
import PhotoViewer, { type Spot } from "./PhotoViewer.tsx";

export type Photo = { src: string; caption?: string };

const VERTEX = `
attribute vec2 aPos;
uniform vec2 uSize;
varying vec2 vPos;
void main() { vPos = aPos * 0.5 * uSize; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// the same formulas as in lib/reelMath.ts, which finds the photo under a finger
const FRAGMENT = `
precision highp float;
uniform sampler2D uSheet;
uniform vec2 uSize, uSpan, uPointer, uSheetSize; // uSpan: length of each line, uSheetSize: both in row heights
uniform float uRows, uPitch, uRowHeight, uArch, uTaper, uLines, uReveal, uTexel;
uniform float uShift[${MAX_ROWS}];
uniform vec4 uLent; // a photo that is out in the viewer: row, its middle, half its width, 1 if there is one
uniform vec2 uLean; // cos, sin
varying vec2 vPos;

void main() {
  vec2 q = vec2(vPos.x * uLean.x - vPos.y * uLean.y, vPos.x * uLean.y + vPos.y * uLean.x);
  float f = q.x / uSize.x, middle = (uRows - 1.0) * 0.5;
  float up = q.y + f * f * uArch;
  float row = floor(middle - up / uPitch + 0.5);
  if (row < 0.0 || row > uRows - 1.0) { gl_FragColor = vec4(0.0); return; }

  float away = abs(row - middle) / max(middle, 1.0), shrink = 1.0 - uTaper * away;
  float band = uRowHeight * shrink, local = up + (row - middle) * uPitch;
  float rim = 1.0 - smoothstep(band * 0.5 - 0.75, band * 0.5 + 0.25, abs(local));
  if (rim < 0.002) { gl_FragColor = vec4(0.0); return; }

  float shift = 0.0;
  for (int i = 0; i < ${MAX_ROWS}; i++) if (float(i) == row) shift = uShift[i];
  float line = mod(row, uLines), span = line < 0.5 ? uSpan.x : uSpan.y;
  float at = (q.x / shrink + shift) / uRowHeight;
  at -= floor(at / span) * span;
  float down = clamp(0.5 - local / band, uTexel, 1.0 - uTexel);
  vec4 texel = texture2D(uSheet, vec2(at, line * (uSheetSize.y - 1.0) + down) / uSheetSize);
  if (uLent.w > 0.5 && row == uLent.x && abs(at - uLent.y) < uLent.z) texel = vec4(0.0);

  // a soft lamp hangs in the middle, and comes along with the pointer: full color in it, quieter around it
  float lit = 1.0 - smoothstep(0.25, 1.0, length(vPos - uPointer) / (0.62 * max(uSize.x, 0.7 * uSize.y)));
  vec3 base = texel.rgb / max(texel.a, 0.0025);
  float gray = dot(base, vec3(0.2126, 0.7152, 0.0722));
  vec3 tone = mix(mix(base, vec3(gray), 0.4) * 0.62, base * 1.06, lit);

  vec2 rest = 0.5 * uSize - abs(vPos); // how far the frame's edges are
  float wash = smoothstep(0.0, 0.16 * uSize.x, rest.x) * smoothstep(8.0, 0.15 * uSize.y, rest.y);
  float veil = texel.a * rim * wash * uReveal;
  gl_FragColor = vec4(min(tone, 1.0) * veil, veil);
}`;

const DRIFT = 22; // px a second
const FLICK = 0.93; // how much of a flick is left after 1/60 s
const HOLD = 0.45; // how quickly the reel catches up with a finger, per 1/60 s
const TAP = 8; // px a finger may move and still tap
// neighbours go opposite ways; rows with the same photos keep one pace, so they stay half a turn apart and a photo never meets itself
const paceOf = (row: number) => (row % 2 ? -0.86 : 1);

type Loaded = { image: CanvasImageSource; width: number; height: number };

/** A photo, made small away from the page's own work: some are 12 megapixels. Null if it can't be loaded. */
async function load(src: string, high: number): Promise<Loaded | null> {
  const photo = new Image();
  photo.src = src;
  try {
    await photo.decode();
  } catch {
    return null;
  }
  const { naturalWidth: width, naturalHeight: height } = photo;
  const by = Math.min(1, (1.6 * high) / Math.min(width, height)); // enough to fill a card, also after a phone is turned
  const image = await createImageBitmap(photo, { resizeWidth: Math.round(width * by), resizeHeight: Math.round(height * by), resizeQuality: "high" }).catch(() => photo);
  return { image, width, height };
}

/** Both lines of photos on one picture, `high` px per row. */
function drawSheet(photos: (Loaded | null)[], lines: ReelLine[], high: number, widest: number) {
  const longest = Math.max(...lines.map((line) => line.span));
  const unit = Math.floor(Math.min(high, widest / longest));
  const sheet = document.createElement("canvas");
  sheet.width = Math.ceil(longest * unit);
  sheet.height = lines.length * unit + (lines.length - 1) * 4; // 4 px between them, so they never bleed into each other
  const pen = sheet.getContext("2d");
  if (!pen) return null;
  pen.imageSmoothingQuality = "high";
  lines.forEach((line, i) => {
    for (const { index, left, width } of line.cards) {
      const photo = photos[index]!;
      const x = left * unit, y = i * (unit + 4), w = width * unit;
      const by = Math.max(w / photo.width, unit / photo.height), pw = photo.width * by, ph = photo.height * by;
      pen.save();
      pen.beginPath();
      if (pen.roundRect) pen.roundRect(x, y, w, unit, 0.07 * unit);
      else pen.rect(x, y, w, unit);
      pen.clip();
      pen.drawImage(photo.image, x + (w - pw) / 2, y + (unit - ph) / 2, pw, ph);
      pen.strokeStyle = "rgba(255, 235, 242, 0.22)"; // keeps the night photos apart from the night behind them
      pen.lineWidth = Math.max(2, unit / 110);
      pen.stroke();
      pen.restore();
    }
  });
  return { sheet, unit };
}

/** Tilted rows of photos that drift by. Drag them sideways, or tap one to take it out. */
export default function ReelGallery({ photos }: { photos: Photo[] }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [near, setNear] = useState(false);
  const [restored, setRestored] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const openRef = useRef(false); // the reel stands still while a photo is out
  const lent = useRef<ReelCard | null>(null); // its place stays empty until it is back
  const cardsRef = useRef<() => ReelCard[]>(() => []);

  const take = (card: ReelCard | null) => {
    if (openRef.current) return;
    openRef.current = true;
    lent.current = card;
    setOpen(card?.index ?? 0);
  };

  /** Where a photo is in the window, if it is in the reel right now: the one that is out, or the one closest to the middle. */
  const spotOf = (index: number): Spot | null => {
    const box = wrapRef.current?.getBoundingClientRect();
    const same = cardsRef.current().filter((card) => card.index === index);
    const was = lent.current;
    const card = (was?.index === index && same.find((c) => c.row === was.row && Math.abs(c.x - was.x) < 2)) || nearest(same);
    if (!box || !card) return null;
    lent.current = card;
    return { x: box.x + box.width / 2 + card.x, y: box.y + box.height / 2 + card.y, width: card.width, height: card.height, turn: card.angle, radius: 0.07 * card.height };
  };

  // nothing is loaded until she is within three screens, or it would freeze the bouquet in the middle of its bloom
  useEffect(() => {
    const wrap = wrapRef.current!;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { root: wrap.closest(".story"), rootMargin: "300% 0px" });
    seen.observe(wrap);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    const wrap = wrapRef.current, canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, depth: false });
    if (!wrap || !canvas || !gl) return; // no WebGL: the button still opens the photos

    const stop = new AbortController(), { signal } = stop;
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal });
    canvas.addEventListener("webglcontextrestored", () => setRestored((n) => n + 1), { signal });

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return () => stop.abort(); // context lost right now
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(program));
      return () => stop.abort();
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const at = Object.fromEntries(["uSize", "uSpan", "uPointer", "uSheetSize", "uRows", "uPitch", "uRowHeight", "uArch", "uTaper", "uLines", "uReveal", "uTexel", "uShift", "uLent", "uLean"].map((name) => [name, gl.getUniformLocation(program, name)]));

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ratioNow = () => Math.min(2, devicePixelRatio || 1);
    let layout = layoutReel(wrap.clientWidth || innerWidth, wrap.clientHeight || innerHeight);
    let loaded: (Loaded | null)[] = [];
    let lines: ReelLine[] = [];
    let drawnAt = 0; // px per row on the sheet

    const makeSheet = () => {
      const high = Math.round(layout.rowHeight * ratioNow());
      // a phone's toolbars change the height a little all the time; that is not worth a new sheet
      if (!lines.length || (drawnAt && Math.abs(high / drawnAt - 1) < 0.2)) return;
      const made = drawSheet(loaded, lines, high, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      if (!made) return;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, made.sheet);
      gl.uniform2f(at.uSheetSize, made.sheet.width / made.unit, made.sheet.height / made.unit);
      gl.uniform2f(at.uSpan, lines[0].span, (lines[1] ?? lines[0]).span);
      gl.uniform1f(at.uLines, lines.length);
      gl.uniform1f(at.uTexel, 0.5 / made.unit);
      drawnAt = high;
    };
    const measure = () => {
      layout = layoutReel(wrap.clientWidth || innerWidth, wrap.clientHeight || innerHeight);
      canvas.width = Math.round(layout.width * ratioNow());
      canvas.height = Math.round(layout.height * ratioNow());
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.uSize, layout.width, layout.height);
      gl.uniform2f(at.uLean, Math.cos(layout.lean), Math.sin(layout.lean));
      gl.uniform1f(at.uRows, layout.rows);
      gl.uniform1f(at.uPitch, layout.pitch);
      gl.uniform1f(at.uRowHeight, layout.rowHeight);
      gl.uniform1f(at.uArch, layout.arch);
      gl.uniform1f(at.uTaper, TAPER);
      makeSheet();
    };

    void Promise.all(photos.map(({ src }) => load(src, layout.rowHeight * ratioNow()))).then((all) => {
      if (signal.aborted) return;
      loaded = all;
      lines = planLines(all.map((photo) => photo && photo.width / photo.height));
      makeSheet();
    });

    // the drift, and what a finger adds to it
    const motion = { at: 0, aim: 0, push: 0, breeze: 1 };
    const lamp = { x: 0, y: 0, toX: 0, toY: 0 };
    let reveal = reduce ? 1 : 0;
    let finger: { id: number; x: number; y: number; far: number; row: number; time: number } | null = null;

    const shiftOf = (row: number) => {
      const span = (lines[row % lines.length]?.span ?? 1) * layout.rowHeight;
      const arriving = (1 - reveal) ** 2 * 160 * (row % 2 ? 1 : -1); // rows slide in from both sides, once
      return row * 0.25 * span + motion.at * paceOf(row) + arriving;
    };
    cardsRef.current = () => visibleCards(layout, lines, Array.from({ length: layout.rows }, (_, row) => shiftOf(row)));

    let dragged = false;
    const placeOf = (e: MouseEvent) => {
      const box = wrap.getBoundingClientRect();
      return { x: e.clientX - box.x - box.width / 2, y: e.clientY - box.y - box.height / 2 };
    };
    wrap.addEventListener("pointerdown", (e) => {
      if (e.button || finger) return;
      const { x, y } = placeOf(e);
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, row: rowAt(layout, x, y), time: e.timeStamp };
      motion.push = 0;
      motion.aim = motion.at;
    }, { signal });
    wrap.addEventListener("pointermove", (e) => {
      const { x, y } = placeOf(e);
      lamp.toX = x;
      lamp.toY = y;
      if (finger?.id !== e.pointerId) {
        if (e.pointerType === "mouse") wrap.style.cursor = "zoom-in";
        return;
      }
      const dx = e.clientX - finger.x;
      finger.far = Math.max(finger.far, Math.hypot(dx, e.clientY - finger.y));
      if (finger.far <= TAP) return;
      if (!wrap.hasPointerCapture(e.pointerId)) {
        wrap.setPointerCapture(e.pointerId);
        wrap.style.cursor = "grabbing";
      }
      // the row under the finger keeps up with it exactly; the others go at their own pace
      const moved = (-dx * dragScale(layout, finger.row)) / paceOf(finger.row);
      motion.aim += moved;
      const gone = Math.max(1, e.timeStamp - finger.time) / (1000 / 60);
      motion.push = 0.6 * motion.push + 0.4 * (moved / gone);
      finger.x = e.clientX;
      finger.time = e.timeStamp;
    }, { signal });
    wrap.addEventListener("pointerup", (e) => {
      if (finger?.id !== e.pointerId) return;
      const { far, time } = finger;
      finger = null;
      wrap.style.cursor = "";
      if (e.timeStamp - time > 80 || reduce) motion.push = 0; // it was held still before letting go
      dragged = far > TAP;
    }, { signal });
    // opened by the click, not when the finger lifts: the click would then land on the open viewer and close it
    wrap.addEventListener("click", (e) => {
      if (dragged) return;
      const { x, y } = placeOf(e);
      const card = cardAt(cardsRef.current(), x, y);
      if (card) take(card);
    }, { signal });
    wrap.addEventListener("pointercancel", () => { // an up or down swipe: that one moves the story
      finger = null;
      motion.push = 0;
    }, { signal });
    wrap.addEventListener("pointerleave", () => {
      lamp.toX = lamp.toY = 0;
    }, { signal });
    wrap.addEventListener("wheel", (e) => {
      // up/down belongs to the story; only a sideways gesture moves the reel
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      motion.aim += e.deltaX;
    }, { signal, passive: false });

    let frame = 0, last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const step = last ? Math.min(0.05, (now - last) / 1000) : 0, frames = 60 * step;
      last = now;
      if (!drawnAt) return;
      if (!openRef.current) {
        reveal += (1 - reveal) * Math.min(1, 3.2 * step);
        if (!finger) {
          motion.aim += motion.push * frames;
          motion.push *= FLICK ** frames;
        }
        motion.breeze += ((finger ? 0 : 1) - motion.breeze) * Math.min(1, 4 * step); // picks up again gently
        if (!reduce) motion.aim += DRIFT * motion.breeze * step;
        motion.at += (motion.aim - motion.at) * (1 - (1 - HOLD) ** frames);
      }
      lamp.x += (lamp.toX - lamp.x) * Math.min(1, 6 * step);
      lamp.y += (lamp.toY - lamp.y) * Math.min(1, 6 * step);

      const out = lent.current;
      gl.uniform1fv(at.uShift, Array.from({ length: MAX_ROWS }, (_, row) => {
        // wrapped here: a phone's shader loses precision with large numbers
        const span = lines[row % lines.length].span * layout.rowHeight, shift = shiftOf(row);
        return shift - Math.floor(shift / span) * span;
      }));
      gl.uniform2f(at.uPointer, lamp.x, -lamp.y);
      gl.uniform1f(at.uReveal, reveal);
      gl.uniform4f(at.uLent, out?.row ?? 0, (out?.strip ?? 0) / layout.rowHeight, out ? out.width / out.height / 2 + GAP / 4 : 0, out ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const sizes = new ResizeObserver(measure);
    sizes.observe(wrap);
    measure();
    // it rests while she is on another page
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    seen.observe(wrap);

    return () => {
      stop.abort();
      sizes.disconnect();
      seen.disconnect();
      cancelAnimationFrame(frame);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [photos, near, restored]);

  return (
    <>
      <div ref={wrapRef} className="reel-gallery" aria-hidden="true">
        <canvas ref={canvasRef} className="reel-gallery-canvas" />
      </div>
      <button type="button" className="reel-hint" aria-haspopup="dialog" onClick={() => take(nearest(cardsRef.current()))}>
        tap a photo to open it
      </button>
      {open !== null && (
        <PhotoViewer
          photos={photos}
          start={open}
          spotOf={spotOf}
          onClosed={() => {
            lent.current = null;
            openRef.current = false;
            setOpen(null);
          }}
        />
      )}
    </>
  );
}

/** The one closest to the middle. */
function nearest(cards: ReelCard[]): ReelCard | null {
  return cards.reduce<ReelCard | null>((best, card) => (!best || Math.hypot(card.x, card.y) < Math.hypot(best.x, best.y) ? card : best), null);
}
