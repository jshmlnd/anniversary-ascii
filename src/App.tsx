import { useCallback, useEffect, useRef, useState } from "react";
import AsciiBouquet from "./components/AsciiBouquet.tsx";
import Particles from "./components/Particles.tsx";
import { GREETING, NOTE_HIGHLIGHTS, NOTE_PARTS, PHOTOS } from "./data/greeting.ts";
import "./App.css";

type SoundState = "on" | "muted" | "blocked";

// one star per month, on an arch from left to right
const STARS = Array.from({ length: 12 }, (_, i) => {
  const a = Math.PI * (1 - i / 11);
  return { left: `${50 + 50 * Math.cos(a)}%`, bottom: `${100 * Math.sin(a)}%`, animationDelay: `${300 + i * 180}ms` };
});

export default function App() {
  const [opened, setOpened] = useState(false);
  const [run, setRun] = useState(0);
  const [soundState, setSoundState] = useState<SoundState>("blocked");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeOnReturnRef = useRef(false);
  const storyRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<HTMLButtonElement | null>(null);
  const bloomRef = useRef<HTMLElement | null>(null);

  const playMusic = useCallback(async (fromStart = false) => {
    const bgm = audioRef.current;
    if (!bgm) return;
    bgm.volume = 0.85;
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
    // jump, not glide: gliding would pass over the bouquet and start the bloom early
    storyRef.current?.scrollTo({ top: 0, behavior: "instant" });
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

      <div className="story" ref={storyRef} tabIndex={0}>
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
                  <p>
                    {before}
                    <em>{NOTE_HIGHLIGHTS[i]}</em>
                    {after}
                  </p>
                  {i === NOTE_PARTS.length - 1 && <p className="signature">{GREETING.signature}</p>}
                </section>
              );
            })}

            {PHOTOS.map(({ src, caption }, i) => (
              <figure className="screen photo" key={src}>
                <img
                  src={src}
                  alt={caption ?? `Photo ${i + 1} of Steffi and Dodong`}
                  loading="lazy"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    img.dataset.orient = img.naturalWidth > img.naturalHeight ? "landscape" : "portrait";
                  }}
                />
                {caption && <figcaption>{caption}</figcaption>}
              </figure>
            ))}

            <section className="screen closing">
              <h2>{GREETING.closing}</h2>
              <button type="button" className="again" onClick={handleReadAgain}>
                {GREETING.again}
              </button>
            </section>
          </>
        )}
      </div>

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
