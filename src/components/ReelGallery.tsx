import { createElement, useEffect, useRef } from "react";
import { PHOTOS } from "../data/greeting.ts";
import { clamp, computeReelStripPlan } from "../lib/bouquetMath.ts";

export { computeReelStripPlan };

export interface ReelGalleryProps {
  images?: string[];
  rows?: number;
  rowHeight?: number;
  rowGap?: number;
  itemGap?: number;
  maxAspect?: number;
  minAspect?: number;
  tilt?: number;
  arch?: number;
  speed?: number;
  speedVariance?: number;
  alternate?: boolean;
  autoScroll?: number;
  inertia?: number;
  damping?: number;
  dragSensitivity?: number;
  wheelSensitivity?: number;
  radius?: number;
  grayscale?: number;
  focusRadius?: number;
  focusStrength?: number;
  fade?: number;
  dim?: number;
  taper?: number;
  brightness?: number;
  paused?: boolean;
  className?: string;
}

const VERTEX_SHADER = `
attribute vec2 aPos;
uniform vec2 uSize;
varying vec2 vPos;

void main() {
  vPos = aPos * 0.5 * uSize;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D uAtlas;
uniform vec2 uSize;
uniform float uRows;
uniform float uPitch;
uniform float uRowHeight;
uniform float uArch;
uniform float uPlaneWidth;
uniform float uLean;
uniform float uReach;
uniform float uEdge;
uniform float uAt;
uniform float uSpeed;
uniform float uVariance;
uniform float uAlternate;
uniform float uDim;
uniform float uTaper;
uniform float uGray;
uniform float uBright;
uniform float uReveal;
uniform float uFade;
uniform vec2 uPointer;
uniform float uFocusRadius;
uniform float uFocusStrength;

varying vec2 vPos;

float scatter(float seed) {
  float spun = sin(seed * 127.1 + 311.7) * 43758.5453;
  return spun - floor(spun);
}

void main() {
  float c = cos(uLean);
  float s = sin(uLean);
  vec2 q = vec2(vPos.x * c - vPos.y * s, vPos.x * s + vPos.y * c);

  float f = q.x / max(uPlaneWidth, 1.0);
  float sy = q.y - (0.25 - f * f) * uArch;

  float middle = (uRows - 1.0) * 0.5;
  float row = floor(middle - sy / uPitch + 0.5);
  if (row < 0.0 || row > uRows - 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float reach = max(middle, 1.0);
  float away = abs(row - middle) / reach;
  float shrink = max(1.0 - uTaper * away, 0.05);
  float band = uRowHeight * shrink;

  float local = sy + (row - middle) * uPitch;
  float lip = band * 0.5;
  float rim = 1.0 - smoothstep(lip - 0.75, lip + 0.25, abs(local));
  if (rim < 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float swing = (scatter(row + 17.0) * 2.0 - 1.0) * uVariance;
  float flip = (uAlternate > 0.5 && mod(row, 2.0) > 0.5) ? -1.0 : 1.0;
  float pace = (1.0 + swing) * flip;

  float ux = q.x / shrink;
  float u = fract((ux + uAt * uSpeed * pace) / max(uReach, 1.0) + scatter(row + 3.0));
  float v = clamp(1.0 - (local / band + 0.5), uEdge, 1.0 - uEdge);

  vec4 texel = texture2D(uAtlas, vec2(u, v));
  float mass = texel.a;
  vec3 base = texel.rgb / max(mass, 0.0025);
  float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));

  float glow = 0.0;
  if (uFocusStrength > 0.001 && uFocusRadius > 0.001) {
    float span = length(vPos - uPointer) / uFocusRadius;
    glow = uFocusStrength * (1.0 - smoothstep(0.35, 1.0, span));
  }

  float drain = clamp(uGray * (1.0 - glow), 0.0, 1.0);
  vec3 tone = mix(base, vec3(lum), drain) * uBright * (1.0 + glow * 0.28);

  float wash = 1.0;
  if (uFade > 0.001) {
    float edge = abs(vPos.x) / max(uSize.x * 0.5, 1.0);
    wash = 1.0 - smoothstep(1.0 - uFade * 2.0, 1.0, edge);
  }

  float veil = mass * rim * wash * uReveal * (1.0 - uDim * away);
  gl_FragColor = vec4(tone * veil, veil);
}
`;

function drawRoundedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.save();
  ctx.beginPath();
  const rad = Math.min(r, w * 0.5, h * 0.5);
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.clip();
  const aspect = (img.naturalWidth || 600) / (img.naturalHeight || 420);
  let drawW = w;
  let drawH = w / aspect;
  if (drawH < h) {
    drawH = h;
    drawW = h * aspect;
  }
  ctx.drawImage(img, x + (w - drawW) * 0.5, y + (h - drawH) * 0.5, drawW, drawH);
  ctx.restore();
}

export default function ReelGallery({
  images = PHOTOS.map((p) => p.src),
  rows = 5,
  rowHeight = 118,
  rowGap = 20,
  itemGap = 16,
  maxAspect = 2,
  minAspect = 0.65,
  tilt = 7,
  arch = 48,
  speed = 1,
  speedVariance = 0.55,
  alternate = true,
  autoScroll = 26,
  inertia = 0.92,
  damping = 0.1,
  dragSensitivity = 1.6,
  wheelSensitivity = 1,
  radius = 12,
  grayscale = 0.42,
  focusRadius = 240,
  focusStrength = 0.92,
  fade = 0.12,
  dim = 0.32,
  taper = 0.12,
  brightness = 1.04,
  paused = false,
  className = "",
}: ReelGalleryProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const wrap = wrapRef.current;
    const cv = canvasRef.current;
    if (!wrap || !cv) return;

    const gl = cv.getContext("webgl", {
      antialias: false,
      alpha: true,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
    });
    if (!gl) return;

    function compile(type: number, src: string) {
      const sh = gl!.createShader(type)!;
      gl!.shaderSource(sh, src);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
        throw new Error(gl!.getShaderInfoLog(sh) || "ReelGallery shader compile error");
      }
      return sh;
    }

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const U = (name: string) => gl.getUniformLocation(prog, name);
    gl.uniform1i(U("uAtlas"), 0);

    let sizeW = Math.max(1, wrap.clientWidth || window.innerWidth);
    let sizeH = Math.max(1, wrap.clientHeight || window.innerHeight);
    let loadedImages: HTMLImageElement[] = [];
    let stripSpan = 1024;
    let stripEdge = 0.005;
    let atlasScale = 1;
    let hasAtlas = false;

    const rebuildAtlas = () => {
      if (!loadedImages.length) return;
      const dpr = clamp(window.devicePixelRatio || 1, 1, 1.5);
      const safeRows = clamp(Math.round(rows), 1, 24);
      const safeRowH = Math.max(24, rowHeight);
      const radAngle = (Math.abs(tilt) * Math.PI) / 180;
      const planeW = Math.max(
        320,
        Math.round(sizeW / Math.max(Math.cos(radAngle), 0.25) + Math.tan(radAngle) * safeRowH * safeRows + safeRowH * maxAspect)
      );
      const stripH = Math.max(32, 32 * Math.ceil(safeRowH / 32));
      const targetSpan = Math.max(512, 512 * Math.ceil(((planeW * stripH) / safeRowH) / 512));
      atlasScale = safeRowH / stripH;

      const aspects = loadedImages.map((img) => (img.naturalWidth || 600) / (img.naturalHeight || 420));
      const plan = computeReelStripPlan(aspects, stripH, targetSpan, itemGap, minAspect, maxAspect);
      if (!plan.items.length) return;

      const maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
      const rawCanvasW = Math.max(2, Math.round(plan.totalSpan * dpr));
      const scaleFit = rawCanvasW > maxTexSize ? maxTexSize / rawCanvasW : 1;
      const effDpr = dpr * scaleFit;

      const stripCanvas = document.createElement("canvas");
      stripCanvas.width = Math.max(2, Math.round(plan.totalSpan * effDpr));
      stripCanvas.height = Math.max(2, Math.round(stripH * effDpr));
      const ctx = stripCanvas.getContext("2d");
      if (!ctx) return;

      ctx.scale(effDpr, effDpr);
      let x = 0;
      for (const item of plan.items) {
        drawRoundedImage(ctx, loadedImages[item.index], x, 0, item.width, stripH, radius);
        x += item.width + itemGap;
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stripCanvas);
      stripSpan = plan.totalSpan;
      stripEdge = 0.5 / stripCanvas.height;
      hasAtlas = true;
    };

    const updateViewport = () => {
      const dpr = clamp(window.devicePixelRatio || 1, 1, 1.5);
      sizeW = Math.max(1, wrap.clientWidth || window.innerWidth);
      sizeH = Math.max(1, wrap.clientHeight || window.innerHeight);
      cv.width = Math.max(1, Math.round(sizeW * dpr));
      cv.height = Math.max(1, Math.round(sizeH * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
    };

    updateViewport();

    let alive = true;
    const urls = images.length > 0 ? images : PHOTOS.map((p) => p.src);
    let remaining = urls.length;
    const collected: HTMLImageElement[] = [];

    urls.forEach((src) => {
      const img = new Image();
      if (/^https?:/i.test(src)) img.crossOrigin = "anonymous";
      const done = () => {
        if (img.naturalWidth > 0) collected.push(img);
        remaining -= 1;
        if (remaining === 0 && alive) {
          loadedImages = collected;
          rebuildAtlas();
        }
      };
      img.onload = done;
      img.onerror = done;
      img.src = src;
    });

    const motion = { at: 0, aim: 0, push: 0, held: false };
    const pointer = { x: 1e5, y: 1e5, live: false };
    const smoothPtr = { x: 1e5, y: 1e5 };
    let reveal = 0;
    let reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const nudge = (deltaAim: number, deltaPush: number) => {
      motion.aim += deltaAim;
      motion.push = deltaPush;
    };

    const onWheel = (e: WheelEvent) => {
      // up/down belongs to the story; only a sideways gesture moves the reel
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      nudge(e.deltaX * wheelSensitivity, 0.15 * e.deltaX * wheelSensitivity);
    };

    let activePointerId = -1;
    let lastX = 0;
    let lastY = 0;
    // (wheel: only sideways gestures move the reel, see onWheel)

    const onPointerDown = (e: PointerEvent) => {
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      motion.held = true;
      motion.push = 0;
      wrap.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = wrap.getBoundingClientRect();
      pointer.x = e.clientX - rect.left - 0.5 * rect.width;
      pointer.y = 0.5 * rect.height - (e.clientY - rect.top);
      pointer.live = true;
      if (e.pointerId !== activePointerId) return;
      // sideways only: up/down drags belong to the story
      const delta = (lastX - e.clientX) * dragSensitivity;
      lastX = e.clientX;
      lastY = e.clientY;
      motion.aim += delta;
      motion.push = 0.25 * delta;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === activePointerId) {
        activePointerId = -1;
        motion.held = false;
        if (wrap.hasPointerCapture?.(e.pointerId)) {
          wrap.releasePointerCapture(e.pointerId);
        }
      }
    };

    const onPointerLeave = () => {
      pointer.live = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nudge(60, 9);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        nudge(-60, -9);
      }
    };

    const onResize = () => {
      updateViewport();
      rebuildAtlas();
    };

    wrap.addEventListener("wheel", onWheel, { passive: false });
    wrap.addEventListener("pointerdown", onPointerDown);
    wrap.addEventListener("pointermove", onPointerMove);
    wrap.addEventListener("pointerup", onPointerUp);
    wrap.addEventListener("pointercancel", onPointerUp);
    wrap.addEventListener("pointerleave", onPointerLeave);
    wrap.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let lastTs: number | null = null;

    const tick = (ts: number) => {
      if (lastTs === null) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      if (hasAtlas) {
        const frames = 60 * dt;
        if (!motion.held) {
          motion.aim += motion.push * frames;
          motion.push *= Math.pow(clamp(inertia, 0, 0.995), frames);
          if (Math.abs(motion.push) < 0.4) motion.push = 0;
        }
        if (!pausedRef.current && !reducedMotion) {
          motion.aim += autoScroll * dt;
        }
        const dampRate = motion.held ? 0.3 : clamp(damping, 0.01, 1);
        motion.at += (motion.aim - motion.at) * (1 - Math.pow(1 - dampRate, frames));

        reveal += (1 - reveal) * Math.min(3.2 * dt, 1);
        const targetPx = pointer.live ? pointer.x : 1e5;
        const targetPy = pointer.live ? pointer.y : 1e5;
        smoothPtr.x += (targetPx - smoothPtr.x) * Math.min(9 * dt, 1);
        smoothPtr.y += (targetPy - smoothPtr.y) * Math.min(9 * dt, 1);

        const safeRows = clamp(Math.round(rows), 1, 24);
        const safeRowH = Math.max(24, rowHeight);
        const radAngle = (Math.abs(tilt) * Math.PI) / 180;
        const planeW = Math.max(
          320,
          Math.round(sizeW / Math.max(Math.cos(radAngle), 0.25) + Math.tan(radAngle) * safeRowH * safeRows + safeRowH * maxAspect)
        );

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(U("uSize"), sizeW, sizeH);
        gl.uniform1f(U("uRows"), safeRows);
        gl.uniform1f(U("uPitch"), safeRowH + rowGap);
        gl.uniform1f(U("uRowHeight"), safeRowH);
        gl.uniform1f(U("uArch"), arch);
        gl.uniform1f(U("uPlaneWidth"), planeW);
        gl.uniform1f(U("uLean"), (tilt * Math.PI) / 180);
        gl.uniform1f(U("uReach"), Math.max(stripSpan * atlasScale, 1));
        gl.uniform1f(U("uEdge"), stripEdge);
        gl.uniform1f(U("uAt"), motion.at);
        gl.uniform1f(U("uSpeed"), speed);
        gl.uniform1f(U("uVariance"), speedVariance);
        gl.uniform1f(U("uAlternate"), alternate ? 1 : 0);
        gl.uniform1f(U("uDim"), clamp(dim, 0, 1));
        gl.uniform1f(U("uTaper"), clamp(taper, 0, 1));
        gl.uniform1f(U("uGray"), clamp(grayscale, 0, 1));
        gl.uniform1f(U("uBright"), brightness);
        gl.uniform1f(U("uReveal"), reveal);
        gl.uniform1f(U("uFade"), clamp(fade, 0, 0.5));
        gl.uniform2f(U("uPointer"), smoothPtr.x, smoothPtr.y);
        gl.uniform1f(U("uFocusRadius"), focusRadius);
        gl.uniform1f(U("uFocusStrength"), clamp(focusStrength, 0, 1));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      wrap.removeEventListener("wheel", onWheel);
      wrap.removeEventListener("pointerdown", onPointerDown);
      wrap.removeEventListener("pointermove", onPointerMove);
      wrap.removeEventListener("pointerup", onPointerUp);
      wrap.removeEventListener("pointercancel", onPointerUp);
      wrap.removeEventListener("pointerleave", onPointerLeave);
      wrap.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [
    images,
    rows,
    rowHeight,
    rowGap,
    itemGap,
    maxAspect,
    minAspect,
    tilt,
    arch,
    speed,
    speedVariance,
    alternate,
    autoScroll,
    inertia,
    damping,
    dragSensitivity,
    wheelSensitivity,
    radius,
    grayscale,
    focusRadius,
    focusStrength,
    fade,
    dim,
    taper,
    brightness,
  ]);

  return createElement(
    "div",
    {
      ref: wrapRef,
      tabIndex: 0,
      className: `reel-gallery ${className}`.trim(),
      "aria-label": "Interactive tilted reel gallery of anniversary memories. Drag, scroll, or use Left and Right arrow keys.",
    },
    createElement("canvas", { ref: canvasRef, className: "reel-gallery-canvas" })
  );
}
