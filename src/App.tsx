import { useCallback, useEffect, useRef, useState } from "react";
import AsciiBouquet from "./components/AsciiBouquet.tsx";
import Particles from "./components/Particles.tsx";
import ReelGallery from "./components/ReelGallery.tsx";
import { GREETING, NOTE_HIGHLIGHTS, NOTE_PARTS, PHOTOS } from "./data/greeting.ts";
import "./App.css";
import { MoveUp } from "lucide-react";

type SoundState = "on" | "muted" | "blocked";
const LARGE_SCREEN_QUERY = "(min-width: 1024px)";
// module constant: a new array each render would make the reel rebuild on every scroll
const REEL_IMAGES = PHOTOS.map((p) => p.src);

// one star per month, on an arch from left to right
const STARS = Array.from({ length: 12 }, (_, i) => {
  const a = Math.PI * (1 - i / 11);
  return { left: `${50 + 50 * Math.cos(a)}%`, bottom: `${100 * Math.sin(a)}%`, animationDelay: `${300 + i * 180}ms` };
});

function TextTypeNote({
  before,
  highlight,
  after,
  signature,
}: {
  before: string;
  highlight: string;
  after: string;
  signature?: string;
}) {
  const [typedCount, setTypedCount] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const noteRef = useRef<HTMLParagraphElement | null>(null);
  const segments = [before, highlight, after].map((segment) => Array.from(segment));
  const total = segments.reduce((count, segment) => count + segment.length, 0);
  const shownCount = reducedMotion ? total : typedCount;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const note = noteRef.current;
    if (!note) return;
    if (!("IntersectionObserver" in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.1 });
    observer.observe(note);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || reducedMotion || typedCount >= total) return;
    const timeout = window.setTimeout(() => setTypedCount((count) => count + 1), 32);
    return () => window.clearTimeout(timeout);
  }, [isVisible, reducedMotion, total, typedCount]);

  let remaining = shownCount;
  const typedSegments = segments.map((segment, index) => {
    const count = Math.min(segment.length, remaining);
    remaining -= count;
    const text = segment.slice(0, count).join("");
    return index === 1 ? <em key={index}>{text}</em> : text;
  });
  const complete = shownCount >= total;

  return (
    <>
      <p ref={noteRef}>
        <span className="text-type-sr">{before + highlight + after}</span>
        <span aria-hidden="true">
          {typedSegments}
          {isVisible && !reducedMotion && !complete && <span className="text-type-cursor">|</span>}
        </span>
      </p>
      {signature && complete && <p className="signature">{signature}</p>}
    </>
  );
}

