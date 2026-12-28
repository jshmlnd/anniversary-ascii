import { ShaderCanvas } from "./ShaderCanvas.tsx";

/** The night, dust far from the light, dust near it, and the stars at its heart. */
const stardustColors = ["#0b0710", "#9a1648", "#ff8298", "#fff0dc"];

const shade = `
uniform float intensity;

vec3 add(vec3 under, vec3 light, float much) {
  much = 1.0 - exp(-max(0.0, much));
  return 1.0 - (1.0 - under) * (1.0 - light * much);
}

// turned between the sizes, or a grid shows
float cloud(vec2 p) {
  float sum = 0.0, much = 0.5;
  for (int i = 0; i < 5; i++) { sum += much * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; much *= 0.5; }
  return sum;
}

// fine stars, one at most per cell; "many" is how likely, "cell" is in CSS px
float specks(vec2 px, float cell, float many, float seed) {
  vec2 p = px / (cell * ratio), i = floor(p), f = p - i;
  float some = hash(i + seed), big = hash(i + seed + 71.0);
  if (some > many) return 0.0;
  vec2 middle = 0.12 + 0.76 * vec2(hash(i + seed + 13.0), hash(i + seed + 37.0));
  float d = length(f - middle) * cell; // in CSS px
  return exp(-d * d / (0.22 + 0.6 * big * big * big)) * (0.15 + 0.85 * big * big) * (0.75 + 0.25 * sin(time * (0.4 + big) + some * 900.0));
}

vec3 shade(vec2 px) {
  // the cursor stirs the dust: a slow whirl around it, gone a hand's width away
  vec2 stir = px - cursor.xy;
  float turn = 1.5 * touch(px, 150.0), co = cos(turn), si = sin(turn);
  px = cursor.z > 0.0 ? cursor.xy + mat2(co, si, -si, co) * stir : px;

  float unit = 0.5 * length(size);          // the corners are 1 away from the middle, on a phone as on a desktop
  vec2 corner = vec2(-0.5, 0.5) * size / unit, dir = -corner; // top left: the one corner no screen puts text in
  vec2 p = (px - 0.5 * size) / unit;
  vec2 o = p - corner * vec2(0.94, 1.06) + 0.035 * gaze(); // from the core, just outside the frame
  float u = dot(o, dir), v = dot(o, vec2(-dir.y, dir.x)), away = length(o);

  // the river: bent slowly, wider the farther it has come
  float t = time * 0.02;
  v += 0.13 * sin(u * 2.3 + 0.5) + 0.16 * (noise(vec2(u * 1.7 - t, 4.0)) - 0.5);
  vec2 q = vec2(u * 1.7 - t, v * 3.4);
  q += 1.0 * (vec2(noise(q * 1.4 + 3.0), noise(q * 1.4 + 17.0)) - 0.5);
  float wide = 0.17 + 0.13 * u;
  float band = exp(-v * v / (wide * wide));

  float body = cloud(q * 1.3);
  float lit = clamp(0.5 + 3.2 * (body - cloud(q * 1.3 - vec2(0.13, 0.0))), 0.0, 1.0); // the side that faces the core
  float lane = smoothstep(0.44, 0.66, cloud(q * vec2(1.1, 2.0) + 30.0)) * exp(-pow((v - 0.02) / (0.75 * wide), 2.0)); // dark dust in front

  vec3 g = exp(-away / vec3(0.12, 0.36, 0.9));
  float light = 1.0 * g.x + 0.62 * g.y + 0.4 * g.z;
  float dust = band * smoothstep(0.16, 0.7, body) * mix(0.45, 1.35, lit) + 0.10 * band;
  float l = light * (dust + 0.16 * g.y) * (1.0 - 0.86 * lane) * intensity;
  l = 0.85 * (1.0 - exp(-l / 0.85)); // never burns out, however the dust drifts

  vec3 c = colors[0];
  c = add(c, palette(0.333), l * 2.4);
  c = add(c, palette(0.667), l * l * 2.6);
  c = add(c, palette(1.0), pow(l, 4.0) * 2.2);

  float near = band * (1.0 - 0.8 * lane) * (0.25 + 0.75 * smoothstep(0.25, 0.7, body));
  float s = 0.9 * specks(px + 4.0 * ratio * gaze(), 6.0, 0.38 * near, 0.0) * near + 1.6 * specks(px + 7.0 * ratio * gaze(), 14.0, 0.02 + 0.34 * near, 200.0) + 1.5 * specks(px + 10.0 * ratio * gaze(), 34.0, 0.12 + 0.3 * near, 400.0);
  return add(c, mix(palette(0.667), palette(1.0), 0.65), s * (0.45 + 1.5 * light) * intensity);
}`;

type StardustProps = {
  /** Four hex colors, as in stardustColors. */
  colors?: string[];
  /** How bright the river is: 1 is normal, 0 turns it off. */
  intensity?: number;
  /** Film grain, 0 to 1. */
  grain?: number;
  /** The view shifts with the cursor, near dust more than far stars. */
  interactive?: boolean;
  /** 1 is normal, 0 freezes it. */
  speed?: number;
};

/** A river of rose stardust, lit from just outside the top left corner. */
export default function Stardust({ colors = stardustColors, intensity = 1, grain = 0.3, interactive = true, speed = 1 }: StardustProps) {
  return <ShaderCanvas shade={shade} colors={colors} values={{ intensity, grain }} pointer={interactive} speed={speed} />;
}
