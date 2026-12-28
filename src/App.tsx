import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import AsciiBouquet from "./components/AsciiBouquet.tsx";
import Particles from "./components/Particles.tsx";
import Stardust from "./components/Stardust.tsx";
import ReelGallery from "./components/ReelGallery.tsx";
import { ClosingPage, NotePage } from "./components/Lettering.tsx";
import { GREETING, NOTE_HIGHLIGHTS, NOTE_PARTS, PHOTOS } from "./data/greeting.ts";
import "./App.css";

// one star per month, on an arch from left to right
const STARS = Array.from({ length: 12 }, (_, i) => {
  const a = Math.PI * (1 - i / 11);
  return { left: `${50 + 50 * Math.cos(a)}%`, bottom: `${100 * Math.sin(a)}%`, animationDelay: `${300 + i * 180}ms` };
});

export default function App() {
  const [opened, setOpened] = useState(false);
  const [run, setRun] = useState(0);
  const [{ page, dir }, setPlace] = useState({ page: 0, dir: 1 }); // 0 is the cover; dir is the way she is going
  const pageCount = NOTE_PARTS.length + 3; // bloom, the notes, one photo reel, closing

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeOnReturnRef = useRef(false);
  const storyRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<HTMLButtonElement | null>(null);
  const bloomRef = useRef<HTMLElement | null>(null);

  const playMusic = useCallback(() => {
    const bgm = audioRef.current;
    if (!bgm) return;
    bgm.volume = 0.02;
    bgm.play().catch(() => {}); // refused or not loaded: her next tap tries again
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
  };

  const handleReadAgain = () => {
    storyRef.current?.scrollTo({ top: 0 });
    coverRef.current?.focus({ preventScroll: true });
    setRun((n) => n + 1);
  };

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
        playMusic();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playMusic]);

  return (
    <main className="anniversary-app">
      <audio ref={audioRef} src="/music.mp3" loop preload="auto" />

      <div className="sky">
        <Stardust />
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
        onClick={() => {
          // the tap on the cover starts the song; once it has played, a pause is her own choice
          if (audioRef.current?.currentTime === 0) playMusic();
        }}
        onScroll={(e) => {
          // the last screen that has reached mid-view; note screens can be taller than the view
          const { scrollTop, clientHeight, children } = e.currentTarget;
          const mid = scrollTop + clientHeight / 2;
          const now = Array.from(children).filter((el) => (el as HTMLElement).offsetTop <= mid).length - 1;
          setPlace((was) => (was.page === now ? was : { page: now, dir: Math.sign(now - was.page) }));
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

            {NOTE_PARTS.map((part, i) => (
              <NotePage key={i} text={part} highlight={NOTE_HIGHLIGHTS[i]} signature={i === NOTE_PARTS.length - 1 ? GREETING.signature : undefined} />
            ))}

            <section className="screen photo-gallery" aria-label="Photos of Steffi and Dodong">
              <ReelGallery photos={PHOTOS} />
            </section>

            <ClosingPage names={GREETING.closing}>
              <button type="button" className="again" onClick={handleReadAgain}>
                {GREETING.again}
              </button>
            </ClosingPage>
          </>
        )}
      </div>

      {page > 0 && (
        <div className="page-number">
          <span key={page} style={{ "--dir": dir } as CSSProperties}>{page}</span>/{pageCount}
        </div>
      )}

    </main>
  );
}