export default function App() {
  const [opened, setOpened] = useState(false);
  const [run, setRun] = useState(0);
  const [page, setPage] = useState(0); // 0 is the cover
  const [isLargeScreen, setIsLargeScreen] = useState(() => window.matchMedia(LARGE_SCREEN_QUERY).matches);
  const [soundState, setSoundState] = useState<SoundState>("blocked");
  const pageCount = NOTE_PARTS.length + 3; // bloom, the notes, one photo reel, closing

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeOnReturnRef = useRef(false);
  const storyRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<HTMLButtonElement | null>(null);
  const bloomRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const media = window.matchMedia(LARGE_SCREEN_QUERY);
    const update = () => setIsLargeScreen(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const playMusic = useCallback(async (fromStart = false) => {
    const bgm = audioRef.current;
    if (!bgm) return;
    bgm.volume = 0.02;
    if (fromStart) {
      try {
        bgm.currentTime = 0;
      } catch {
        // ignore seek errors before metadata loads
      }
    }
    try {
      await bgm.play();
      setSoundState(bgm.muted ? "muted" : "on");
    } catch {
      setSoundState("blocked");
    }
  }, []);

  const toBloom = useCallback(() => {
    bloomRef.current?.scrollIntoView();
    storyRef.current?.focus({ preventScroll: true });
  }, []);

  // screens 2+ only exist after the first tap, so the first scroll has to wait for them
  useEffect(() => {
    if (opened) toBloom();
  }, [opened, toBloom]);

  const handleCover = () => {
    if (opened) {
      toBloom();
      return;
    }
    setOpened(true);
    const bgm = audioRef.current;
    if (bgm) {
      bgm.muted = false;
      void playMusic(true);
    }
  };

  const handleReadAgain = () => {
    storyRef.current?.scrollTo({ top: 0 });
    coverRef.current?.focus({ preventScroll: true });
    setRun((n) => n + 1);
  };

  const handleToggleSound = useCallback(() => {
    const bgm = audioRef.current;
    if (!bgm) return;
    if (soundState === "blocked" || bgm.paused) {
      bgm.muted = false;
      void playMusic(false);
      return;
    }
    bgm.muted = !bgm.muted;
    setSoundState(bgm.muted ? "muted" : "on");
  }, [soundState, playMusic]);

  useEffect(() => {
    const onVisibility = () => {
      const bgm = audioRef.current;
      if (!bgm) return;
      if (document.hidden) {
        if (!bgm.paused) {
          resumeOnReturnRef.current = true;
          bgm.pause();
        }
      } else if (resumeOnReturnRef.current) {
        resumeOnReturnRef.current = false;
        if (!bgm.muted) void playMusic(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playMusic]);

  return (
    <main className="anniversary-app">
      <audio ref={audioRef} src="/music.mp3" loop preload="auto" />

      <div className="sky">
        <Particles
          particleColors={["#ec4899", "#f43f5e", "#ef4444"]}
          particleCount={420}
          particleSpread={10}
          speed={0.1}
          particleBaseSize={120}
          sizeRandomness={1}
          glow={0.9}
          twinkle={0.7}
          shape="sparkle"
          hoverEffect="parallax"
          moveParticlesOnHover
          clickBurst
          intro
        />
      </div>

      <div
        className="story"
        ref={storyRef}
        tabIndex={0}
        onScroll={(e) => {
          // the last screen that has reached mid-view; note screens can be taller than the view
          const { scrollTop, clientHeight, children } = e.currentTarget;
          const mid = scrollTop + clientHeight / 2;
          setPage(Array.from(children).filter((el) => (el as HTMLElement).offsetTop <= mid).length - 1);
        }}
      >
        <button
          type="button"
          className="screen cover"
          ref={coverRef}
          onClick={handleCover}
          aria-label={`Open ${GREETING.recipient}'s anniversary issue`}
        >
          <span className="stars" aria-hidden="true">
            {STARS.map((style, i) => (
              <span key={i} className="star" style={style}>
                ✦
              </span>
            ))}
          </span>
          <span className="cover-name">{GREETING.recipient}</span>
          <span className="small-line">{GREETING.coverLine}</span>
        </button>

        {opened && (
          <>
            <section className="screen bloom" ref={bloomRef}>
              <h1 className="bloom-name">{GREETING.recipient}</h1>
              <AsciiBouquet run={run} />
            </section>

            {NOTE_PARTS.map((part, i) => {
              const [before, after] = part.split(NOTE_HIGHLIGHTS[i]);
              return (
                <section className="screen note" key={i}>
                  <TextTypeNote
                    before={before}
                    highlight={NOTE_HIGHLIGHTS[i]}
                    after={after ?? ""}
                    signature={i === NOTE_PARTS.length - 1 ? GREETING.signature : undefined}
                  />
                </section>
              );
            })}

            <section className="screen photo-gallery" aria-label="Photos of Steffi and Dodong">
              <ReelGallery images={REEL_IMAGES} rows={isLargeScreen ? 3 : 4} rowHeight={isLargeScreen ? 220 : 170} />
            </section>

            <section className="screen closing">
              <h2>{GREETING.closing}</h2>
              <button type="button" className="again" onClick={handleReadAgain}>
                {GREETING.again}
              </button>
            </section>
          </>
        )}
      </div>

      {page > 0 && (
        <div className="page-number">
          {page}/{pageCount}
        </div>
      )}

      {opened && (
        <button
          type="button"
          className="sound-btn"
          onClick={handleToggleSound}
          aria-label={soundState === "on" ? "Mute background music" : "Unmute background music"}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />
            {soundState === "on" ? (
              <path d="M15.5 9a4 4 0 0 1 0 6M18.2 6.5a7.6 7.6 0 0 1 0 11" />
            ) : (
              <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
            )}
          </svg>
          {soundState === "blocked" && <span>tap for music</span>}
        </button>
      )}
    </main>
  );
}
