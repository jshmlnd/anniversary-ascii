import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { Photo } from "./ReelGallery.tsx";

/** A photo's place in the window: its middle, its size, and how far it is turned, in radians. */
export type Spot = { x: number; y: number; width: number; height: number; turn: number; radius: number };

const OUT = { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }; // out of the reel: quick, with a long smooth stop
const BACK = { duration: 260, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" };
const AWAY = 100; // px a photo has to be pulled to count; a flick counts sooner

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One photo, whole and in full color. Swipe or use the arrow keys for the next one; pull it up or down, or press Escape, to put it back. */
export default function PhotoViewer({ photos, start, spotOf, onClosed }: { photos: Photo[]; start: number; spotOf: (index: number) => Spot | null; onClosed: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const veil = useRef<HTMLDivElement | null>(null);
  const picture = useRef<HTMLImageElement | null>(null);
  const leaving = useRef(false);
  const dragged = useRef(false); // the click that ends a drag means nothing
  const drag = useRef<{ id: number; x: number; y: number; axis: "x" | "y" | null; dx: number; dy: number; time: number; speed: number } | null>(null);
  const [{ index, dir, before }, setAt] = useState({ index: start, dir: 0, before: -1 });
  const many = photos.length > 1;
  const altOf = (i: number) => photos[i].caption ?? `Photo ${i + 1} of Steffi and Dodong`;

  /** The picture as it sits in the reel: scaled down, moved there, turned, and cropped like the small one. */
  const inPlace = useCallback((i: number): Keyframe | null => {
    const spot = spotOf(i), img = picture.current;
    if (!spot || !img?.offsetWidth) return null;
    const { offsetWidth: w, offsetHeight: h } = img;
    const box = img.parentElement!.getBoundingClientRect();
    const by = Math.max(spot.width / w, spot.height / h);
    const cropY = Math.max(0, (h - spot.height / by) / 2), cropX = Math.max(0, (w - spot.width / by) / 2);
    return {
      transform: `translate(${spot.x - box.x - box.width / 2}px, ${spot.y - box.y - box.height / 2}px) rotate(${spot.turn}rad) scale(${by})`,
      clipPath: `inset(${cropY}px ${cropX}px round ${spot.radius / by}px)`,
    };
  }, [spotOf]);

  useLayoutEffect(() => {
    const box = dialog.current!;
    if (!box.open) box.showModal();
    box.focus(); // not the close button, which would light up after a tap
    if (reduced()) return;
    const grow = () => {
      const from = inPlace(start);
      if (from) picture.current?.animate([from, { transform: "none", clipPath: "inset(0px 0px round 12px)" }], OUT);
    };
    // the reel has it already, so its size is nearly always known at once
    if (picture.current?.complete) grow();
    else picture.current?.addEventListener("load", grow, { once: true });
    veil.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, []);

  useLayoutEffect(() => {
    if (picture.current) picture.current.style.translate = ""; // it may have been swiped away before
    veil.current!.style.opacity = "";
  }, [index]);

  useEffect(() => {
    for (const by of [1, -1]) new Image().src = photos[(index + by + photos.length) % photos.length].src; // the next one is there at once
  }, [photos, index]);

  const close = () => {
    if (leaving.current) return;
    leaving.current = true;
    const img = picture.current;
    const done = () => {
      dialog.current?.close(); // gives the focus back
      onClosed();
    };
    if (!img || reduced()) return done();
    dialog.current?.setAttribute("data-leaving", "");
    veil.current?.animate([{}, { opacity: 0 }], { ...BACK, fill: "forwards" });
    const to = inPlace(index) ?? { transform: "scale(0.9)", opacity: 0 };
    img.animate([{}, { ...to, translate: "0 0" }], { ...BACK, fill: "forwards" }).finished.then(done, done);
  };

  const step = (by: number) => {
    if (many && !leaving.current) setAt(({ index }) => ({ index: (index + by + photos.length) % photos.length, dir: by, before: index }));
  };

  const letGo = (counts: boolean) => {
    const held = drag.current, img = picture.current;
    drag.current = null;
    if (!held?.axis || !img) return;
    const far = held.axis === "x" ? held.dx : held.dy;
    const enough = counts && (Math.abs(far) > AWAY || (Math.abs(far) > 20 && Math.abs(held.speed) > 0.5 && Math.sign(held.speed) === Math.sign(far)));
    if (enough && held.axis === "y") return close();
    if (enough && many) return step(far < 0 ? 1 : -1);
    const was = getComputedStyle(img).translate;
    img.style.translate = "";
    veil.current!.style.opacity = "";
    if (!reduced()) img.animate([{ translate: was }, { translate: "0 0" }], BACK);
  };

  const slide = (i: number, current: boolean) => (
    <div key={i} className={`viewer-slide${current ? (before < 0 ? "" : " comes") : " goes"}`} style={{ "--dir": dir } as CSSProperties} aria-hidden={!current}>
      <img ref={current ? picture : undefined} src={photos[i].src} alt={current ? altOf(i) : ""} draggable={false} />
    </div>
  );

  return createPortal(
    <dialog
      ref={dialog}
      className="viewer"
      tabIndex={-1}
      aria-label="Photo"
      onCancel={(e) => {
        e.preventDefault(); // Escape and Android's back button put it back the slow way too
        close();
      }}
      onClose={() => {
        if (!leaving.current) onClosed(); // the browser closed it by itself
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
      onClick={(e) => {
        if (!dragged.current && !(e.target as Element).closest("img, button")) close();
      }}
    >
      <div ref={veil} className="viewer-veil" />
      <div
        className="viewer-stage"
        onPointerDown={(e) => {
          dragged.current = false;
          if (e.button || drag.current || leaving.current) return;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, dx: 0, dy: 0, time: e.timeStamp, speed: 0 };
        }}
        onPointerMove={(e) => {
          const held = drag.current, img = picture.current;
          if (held?.id !== e.pointerId || !img) return;
          const dx = e.clientX - held.x, dy = e.clientY - held.y;
          if (!held.axis) {
            if (Math.hypot(dx, dy) < 6) return;
            dragged.current = true;
            held.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const sideways = held.axis === "x", now = sideways ? dx : dy, was = sideways ? held.dx : held.dy;
          held.speed = 0.5 * held.speed + 0.5 * ((now - was) / Math.max(1, e.timeStamp - held.time)); // px per ms
          Object.assign(held, { dx, dy, time: e.timeStamp });
          img.style.translate = sideways ? `${many ? dx : dx * 0.25}px 0` : `0 ${dy}px`;
          if (!sideways) veil.current!.style.opacity = String(1 - Math.min(0.6, Math.abs(dy) / 500));
        }}
        onPointerUp={() => letGo(true)}
        onPointerCancel={() => letGo(false)}
      >
        {before >= 0 && before !== index && slide(before, false)}
        {slide(index, true)}
      </div>
      <button type="button" className="viewer-close" aria-label="Close" onClick={close}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <div className="viewer-bar">
        {photos[index].caption && <p>{photos[index].caption}</p>}
        {many && (
          <div>
            <button type="button" aria-label="Previous photo" onClick={() => step(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg>
            </button>
            <span aria-live="polite">{index + 1}/{photos.length}</span>
            <button type="button" aria-label="Next photo" onClick={() => step(1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5" /></svg>
            </button>
          </div>
        )}
      </div>
    </dialog>,
    document.body
  );
}
