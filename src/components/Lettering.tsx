import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { typedBy, typingTimes } from "../lib/typing.ts";

const START = 350; // ms: the page comes to rest first

/** Whether an element is at the middle of the screen, like the page number counts. However tall it is, it gets there. */
function useOnScreen(ref: RefObject<Element | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => setOn(entries[entries.length - 1].isIntersecting), { rootMargin: "-49% 0px" });
    seen.observe(ref.current!);
    return () => seen.disconnect();
  }, [ref]);
  return on;
}

/** Handwriting that writes itself, from left to right, once `now` is true. It keeps its place until then. */
function Written({ now, children }: { now: boolean; children: ReactNode }) {
  return <span className={`written${now ? " now" : ""}`}>{children}</span>;
}

/** One page of the letter, typed where it will stay. A tap, or going on, finishes it at once. */
export function NotePage({ text, highlight, signature }: { text: string; highlight: string; signature?: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const onScreen = useOnScreen(ref);
  const times = useMemo(() => typingTimes(text), [text]);
  const [typed, setTyped] = useState(0);
  const begun = useRef(false);
  const done = typed >= times.length;

  useEffect(() => {
    if (done) return;
    // she went on: it is all there when she comes back
    if (!onScreen) return void (begun.current && setTyped(times.length));
    begun.current = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setTyped(times.length);
    // by the clock, not by counting: a slow phone skips characters instead of falling behind
    const from = performance.now() + START;
    let frame = requestAnimationFrame(function type(now) {
      setTyped((was) => Math.max(was, typedBy(times, now - from)));
      if (now - from < times[times.length - 1]) frame = requestAnimationFrame(type);
    });
    return () => cancelAnimationFrame(frame);
  }, [onScreen, done, times]);

  const all = Array.from(text), from = Array.from(text.slice(0, text.indexOf(highlight))).length, to = from + Array.from(highlight).length;
  if (all[from + 1] === " ") all[from + 1] = "\u00a0"; // or the "I" of "I will" hangs alone at the end of a line
  /** Characters a to b: those still to come are there but unseen, so nothing moves while it types. */
  const piece = (a: number, b: number) => {
    const cut = Math.min(b, Math.max(a, typed));
    const here = !done && typed >= a && (typed < b || b === all.length);
    const show = (from: number, to: number) => all.slice(from, to).join("");
    return (
      <>
        {show(a, cut)}
        {here && <span className="caret" />}
        <span className="unwritten">{show(cut, b)}</span>
      </>
    );
  };

  return (
    <section ref={ref} className={`screen note${all.length < 40 ? " brief" : ""}`} onClick={() => setTyped(times.length)}>
      <p>
        <span className="for-readers">{text}</span>
        <span aria-hidden="true">
          {piece(0, from)}
          <em className={typed >= to ? "said" : ""}>{piece(from, to)}</em>
          {piece(to, all.length)}
        </span>
      </p>
      {signature && (
        <p className="signature">
          <Written now={done}>{signature}</Written>
        </p>
      )}
    </section>
  );
}

/** The last page: both names write themselves the first time she gets there. */
export function ClosingPage({ names, children }: { names: string; children: ReactNode }) {
  const ref = useRef<HTMLElement | null>(null);
  const onScreen = useOnScreen(ref);
  const [seen, setSeen] = useState(false);
  if (onScreen && !seen) setSeen(true);
  return (
    <section ref={ref} className="screen closing">
      <h2>
        <Written now={seen}>{names}</Written>
      </h2>
      {children}
    </section>
  );
}
