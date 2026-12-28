// Runs a full-size color shader. Cut down from MeiUI's shader-canvas: no Motion or Tailwind, and no edge smoothing, which soft shaders don't need.
import { useEffect, useRef, useState } from "react";

const vertex = "attribute vec2 pos; void main() { gl_Position = vec4(pos, 0.0, 1.0); }";

const before = `
precision highp float;
uniform vec2 size;
uniform float time, ratio, count, grain; // ratio is canvas pixels per CSS px, grain is 0 to 1
uniform vec3 colors[6];
uniform vec3 cursor;

float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// blends light, not hex values, so mixes stay bright instead of going muddy
vec3 palette(float v) {
  v = clamp(v, 0.0, 1.0) * (count - 1.0);
  vec3 c = colors[0] * colors[0];
  for (int i = 1; i < 6; i++) if (float(i) < count) c = mix(c, colors[i] * colors[i], smoothstep(0.0, 1.0, v - float(i - 1)));
  return sqrt(c);
}
// 1 at the cursor, fading out over "far" CSS px; 0 without one
float touch(vec2 px, float far) { vec2 d = (px - cursor.xy) / (far * ratio); return cursor.z * exp(-dot(d, d)); }
// where the cursor is, seen from the middle: -1 to 1 at the edges; 0 without one
vec2 gaze() { return (cursor.xy / size * 2.0 - 1.0) * cursor.z; }
`;

const after = `
void main() {
  vec3 c = shade(gl_FragCoord.xy);
  // stronger where it is bright, like film; the small fixed part hides color banding
  float amount = 0.02 + 0.16 * grain * (0.3 + max(c.r, max(c.g, c.b)));
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) * amount, 1.0);
}`;

const MAX_PIXELS = 2.5e6; // soft light looks the same drawn smaller, and phones and 4K screens stay cool
const FRAME = 1000 / 30 - 4; // ms; the motion is too slow to need more than 30 frames a second

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

type ShaderCanvasProps = {
  /** GLSL defining `vec3 shade(vec2 px)`. Uniforms named in `values` must be declared in it, except `grain`. */
  shade: string;
  /** One to six #RRGGBB colors. */
  colors: string[];
  values: Record<string, number>;
  /** Fills `cursor`: x and y in canvas pixels, y up, then how present it is, 0 to 1. */
  pointer: boolean;
  speed: number;
};

export function ShaderCanvas({ shade, colors, values, pointer, speed }: ShaderCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [restored, setRestored] = useState(0);
  const settings = JSON.stringify({ colors, values }); // compared by content: callers pass new objects every render

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, depth: false });
    if (!canvas || !gl) return; // no WebGL: the page's own dark color shows instead

    const stop = new AbortController();
    const { signal } = stop;
    // the browser can drop the GPU context (sleep, too many canvases); rebuild when it comes back
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal });
    canvas.addEventListener("webglcontextrestored", () => setRestored((n) => n + 1), { signal });

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, before + shade + after]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return () => stop.abort(); // context lost right now
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const buffer = gl.createBuffer();
    let frame = 0;

    const start = () => {
      if (gl.isContextLost()) return;
      // asked again and again instead of waited for, so the page never stands still
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
        frame = requestAnimationFrame(start);
        return;
      }
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        return;
      }
      const at = (name: string) => gl.getUniformLocation(program, name);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle that covers it all
      const pos = gl.getAttribLocation(program, "pos");
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

      const { colors, values } = JSON.parse(settings) as Pick<ShaderCanvasProps, "colors" | "values">;
      gl.uniform3fv(at("colors"), colors.flatMap(rgb));
      gl.uniform1f(at("count"), colors.length);
      for (const [name, value] of Object.entries(values)) gl.uniform1f(at(name), value);
      const clock = at("time"), cursor = at("cursor"), sizeAt = at("size"), ratioAt = at("ratio");

      let time = 8; // starts mid-flow
      const hand = { x: 0, y: 0, power: 0 }; // 0 to 1 of the canvas, y down; power is how present it is
      let finger: { x: number; y: number } | null = null;

      const draw = () => {
        gl.uniform1f(clock, time);
        gl.uniform3f(cursor, hand.x * canvas.width, (1 - hand.y) * canvas.height, hand.power);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      const resize = new ResizeObserver(() => {
        const { clientWidth: w, clientHeight: h } = canvas;
        const ratio = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / Math.max(1, w * h)));
        canvas.width = Math.max(1, Math.round(w * ratio));
        canvas.height = Math.max(1, Math.round(h * ratio));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(sizeAt, canvas.width, canvas.height);
        gl.uniform1f(ratioAt, ratio);
        draw(); // resizing clears the canvas
        canvas.style.opacity = "1";
      });
      resize.observe(canvas);
      signal.addEventListener("abort", () => resize.disconnect());

      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      if (pointer) {
        const track = (e: PointerEvent) => {
          finger = { x: e.clientX / innerWidth, y: e.clientY / innerHeight };
        };
        const gone = () => {
          finger = null;
        };
        addEventListener("pointermove", track, { signal, passive: true });
        addEventListener("pointerdown", track, { signal, passive: true });
        addEventListener("pointercancel", gone, { signal }); // a swipe that turned into a scroll
        document.documentElement.addEventListener("pointerleave", gone, { signal });
      }

      let last = performance.now();
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        if (now - last < FRAME) return;
        const step = Math.min(100, now - last) / 1000; // capped, so coming back to the tab doesn't jump
        last = now;
        time += step * speed;
        if (finger && hand.power < 0.05) Object.assign(hand, finger); // appears where the finger is, not where it left
        else if (finger) {
          const pull = 1 - Math.exp(-step * 5);
          hand.x += (finger.x - hand.x) * pull;
          hand.y += (finger.y - hand.y) * pull;
        }
        hand.power += ((finger ? 1 : 0) - hand.power) * (1 - Math.exp(-step * 2));
        draw();
      };
      frame = requestAnimationFrame(tick);
    };
    start();

    return () => {
      stop.abort();
      cancelAnimationFrame(frame);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, [shade, settings, pointer, speed, restored]);

  return <canvas ref={ref} className="shader-canvas" aria-hidden="true" />;
}
