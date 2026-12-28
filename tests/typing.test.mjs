import test from "node:test";
import assert from "node:assert/strict";
import { typedBy, typingTimes } from "../src/lib/typing.ts";
import { NOTE_PARTS } from "../src/data/greeting.ts";

test("every note is typed to its last character, and none keeps her waiting", () => {
  for (const part of NOTE_PARTS) {
    const times = typingTimes(part);
    assert.equal(times.length, Array.from(part).length);
    assert.ok(times.every((t, i) => i === 0 || t > times[i - 1]));
    assert.ok(times.at(-1) < 5500, `${times.at(-1)} ms for "${part.slice(0, 20)}…"`);
    assert.equal(typedBy(times, 0), 0);
    assert.equal(typedBy(times, times.at(-1)), times.length);
    assert.equal(typedBy(times, 1e9), times.length);
  }
});

test("it breathes after a comma, longer after a full stop, and not inside a word", () => {
  const gap = (text, i) => { const t = typingTimes(text); return t[i] - t[i - 1]; };
  assert.ok(gap("one, two", 4) > gap("one two", 3));
  assert.ok(gap("one. two", 4) > gap("one, two", 4));
  assert.equal(gap("one two", 1), gap("one two", 5));
});
