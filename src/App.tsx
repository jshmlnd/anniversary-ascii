import { useCallback, useEffect, useRef, useState } from "react";
import AsciiBouquet from "./components/AsciiBouquet.tsx";
import ReelGallery from "./components/ReelGallery.tsx";
import Particles from "./components/Particles.tsx";
import { GREETING, PHOTOS } from "./data/greeting.ts";
import "./App.css";

type StageView = "bouquet" | "gallery";
type SoundState = "on" | "muted" | "blocked";

export default function App() {
  const [started, setStarted] = useState(false);
  const [gateLeaving, setGateLeaving] = useState(false);
  const [greetingVisible, setGreetingVisible] = useState(false);
  const [view, setView] = useState<StageView>("bouquet");
  const [soundState, setSoundState] = useState<SoundState>("blocked");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resumeOnReturnRef = useRef(false);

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

  const handleOpenGate = useCallback(() => {
    if (started || gateLeaving) return;
    setGateLeaving(true);
    setStarted(true);
    const bgm = audioRef.current;
    if (bgm) {
      bgm.muted = false;
      void playMusic(true);
    }
  }, [started, gateLeaving, playMusic]);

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

      {/* Stage 1 & 2: Pink Lily ASCII Bouquet + Greeting Overlay */}
      <section
        className={`stage-layer stage-bouquet ${view === "bouquet" ? "is-active" : "is-hidden"} ${started ? "is-started" : ""}`}
        aria-hidden={view !== "bouquet"}
      >
        <AsciiBouquet started={started} onBloomComplete={() => setGreetingVisible(true)} />

        <div className={`greeting-card ${greetingVisible ? "show" : ""}`} aria-live="polite">
          <h1 className="greeting-title">{GREETING.title}</h1>
          <p className="greeting-note">{GREETING.note}</p>
          <div className="greeting-from">{GREETING.signature}</div>
          <button
            type="button"
            className="pill-btn cta-memories"
            onClick={() => setView("gallery")}
          >
            {GREETING.ctaGallery}
          </button>
        </div>
      </section>

      {/* Stage 3: React Bits Pro Reel Gallery */}
      <section
        className={`stage-layer stage-gallery ${view === "gallery" ? "is-active" : "is-hidden"}`}
        aria-hidden={view !== "gallery"}
      >
        <ReelGallery images={PHOTOS.map((p) => p.src)} paused={view !== "gallery"} />

        <header className="gallery-topbar">
          <button
            type="button"
            className="pill-btn back-btn"
            onClick={() => setView("bouquet")}
          >
            {GREETING.ctaBack}
          </button>
          <div className="gallery-caption">Happy 1st Anniversary - Madam baby &amp; Dodong</div>
        </header>

      </section>

      {/* Opening Gate */}
      {!started && (
        <button
          type="button"
          className={`opening-gate ${gateLeaving ? "leaving" : ""}`}
          onClick={handleOpenGate}
          aria-label="Open your anniversary bouquet"
        >
          <span className="gate-name">for {GREETING.recipient}</span>
          <span className="gate-sub">tap to open</span>
        </button>
      )}

      {/* Persistent Sound Control */}
      {started && (
        <button
          type="button"
          className="pill-btn sound-btn"
          data-state={soundState}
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
          <span className="sound-label">
            {soundState === "on" ? "music on" : soundState === "muted" ? "muted" : "tap for music"}
          </span>
        </button>
      )}
    </main>
  );
}
