import { createElement, useEffect, useRef } from "react";
import { LILY_DEFS, PINK_LILY_PALETTES, STAY_BUDS, type LilyPalette } from "../data/greeting.ts";
import {
  add,
  BANDS,
  buildPetal,
  clamp,
  dot,
  easeInOut,
  easeOut,
  flutter,
  frame3,
  lerp,
  LIGHT,
  mix3,
  mixHex,
  mul,
  mulberry,
  norm,
  PN,
  rotTo,
  smooth,
  stemAngle,
  stemPoint,
  swayX,
  TAU,
  windAmt,
  computeGridLayout,
  type BuiltPetal,
  type StemCurve,
} from "../lib/bouquetMath.ts";

export { computeGridLayout };

export interface AsciiBouquetProps {
  started: boolean;
  onBloomComplete?: () => void;
  className?: string;
}

export const GROW_END = 3.3;
const SCN = 2;

const LEVELS = [
  "    ",
  ".'`,",
  ":;,'",
  '-~^"',
  "=+<>",
  "*xvc",
  "oaesz",
  "%&$kh",
  "#8BMW",
  "@QNgR",
].map((s) => s.slice(0, 4));
const VAR = 4;
const NGLYPH = LEVELS.length * VAR;

interface LeafDef {
  u: number;
  side: number;
  L: number;
  w: number;
  spread: number;
  droop: number;
}

interface FullStem extends StemCurve {
  start: number;
  dur: number;
  leaves: LeafDef[];
  thick?: number;
  extK?: number;
}

function createWorldModel() {
  const R = mulberry(54440);

  function makeStem(x: number, y: number): FullStem {
    const bx = clamp(x * 0.26, -80, 80) + (R() - 0.5) * 24;
    return {
      bx,
      by: 0,
      cx: bx + (x - bx) * 0.42 + (R() - 0.5) * 24,
      cy: y * 0.5,
      x,
      y,
      start: R() * 0.15,
      dur: 0.8 + R() * 0.2,
      leaves: [],
    };
  }

  const lilies = LILY_DEFS.map(([x, y, s, key, axis, spin, order]) => {
    const st = makeStem(x, y);
    const reach = st.start + st.dur;
    return {
      x,
      y,
      s,
      p: PINK_LILY_PALETTES[key],
      st,
      axis: norm(axis),
      spin: spin * TAU,
      budStart: reach - 0.1,
      bloomStart: 1.4 + order * 0.03 + R() * 0.08,
      bloomDur: 1.35 + R() * 0.2,
      seed: 1000 + order * 97,
    };
  });

  const stayBuds = STAY_BUDS.map(([x, y, s, key]) => {
    const st = makeStem(x, y);
    return {
      x,
      y,
      s,
      p: PINK_LILY_PALETTES[key],
      st,
      spin: R() * TAU,
      budStart: st.start + st.dur - 0.15,
      seed: 7,
    };
  });

  const all = [...lilies.map((f) => f.st), ...stayBuds.map((f) => f.st)];
  all.sort((a, b) => a.x - b.x);
  const n = all.length;
  const feet = all.map((_, i) => lerp(-72, 72, i / (n - 1)));
  for (let i = 1; i < n - 1; i += 4) {
    [feet[i], feet[i + 1]] = [feet[i + 1], feet[i]];
  }
  all.forEach((st, i) => {
    st.bx = feet[i] + (R() - 0.5) * 6;
    st.thick = 0.55 + R() * 0.5;
    st.extK = 0.55 + R() * 0.45;
    const bow = (R() - 0.5) * 50 + Math.sign(st.x) * 12;
    st.cx = lerp(st.bx, st.x, 0.45) + bow;
    st.cy = st.y * 0.45;
  });
  all[Math.floor(n * 0.2)].thick = 1.35;
  all[Math.floor(n * 0.62)].thick = 1.3;

  const BASE_LEAF_DEFS: Array<[number, number, number, number, number, number]> = [
    [-40, -45, Math.PI - 0.06, 330, 26, 0.1],
    [-60, -130, Math.PI + 0.08, 250, 26, 0.14],
    [-70, -210, Math.PI + 0.6, 215, 22, 0.08],
    [-20, 20, Math.PI - 0.32, 230, 22, 0.16],
    [-45, -95, Math.PI + 0.32, 200, 22, 0.1],
    [-35, -170, Math.PI - 0.2, 180, 20, 0.14],
    [45, -55, 0.05, 260, 26, 0.13],
    [65, -140, -0.06, 240, 26, 0.16],
    [25, 15, 0.3, 220, 22, 0.18],
    [55, -100, -0.38, 200, 22, 0.1],
    [70, -205, -0.62, 190, 20, 0.08],
    [35, -175, 0.22, 170, 20, 0.15],
  ];

  const baseLeaves = BASE_LEAF_DEFS.map(([x, y, ang, L, w, droop], i) => ({
    x,
    y,
    ang,
    L,
    w,
    bend: (Math.cos(ang) > 0 ? 1 : -1) * L * droop,
    start: 0.35 + i * 0.06 + R() * 0.1,
    dur: 0.65,
  }));

  return { lilies, stayBuds, baseLeaves };
}

