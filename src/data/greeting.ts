export interface LilyPalette {
  c: [string, string, string];
  an: string;
  fk: string | null;
  rays?: boolean;
  longStamens?: boolean;
}

export type PinkLilyKey =
  | "stargazer"
  | "blush"
  | "rose"
  | "softPink"
  | "coralPink"
  | "creamPink"
  | "magenta"
  | "raspberry"
  | "budgreen"
  | "budpink";

export const GREETING = {
  recipient: "Steffi",
  title: "Happy 1st Anniversary, Steffi",
  note: `Happy 1st anniversary baby! I love you so much, thank you for always choosing to stay. Like what the music says "At kahit madalas na tayong 'di magkasunduan, Ikaw pa rin ang uuwian", I will always choose you no matter the situation. Love na love ikaw lagi ni dodong, I love you, I will never get tired of telling you how much I love you.`,
  signature: "— Dodong",
  ctaGallery: "Our Memories →",
  ctaBack: "← Back to Bouquet",
  coverLine: "issue one · tap to open",
  closing: "Madam baby & Dodong",
  again: "read it again",
} as const;

// one screen each; split at sentence ends so the note itself is never retyped
export const NOTE_PARTS: string[] = GREETING.note.split(/(?<=[!.]) (?=I love|Like|Love)/);
export const NOTE_HIGHLIGHTS: string[] = ["anniversary baby", "always choosing", "I will always choose you", "never get tired"];

export const PINK_LILY_PALETTES: Record<PinkLilyKey, LilyPalette> = {
  stargazer: { c: ["#5c0632", "#d82b82", "#ff9ec8"], an: "#f4b840", fk: "#4a0424", rays: false },
  blush:     { c: ["#6e2246", "#f08cae", "#ffe4ef"], an: "#d97a2b", fk: "#6b1d3e", rays: false },
  rose:      { c: ["#520925", "#c91e63", "#ff7eb3"], an: "#f6c444", fk: "#3d0419", rays: false },
  softPink:  { c: ["#7c3f58", "#f4a6c4", "#fff0f6"], an: "#c86d28", fk: "#692440", rays: true },
  coralPink: { c: ["#6b182b", "#e65c84", "#ffc2d4"], an: "#f0b840", fk: "#4d0c1d", rays: true },
  creamPink: { c: ["#8c6270", "#f7d4e0", "#fff7fa"], an: "#b05822", fk: "#7a3b52", rays: false },
  magenta:   { c: ["#4a0836", "#b81d8c", "#f27ce5"], an: "#f5c048", fk: "#380328", rays: false, longStamens: true },
  raspberry: { c: ["#3d051c", "#961447", "#e05a8e"], an: "#ffd24c", fk: "#2b0212", rays: false, longStamens: true },
  budgreen:  { c: ["#2a6a26", "#4caa40", "#8ad870"], an: "#e0a020", fk: null, rays: false },
  budpink:   { c: ["#2e5e22", "#a82258", "#e86496"], an: "#e0a020", fk: null, rays: false },
};

// x, y, petal length, palette, final facing direction [x,y,z], spin, opening order
export const LILY_DEFS: Array<[number, number, number, PinkLilyKey, [number, number, number], number, number]> = [
  [   19, -1000, 170, "coralPink", [ 0.00, -0.55, 0.83], 0.35, 4],
  [ -186,  -894, 175, "creamPink", [-0.42, -0.42, 0.80], 0.10, 6],
  [  206,  -900, 175, "blush",     [ 0.45, -0.40, 0.80], 0.55, 8],
  [ -274,  -820, 100, "softPink",  [-0.88, -0.30, 0.37], 0.20, 9],
  [  289,  -810, 100, "coralPink", [ 0.88, -0.30, 0.37], 0.80, 10],
  [ -258,  -680, 210, "blush",     [-0.74, -0.05, 0.67], 0.45, 7],
  [  250,  -662, 215, "magenta",   [ 0.80, -0.20, 0.56], 0.15, 5],
  [ -276,  -335, 192, "softPink",  [-0.76,  0.10, 0.64], 0.60, 11],
  [  271,  -300, 168, "raspberry", [ 0.75,  0.20, 0.63], 0.30, 12],
  [  140,  -505, 265, "creamPink", [ 0.20, -0.10, 0.97], 0.25, 2],
  [ -146,  -535, 250, "stargazer", [-0.22, -0.15, 0.96], 0.70, 1],
  [  -21,  -800, 250, "rose",      [ 0.00, -0.30, 0.95], 0.52, 0],
  [    0,  -325, 245, "blush",     [ 0.00,  0.05, 1.00], 0.05, 3],
];

export const STAY_BUDS: Array<[number, number, number, PinkLilyKey]> = [
  [ -52, -1028, 70, "budgreen"],
  [ 104, -1036, 80, "budpink"],
];

// Drop your own photos into public/photos/ and list them here; add caption: "..." for a line under one
export const PHOTOS: { src: string; caption?: string }[] = [
  { src: "/photos/photo-1.jpg" },
  { src: "/photos/photo-2.jpg" },
  { src: "/photos/photo-3.jpg" },
  { src: "/photos/photo-4.png" },
  { src: "/photos/photo-5.jpeg" },
  { src: "/photos/photo-6.jpeg" },
  { src: "/photos/photo-7.jpeg" },
  { src: "/photos/photo-8.jpeg" },
  { src: "/photos/photo-9.jpeg" },
  { src: "/photos/photo-10.jpeg" },
];
