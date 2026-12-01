export const TAU = Math.PI * 2;

export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};
export const easeOut = (t: number): number => {
  const c = clamp(t);
  return 1 - Math.pow(1 - c, 3);
};
export const easeInOut = (t: number): number => {
  const c = clamp(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export function mulberry(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const add = (a: number[], b: number[]): [number, number, number] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: number[], s: number): [number, number, number] => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: number[], b: number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: number[], b: number[]): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: number[]): [number, number, number] => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix3 = (a: number[], b: number[], t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const LIGHT = norm([-0.45, -0.65, 0.65]);

export function mixHex(h1: string, h2: string, t: number): string {
  const a = parseInt(h1.slice(1), 16);
  const b = parseInt(h2.slice(1), 16);
  const ch = (sh: number) => Math.round(lerp((a >> sh) & 255, (b >> sh) & 255, t));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export interface StemCurve {
  bx: number;
  by: number;
  cx: number;
  cy: number;
  x: number;
  y: number;
}

export function stemPoint(st: StemCurve, u: number): [number, number] {
  const a = 1 - u;
  return [
    a * a * st.bx + 2 * a * u * st.cx + u * u * st.x,
    a * a * st.by + 2 * a * u * st.cy + u * u * st.y,
  ];
}

export function stemAngle(st: StemCurve, u: number): number {
  const dx = 2 * (1 - u) * (st.cx - st.bx) + 2 * u * (st.x - st.cx);
  const dy = 2 * (1 - u) * (st.cy - st.by) + 2 * u * (st.y - st.cy);
  return Math.atan2(dy, dx);
}

export const windAmt = (t: number): number => smooth((t - 2.9) / 1.6);

export function swayX(y: number, t: number): number {
  const w = windAmt(t);
  const h = clamp(-y / 1100, 0, 1.2);
  if (w <= 0 || h <= 0) return 0;
  const ph = -y * 0.0016;
  const gust =
    Math.sin(t * 1.2 - ph) * 0.6 +
    Math.sin(t * 2.2 - ph * 1.6 + 1.3) * 0.22 +
    Math.sin(t * 0.53 + 0.7) * 0.35;
  return w * 11 * Math.pow(h, 1.5) * gust;
}

export const flutter = (seed: number, t: number): number => windAmt(t) * 2 * Math.sin(t * 2.4 + seed);

export function frame3(A: number[], spin: number): [[number, number, number], [number, number, number]] {
  const ref = norm(mix3([0, 0, 1], [0, -1, 0], smooth((Math.abs(A[2]) - 0.75) / 0.22)));
  const U = norm(cross(A, ref));
  const V = cross(A, U);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return [add(mul(U, c), mul(V, s)), add(mul(U, -s), mul(V, c))];
}

export function rotTo(v: number[], from: number[], to: number[]): [number, number, number] {
  const k0 = cross(from, to);
  const sn = Math.hypot(k0[0], k0[1], k0[2]);
  const cs = dot(from, to);
  if (sn < 1e-6) return [v[0], v[1], v[2]];
  const k = mul(k0, 1 / sn);
  return add(add(mul(v, cs), mul(cross(k, v), sn)), mul(k, dot(k, v) * (1 - cs)));
}

export const PN = 16;
export const BANDS = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];

export interface BuiltPetal {
  ctr: [number, number, number][];
  hws: number[];
  nrm: [number, number, number][];
  T: [number, number, number];
  at: (i: number, v: number) => [number, number, number];
  cup: number;
  fold: number;
  z: number;
  nMid: [number, number, number];
  k?: number;
  key?: number;
  tone?: number;
}

export function buildPetal(
  A: number[],
  U: number[],
  V: number[],
  phi: number,
  L: number,
  hwMax: number,
  thB: number,
  thT: number,
  cup: number,
  twist: number,
  fold: number
): BuiltPetal {
  const Rd = add(mul(U, Math.cos(phi)), mul(V, Math.sin(phi)));
  const T = add(mul(U, -Math.sin(phi)), mul(V, Math.cos(phi)));
  const ctr: [number, number, number][] = [];
  const hws: number[] = [];
  const nrm: [number, number, number][] = [];
  let p: [number, number, number] = [0, 0, 0];
  for (let i = 0; i <= PN; i++) {
    const u = i / PN;
    const th = lerp(thB, thT, Math.pow(u, 1.45));
    const d = add(mul(A, Math.cos(th)), mul(Rd, Math.sin(th)));
    const n = add(mul(A, Math.sin(th)), mul(Rd, -Math.cos(th)));
    const m = 0.38;
    const hw =
      hwMax *
      ((u < m ? Math.pow(Math.sin((Math.PI / 2) * (u / m)), 0.8) : Math.pow((1 - u) / (1 - m), 0.8)) +
        0.14 * (1 - u));
    ctr.push(add(p, mul(T, twist * L * u * u * u)));
    hws.push(hw);
    nrm.push(n);
    p = add(p, mul(d, L / PN));
  }
  const at = (i: number, v: number): [number, number, number] =>
    add(add(ctr[i], mul(T, hws[i] * v)), mul(nrm[i], (cup * v * v + fold * Math.abs(v)) * hws[i]));
  let z = 0;
  for (const q of ctr) z += q[2];
  return { ctr, hws, nrm, T, at, cup, fold, z: z / ctr.length, nMid: nrm[Math.round(PN * 0.45)] };
}

export function computeGridLayout(width: number, height: number, dpr: number, qualityDrop = 0) {
  const safeDpr = clamp(dpr || 1, 1, 2);
  const W = Math.max(1, Math.round(Math.max(1, width) * safeDpr));
  const H = Math.max(1, Math.round(Math.max(1, height) * safeDpr));
  const RES = 0.16;
  const Hb = H * (1 - RES);
  const S = Math.max(0.05, Math.min(W / 960, Hb / 1330));
  const ox = W / 2;
  const oy = H * RES + Hb / 2 + 545 * S + Math.max(0, (Hb - 1330 * S) / 2) * 0.6;
  const bottom = (H - oy) / S + 40;
  const ch = Math.max(5, Math.round((1180 * S) / (260 / (1 + 0.38 * qualityDrop))));
  const cw = Math.max(3, Math.round(ch * 0.78));
  const cols = Math.max(1, Math.ceil(W / cw));
  const rows = Math.max(1, Math.ceil(H / ch));
  return { W, H, cw, ch, cols, rows, S, ox, oy, bottom };
}

export function computeReelStripPlan(
  aspects: number[],
  rowHeight: number,
  targetSpan: number,
  itemGap: number,
  minAspect = 0.6,
  maxAspect = 2.0
): { items: Array<{ index: number; width: number }>; totalSpan: number } {
  if (!aspects.length) return { items: [], totalSpan: 0 };
  const safeHeight = Math.max(24, rowHeight);
  const hi = Math.max(0.2, maxAspect);
  const lo = clamp(minAspect, 0.2, hi);
  const items: Array<{ index: number; width: number }> = [];
  let totalSpan = 0;
  let count = 0;
  while ((totalSpan < targetSpan || items.length < 3) && count < 64) {
    const index = count % aspects.length;
    const rawAspect = aspects[index] || 1.4;
    const width = Math.round(safeHeight * clamp(rawAspect, lo, hi));
    items.push({ index, width });
    totalSpan += width + itemGap;
    count += 1;
  }
  return { items, totalSpan };
}