export default function AsciiBouquet({ started, onBloomComplete, className = "" }: AsciiBouquetProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedRef = useRef(started);
  const bloomReportedRef = useRef(false);
  const onBloomRef = useRef(onBloomComplete);
  onBloomRef.current = onBloomComplete;
  startedRef.current = started;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    const world = createWorldModel();
    const scene = document.createElement("canvas");
    const sctx = scene.getContext("2d")!;
    const atlas = document.createElement("canvas");
    const actx = atlas.getContext("2d")!;

    let W = 1,
      H = 1,
      cw = 6,
      ch = 8,
      cols = 1,
      rows = 1,
      S = 1,
      ox = 0,
      oy = 0,
      BOTTOM = 200;
    let qualityDrop = 0;
    let stars: Array<{ x: number; y: number; ph: number; sp: number; a: number; big: boolean }> = [];

    function buildAtlas(cellW: number, cellH: number) {
      const big = 64;
      const tmp = document.createElement("canvas");
      tmp.width = Math.ceil(big * 0.8);
      tmp.height = Math.ceil(big * 1.3);
      const tc = tmp.getContext("2d")!;
      const font = `700 ${big}px ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", "Courier New", monospace`;
      tc.font = font;
      const m = tc.measureText("@#MWQgjy|");
      const asc = m.actualBoundingBoxAscent || big * 0.78;
      const desc = m.actualBoundingBoxDescent || big * 0.22;
      const adv = tc.measureText("M").width || big * 0.6;
      atlas.width = cellW * NGLYPH;
      atlas.height = cellH;
      actx.fillStyle = "#000";
      actx.fillRect(0, 0, atlas.width, atlas.height);
      actx.imageSmoothingEnabled = true;
      actx.imageSmoothingQuality = "high";
      LEVELS.forEach((chars, li) => {
        for (let v = 0; v < VAR; v++) {
          const c = chars[v];
          if (c === " ") continue;
          tc.clearRect(0, 0, tmp.width, tmp.height);
          tc.fillStyle = "#fff";
          tc.font = font;
          tc.textBaseline = "alphabetic";
          tc.fillText(c, (tmp.width - adv) / 2, asc + 2);
          actx.drawImage(
            tmp,
            (tmp.width - adv) / 2,
            2,
            adv,
            asc + desc,
            (li * VAR + v) * cellW - cellW * 0.06,
            cellH * 0.1,
            cellW * 1.12,
            cellH * 0.8
          );
        }
      });
    }

    function updateLayout() {
      if (!cv) return;
      const g = computeGridLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, qualityDrop);
      W = g.W;
      H = g.H;
      cw = g.cw;
      ch = g.ch;
      cols = g.cols;
      rows = g.rows;
      S = g.S;
      ox = g.ox;
      oy = g.oy;
      BOTTOM = g.bottom;
      cv.width = W;
      cv.height = H;
      scene.width = cols * SCN;
      scene.height = rows * SCN;
      buildAtlas(cw, ch);

      const sr = mulberry(424242);
      const count = Math.max(20, Math.round((window.innerWidth * window.innerHeight) / 4200));
      stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: sr(),
          y: sr(),
          ph: sr() * TAU,
          sp: 0.5 + sr() * 1.4,
          a: 0.55 + sr() * 0.45,
          big: sr() < 0.18,
        });
      }
    }

    function drawStem(g: CanvasRenderingContext2D, st: FullStem, t: number, fl = 0): number {
      const p = easeInOut((t - st.start) / st.dur);
      if (p <= 0) return 0;
      const ext = Math.max(60, BOTTOM + 30);
      const meetY = Math.max(ext * 1.5, 320);
      const footX = st.bx * (1 - ext / meetY);
      const curveLen = Math.hypot(st.x - st.bx, st.y) * 1.05;
      const e = ext / (ext + curveLen);
      const pts: [number, number][] = [];
      const extP = clamp(p / e);
      const ne = 6;
      for (let k = 0; k <= ne; k++) {
        const u = (k / ne) * extP;
        pts.push([lerp(footX, st.bx, u), lerp(ext, 0, u)]);
      }
      const q = e >= 1 ? 0 : clamp((p - e) / (1 - e));
      if (q > 0) {
        const n = Math.max(2, Math.ceil(30 * q));
        for (let k = 1; k <= n; k++) {
          const u = (k / n) * q;
          const [x, y] = stemPoint(st, u);
          pts.push([x + swayX(y, t) + fl * u * u, y]);
        }
      }
      g.beginPath();
      pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineCap = "round";
      g.lineJoin = "round";
      const th = st.thick || 1;
      g.strokeStyle = "#123a14";
      g.lineWidth = 13 * th;
      g.stroke();
      g.strokeStyle = "#2c7428";
      g.lineWidth = 9 * th;
      g.stroke();
      g.save();
      g.translate(-2.4 * th, 0);
      g.strokeStyle = "rgba(112,176,72,0.8)";
      g.lineWidth = 2.8 * th;
      g.stroke();
      g.restore();
      return q;
    }

    function drawLeafAt(g: CanvasRenderingContext2D, x: number, y: number, ang: number, L: number, w: number, b: number) {
      if (L < 1) return;
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(L * 0.25, -w, L * 0.68, -w * 0.62 + b * 0.55, L, b);
      g.bezierCurveTo(L * 0.68, w * 0.5 + b * 0.55, L * 0.25, w * 0.85, 0, 0);
      const gr = g.createLinearGradient(0, 0, L, 0);
      gr.addColorStop(0, "#143e16");
      gr.addColorStop(0.45, "#2f7a2c");
      gr.addColorStop(1, "#5a9c44");
      g.fillStyle = gr;
      g.fill();
      g.strokeStyle = "#1e5e22";
      g.lineWidth = Math.max(1.5, w * 0.2);
      g.stroke();
      g.beginPath();
      g.moveTo(L * 0.02, 0);
      g.quadraticCurveTo(L * 0.5, b * 0.3, L * 0.93, b * 0.92);
      g.strokeStyle = "rgba(10,38,12,0.92)";
      g.lineWidth = Math.max(1.8, w * 0.2);
      g.stroke();
      g.restore();
    }

    function drawPetal3(
      g: CanvasRenderingContext2D,
      fx: number,
      fy: number,
      pt: BuiltPetal,
      pal: LilyPalette,
      seed: number,
      budMix: number
    ) {
      const P = (q: [number, number, number]): [number, number] => [fx + q[0], fy + q[1]];
      const outline = () => {
        g.beginPath();
        for (let i = 0; i <= PN; i++) {
          const [x, y] = P(pt.at(i, 1));
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        for (let i = PN; i >= 0; i--) {
          const [x, y] = P(pt.at(i, -1));
          g.lineTo(x, y);
        }
        g.closePath();
      };
      const [throat, body, tip] = pal.c;
      const a = P(pt.ctr[0]);
      const b = P(pt.ctr[PN]);
      const gr = g.createLinearGradient(a[0], a[1], b[0] + 0.01, b[1] + 0.01);
      gr.addColorStop(0, mixHex(throat, "#3e8a32", budMix));
      gr.addColorStop(lerp(0.32, 0.25, budMix), mixHex(body, throat, budMix));
      gr.addColorStop(0.75, body);
      gr.addColorStop(1, tip);

      const frontness = smooth((pt.nMid[2] + 0.22) / 0.44);
      const openDetail = 1 - budMix;
      const tone = pt.tone ?? 1;

      for (let j = 0; j < BANDS.length - 1; j++) {
        const v0 = BANDS[j],
          v1 = BANDS[j + 1],
          vm = (v0 + v1) / 2;
        g.beginPath();
        for (let i = 0; i <= PN; i++) {
          const [x, y] = P(pt.at(i, v0));
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        for (let i = PN; i >= 0; i--) {
          const [x, y] = P(pt.at(i, v1));
          g.lineTo(x, y);
        }
        g.closePath();
        g.fillStyle = gr;
        g.fill();
        const nb = norm(add(pt.nMid, mul(pt.T, -(2 * pt.cup * vm + pt.fold * Math.sign(vm)))));
        const litFront = 0.55 + 0.68 * Math.max(0, dot(nb, LIGHT));
        const litBack = (0.55 + 0.68 * Math.max(0, -dot(nb, LIGHT))) * 0.8;
        const lam = lerp(litBack, litFront, frontness) * tone;
        const dark = clamp(1 - lam + Math.abs(vm) * 0.07, 0, 0.62);
        if (dark > 0.01) {
          g.fillStyle = `rgba(0,0,0,${dark})`;
          g.fill();
        } else if (lam > 1.02) {
          g.fillStyle = `rgba(255,248,252,${clamp((lam - 1) * 0.45, 0, 0.18)})`;
          g.fill();
        }
        g.lineWidth = 0.8;
        g.strokeStyle = gr;
        g.stroke();
      }

      g.save();
      outline();
      g.clip();
      const n = PN;
      if (openDetail > 0.01) {
        g.lineWidth = 1.6;
        const veins: Array<[number, string, number]> = [
          [-0.7, throat, 0.2],
          [-0.45, tip, 0.12],
          [-0.22, throat, 0.18],
          [0.22, throat, 0.18],
          [0.45, tip, 0.12],
          [0.7, throat, 0.2],
        ];
        for (const [v, col, al0] of veins) {
          g.globalAlpha = al0 * openDetail;
          g.strokeStyle = col;
          g.beginPath();
          for (let i = 1; i <= n - 1; i++) {
            const [x, y] = P(pt.at(i, v * (1 - (i / n) * 0.6)));
            i > 1 ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.stroke();
        }
      }
      const ribA = lerp(0.5, 1, frontness) * (0.35 + 0.65 * openDetail);
      g.strokeStyle = mixHex(throat, "#000000", 0.35);
      g.beginPath();
      for (let i = 0; i <= n * 0.9; i++) {
        const [x, y] = P(add(pt.ctr[i], mul(pt.nrm[i], 1.5)));
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.globalAlpha = 0.26 * ribA;
      g.lineWidth = Math.max(3, pt.hws[6] * 0.28);
      g.stroke();
      g.globalAlpha = 0.78 * ribA;
      g.lineWidth = Math.max(1.8, pt.hws[6] * 0.11);
      g.stroke();

      const markA = frontness * openDetail;
      if (markA > 0.01) {
        const r = mulberry(seed);
        if (pal.rays && pal.fk) {
          g.globalAlpha = 0.6 * markA;
          g.strokeStyle = pal.fk;
          g.lineWidth = 2.4;
          for (let k = 0; k < 7; k++) {
            const v = (k / 6 - 0.5) * 1.3;
            const e = Math.floor(n * (0.3 + r() * 0.14));
            const [x0, y0] = P(pt.ctr[1]);
            const [x1, y1] = P(pt.at(e, v));
            g.beginPath();
            g.moveTo(x0, y0);
            g.lineTo(x1, y1);
            g.stroke();
          }
        }
        if (pal.fk) {
          g.globalAlpha = 0.55 * markA;
          g.fillStyle = pal.fk;
          for (let k = 0; k < 9; k++) {
            const i = 1 + Math.floor(r() * n * 0.36);
            const [x, y] = P(pt.at(i, (r() - 0.5) * 1.5));
            g.beginPath();
            g.arc(x, y, 1.1 + r() * 1.1, 0, TAU);
            g.fill();
          }
        }
      }
      g.restore();

      outline();
      g.globalAlpha = 0.14;
      g.strokeStyle = throat;
      g.lineWidth = 2;
      g.stroke();
      g.globalAlpha = 1;
    }

    function drawLily3(
      g: CanvasRenderingContext2D,
      fx: number,
      fy: number,
      A: [number, number, number],
      spin: number,
      L: number,
      open: number,
      pal: LilyPalette,
      seed: number,
      budShape = 0,
      Aref: [number, number, number] = A
    ) {
      if (L < 2) return;
      const [Ur, Vr] = frame3(Aref, spin);
      const U = rotTo(Ur, Aref, A);
      const V = rotTo(Vr, Aref, A);
      const o = open;
      const budMix = 1 - smooth((o - 0.04) / 0.42);
      const petals: BuiltPetal[] = [];
      for (let k = 0; k < 6; k++) {
        const inner = k % 2 === 1;
        const phi = (k * Math.PI) / 3;
        const thB = lerp(lerp(0.78, 0.5, budShape), inner ? 0.98 : 1.04, o);
        const thT = lerp(lerp(-0.5, -0.32, budShape), inner ? 2.45 : 2.6, Math.pow(o, 1.15));
        const hw = L * lerp(lerp(0.36, 0.3, budShape), inner ? 0.27 : 0.235, smooth(o));
        const cup = lerp(0.15, 0.1, o);
        const fold = lerp(0.05, 0.42, o);
        const twist = ((((k * 53 + seed) % 7) - 3) / 3) * 0.07 * o;
        const pt = buildPetal(A, U, V, phi, (inner ? 0.97 : 1) * L * 1.03, hw, thB, thT, cup, twist, fold);
        pt.k = k;
        const Rr = add(mul(Ur, Math.cos(phi)), mul(Vr, Math.sin(phi)));
        pt.key = Rr[2] + (inner ? 0.12 : 0);
        pt.tone = 0.84 + (((k * 71 + seed * 13) % 11) / 10) * 0.3;
        petals.push(pt);
      }
      petals.sort((a, b) => (a.key ?? 0) - (b.key ?? 0));

      const sv = smooth((o - 0.45) / 0.5);
      const drawCentre = () => {
        if (sv <= 0) return;
        const rT = L * 0.26;
        const th = g.createRadialGradient(fx, fy, 0, fx, fy, rT);
        const al = sv * clamp(A[2] + 0.3);
        th.addColorStop(0, `rgba(255,220,235,${0.75 * al})`);
        th.addColorStop(0.3, `rgba(220,160,190,${0.45 * al})`);
        th.addColorStop(1, "rgba(220,160,190,0)");
        g.fillStyle = th;
        g.beginPath();
        g.arc(fx, fy, rT, 0, TAU);
        g.fill();
        g.lineCap = "round";
        for (let k = 0; k < 6; k++) {
          const phi = (k * Math.PI) / 3 + Math.PI / 6 + 0.08;
          const Rd = add(mul(U, Math.cos(phi)), mul(V, Math.sin(phi)));
          const side = Math.abs(A[2]) < 0.7 && !pal.longStamens ? 0.7 : 1;
          const len = L * (0.6 + ((k * 37 + seed) % 10) / 50) * sv * side;
          const mid = add(mul(A, len * 0.55), mul(Rd, len * 0.14));
          const end = add(mul(A, len * 0.82), mul(Rd, len * 0.52));
          g.strokeStyle = "rgba(252,226,238,0.92)";
          g.lineWidth = 2.4;
          g.beginPath();
          g.moveTo(fx, fy);
          g.quadraticCurveTo(fx + mid[0], fy + mid[1], fx + end[0], fy + end[1]);
          g.stroke();
          g.fillStyle = pal.an;
          g.beginPath();
          g.ellipse(fx + end[0], fy + end[1], L * 0.05, L * 0.02, Math.atan2(end[1], end[0]) + Math.PI / 2, 0, TAU);
          g.fill();
        }
        const pe = add(mul(A, L * 0.74 * sv), mul(U, L * 0.08 * sv));
        g.strokeStyle = "rgba(244,210,228,0.8)";
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(fx + pe[0], fy + pe[1]);
        g.stroke();
        g.fillStyle = "#f9a8d4";
        g.beginPath();
        g.arc(fx + pe[0], fy + pe[1], L * 0.035, 0, TAU);
        g.fill();
      };

      let centreDone = false;
      for (const pt of petals) {
        if (!centreDone && (pt.key ?? 0) > 0.5) {
          drawCentre();
          centreDone = true;
        }
        drawPetal3(g, fx, fy, pt, pal, seed + (pt.k ?? 0), budMix);
      }
      if (!centreDone) drawCentre();
    }

    function budAxis(st: FullStem): [number, number, number] {
      const a = stemAngle(st, 1);
      return norm([Math.cos(a), Math.sin(a), 0.22]);
    }

    function paintScene(t: number) {
      const g = sctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = "#000";
      g.fillRect(0, 0, scene.width, scene.height);

      for (const s of stars) {
        const tw = 0.55 + 0.45 * Math.pow(Math.sin(t * s.sp + s.ph), 2);
        const v = Math.round(255 * s.a * tw);
        g.fillStyle = `rgb(${v},${Math.round(v * 0.92)},${v})`;
        const r = s.big ? SCN * 1.4 : SCN * 0.9;
        g.fillRect(s.x * scene.width - r / 2, s.y * scene.height - r / 2, r, r);
      }

      if (!startedRef.current) return;

      g.setTransform((SCN * S) / cw, 0, 0, (SCN * S) / ch, (SCN * ox) / cw, (SCN * oy) / ch);

      for (const f of world.stayBuds) drawStem(g, f.st, t, flutter(f.seed, t));
      for (const f of world.lilies) drawStem(g, f.st, t, flutter(f.seed, t));

      for (const lf of world.baseLeaves) {
        const p = easeOut((t - lf.start) / lf.dur);
        const rustle = windAmt(t) * 0.02 * Math.sin(t * 1.6 + lf.L);
        if (p > 0) {
          drawLeafAt(g, lf.x + swayX(lf.y, t), lf.y, lf.ang + rustle, lf.L * p, lf.w * (0.5 + 0.5 * p), lf.bend * p);
        }
      }

      for (const f of world.stayBuds) {
        const bp = easeOut((t - f.budStart) / 0.75);
        const dx = swayX(f.y, t) + flutter(f.seed, t);
        if (bp > 0) drawLily3(g, f.x + dx, f.y, budAxis(f.st), f.spin, f.s * bp, 0.03, f.p, f.seed, 1);
      }

      for (const f of world.lilies) {
        const budP = easeOut((t - f.budStart) / 0.6);
        if (budP <= 0) continue;
        const b = clamp((t - f.bloomStart) / f.bloomDur);
        const o = smooth(b / 0.75);
        const L = f.s * lerp(0.5 * budP, 1, easeInOut(b));
        const A0 = norm(mix3(budAxis(f.st), f.axis, smooth((b - 0.1) / 0.8)));
        const dx = swayX(f.y, t) + flutter(f.seed, t);
        const A = norm([A0[0] + dx * 0.004, A0[1], A0[2]]);
        drawLily3(g, f.x + dx, f.y, A, f.spin, L, o, f.p, f.seed, 0, f.axis);
      }
    }

    function makeGL(target: HTMLCanvasElement) {
      const gl = target.getContext("webgl", { antialias: false, alpha: false });
      if (!gl) return null;
      const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
      const fs = `
        precision mediump float;
        uniform sampler2D uScene, uGlyph;
        uniform vec2 uRes, uCell, uGrid;
        uniform float uLevels, uVar;
        float hash(vec2 c){ return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
        vec3 sat(vec3 c, float k){ float l = dot(c, vec3(0.299, 0.587, 0.114)); return clamp(mix(vec3(l), c, k), 0.0, 1.0); }
        void main(){
          vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
          vec2 full = uCell * uGrid;
          vec2 uv = px / full;
          vec2 r1 = 3.0 * uCell / full, r2 = 6.0 * uCell / full;
          vec3 glow = (
            texture2D(uScene, uv + vec2(r1.x, 0.0)).rgb + texture2D(uScene, uv - vec2(r1.x, 0.0)).rgb +
            texture2D(uScene, uv + vec2(0.0, r1.y)).rgb + texture2D(uScene, uv - vec2(0.0, r1.y)).rgb +
            texture2D(uScene, uv + r2 * vec2(0.7, 0.7)).rgb + texture2D(uScene, uv - r2 * vec2(0.7, 0.7)).rgb +
            texture2D(uScene, uv + r2 * vec2(0.7, -0.7)).rgb + texture2D(uScene, uv - r2 * vec2(0.7, -0.7)).rgb
          ) / 8.0;
          glow = sat(glow, 1.0) * 0.05;

          vec2 cell = floor(px / uCell);
          vec3 c = texture2D(uScene, (cell + 0.5) / uGrid).rgb;
          float m = max(c.r, max(c.g, c.b));
          if (m < 0.06) { gl_FragColor = vec4(glow, 1.0); return; }

          float v = pow(m, 0.6);
          float lvl = 1.0 + clamp(floor(v * (uLevels - 1.0) + (hash(cell) - 0.5) * 1.1), 0.0, uLevels - 2.0);
          float vi = floor(hash(cell + 17.31) * uVar);
          float idx = lvl * uVar + vi;
          vec2 lp = (px - cell * uCell) / uCell;
          float g = texture2D(uGlyph, vec2((idx + lp.x) / (uLevels * uVar), lp.y)).r;

          float jit = 0.82 + 0.36 * hash(cell * 1.73 + 5.1);
          vec3 col = sat(c, 1.12) * min(1.0 / m, 1.36) * jit;
          vec3 outc = col * mix(0.3, 1.32, g) + glow;
          gl_FragColor = vec4(outc, 1.0);
        }`;
      function sh(type: number, src: string) {
        const s = gl!.createShader(type)!;
        gl!.shaderSource(s, src);
        gl!.compileShader(s);
        if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(s) || "shader error");
        return s;
      }
      const prog = gl.createProgram()!;
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link error");
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      function tex(unit: number, filter: number) {
        const tx = gl!.createTexture();
        gl!.activeTexture(gl!.TEXTURE0 + unit);
        gl!.bindTexture(gl!.TEXTURE_2D, tx);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, filter);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, filter);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
        return tx;
      }
      tex(0, gl.LINEAR);
      tex(1, gl.NEAREST);
      const U = (n: string) => gl.getUniformLocation(prog, n);
      gl.uniform1i(U("uScene"), 0);
      gl.uniform1i(U("uGlyph"), 1);
      const uRes = U("uRes"),
        uCell = U("uCell"),
        uGrid = U("uGrid"),
        uLevels = U("uLevels"),
        uVar = U("uVar");

      return {
        resize() {
          gl.viewport(0, 0, W, H);
          gl.uniform2f(uRes, W, H);
          gl.uniform2f(uCell, cw, ch);
          gl.uniform2f(uGrid, cols, rows);
          gl.uniform1f(uLevels, LEVELS.length);
          gl.uniform1f(uVar, VAR);
          gl.activeTexture(gl.TEXTURE1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        },
        draw() {
          gl.activeTexture(gl.TEXTURE0);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
      };
    }

    function make2D(target: HTMLCanvasElement) {
      const ctx = target.getContext("2d")!;
      const small = document.createElement("canvas");
      const mctx = small.getContext("2d", { willReadFrequently: true })!;
      const wa = document.createElement("canvas");
      const wctx = wa.getContext("2d")!;
      return {
        resize() {
          small.width = cols;
          small.height = rows;
          wa.width = atlas.width;
          wa.height = atlas.height;
          const id = actx.getImageData(0, 0, atlas.width, atlas.height);
          for (let i = 0; i < id.data.length; i += 4) {
            id.data[i + 3] = 110 + id.data[i] * 0.57;
            id.data[i] = id.data[i + 1] = id.data[i + 2] = 255;
          }
          wctx.putImageData(id, 0, 0);
        },
        draw() {
          mctx.drawImage(scene, 0, 0, cols, rows);
          const img = mctx.getImageData(0, 0, cols, rows);
          const d = img.data;
          ctx.globalCompositeOperation = "source-over";
          ctx.clearRect(0, 0, W, H);
          const n = LEVELS.length;
          for (let y = 0, k = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++, k++) {
              const i = k * 4;
              const m = Math.max(d[i], d[i + 1], d[i + 2]);
              if (m < 15) {
                d[i + 3] = 0;
                continue;
              }
              const v = Math.pow(m / 255, 0.6);
              const lvl = 1 + Math.floor(clamp(v * (n - 1), 0, n - 2));
              const idx = lvl * VAR + ((x * 7 + y * 13) % VAR);
              ctx.drawImage(wa, idx * cw, 0, cw, ch, x * cw, y * ch, cw, ch);
              const f = Math.min(255 / m, 1.4);
              d[i] *= f;
              d[i + 1] *= f;
              d[i + 2] *= f;
              d[i + 3] = 255;
            }
          }
          mctx.putImageData(img, 0, 0);
          ctx.globalCompositeOperation = "source-in";
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(small, 0, 0, cols * cw, rows * ch);
          ctx.globalCompositeOperation = "destination-over";
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, W, H);
          ctx.globalCompositeOperation = "source-over";
        },
      };
    }

    updateLayout();
    let out: { resize: () => void; draw: () => void } | null = null;
    try {
      out = makeGL(cv);
    } catch {
      out = null;
    }
    if (!out) out = make2D(cv);
    out.resize();

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let t0 = performance.now();
    let wasStarted = startedRef.current;
    let rafId = 0;
    let lastNow = 0,
      ema = 16,
      frames = 0;

    function watchSpeed(now: number) {
      if (lastNow) {
        const dt = Math.min(200, now - lastNow);
        ema = ema * 0.9 + dt * 0.1;
        if (++frames > 45 && ema > 30 && qualityDrop < 2) {
          qualityDrop++;
          frames = 0;
          ema = 16;
          updateLayout();
          out?.resize();
        }
      }
      lastNow = now;
    }

    function frame(now: number) {
      if (startedRef.current && !wasStarted) {
        wasStarted = true;
        t0 = now;
      }
      if (!startedRef.current) {
        paintScene(now / 1000);
        out?.draw();
        rafId = requestAnimationFrame(frame);
        return;
      }
      watchSpeed(now);
      const t = reduce ? GROW_END + 1 : (now - t0) / 1000;
      paintScene(t);
      out?.draw();
      if ((t >= GROW_END - 0.5 || reduce) && !bloomReportedRef.current) {
        bloomReportedRef.current = true;
        onBloomRef.current?.();
      }
      if (!reduce) rafId = requestAnimationFrame(frame);
    }

    const onResize = () => {
      updateLayout();
      out?.resize();
      if (reduce && startedRef.current) {
        paintScene(GROW_END + 1);
        out?.draw();
      }
    };

    const replay = () => {
      if (!startedRef.current) return;
      t0 = performance.now();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target !== cv) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        replay();
      }
    };

    window.addEventListener("resize", onResize);
    cv.addEventListener("pointerdown", replay);
    cv.addEventListener("keydown", onKeyDown);
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      cv.removeEventListener("pointerdown", replay);
      cv.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return createElement("canvas", {
    ref: canvasRef,
    tabIndex: 0,
    className: `ascii-bouquet-canvas ${className}`.trim(),
    "aria-label": "An animated bouquet of pink lilies drawn in colored ASCII characters. Click or press Enter to replay the bloom.",
  });
}
