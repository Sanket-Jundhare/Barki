import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import LockScreen, { UNLOCK_TARGET } from "./components/LockScreen";
import VideoIntro from "./components/VideoIntro";
import CakeCountdownIntro, { ReplayIconButton } from "./components/CakeCountdownIntro";
import ThreeBirthdayStage from "./components/ThreeBirthdayStage";
import "./App.css";

const SONG_FILES = {
  hi: "./barki-song-hi.mp3",
  mr: "./barki-song-mr.mp3",
  en: "./barki-song-en.mp3",
};

export default function App() {
  // Sequence: "lock" (only before Dec 30 12:00 AM) -> "video" -> "cake" -> "lounge"
  const [phase, setPhase] = useState(() =>
    Date.now() >= UNLOCK_TARGET ? "video" : "lock"
  );
  const [runKey, setRunKey] = useState(0);
  const [songLang, setSongLang] = useState("hi");
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioStarted, setAudioStarted] = useState(false);
  const audioRef = useRef(null);
  const wantSongPlayingRef = useRef(false);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const primeAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    wantSongPlayingRef.current = false;
    audio.volume = 0.85;
    audio.muted = true;
    const p = audio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        // Do not pause if startSong() was already called while priming
        if (wantSongPlayingRef.current) {
          audio.muted = false;
          setAudioStarted(true);
          return;
        }
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }).catch(() => {
        audio.muted = false;
      });
    }
  };

  const startSong = () => {
    const audio = audioRef.current;
    if (!audio) return;
    wantSongPlayingRef.current = true;
    audio.volume = 0.85;
    audio.muted = false;
    setAudioMuted(false);
    const p = audio.play();
    if (p && typeof p.then === "function") {
      p.then(() => setAudioStarted(true)).catch(() => {});
    } else {
      setAudioStarted(true);
    }
  };

  const toggleSong = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      startSong();
      return;
    }
    const nextMuted = !audioMuted;
    audio.muted = nextMuted;
    setAudioMuted(nextMuted);
  };

  const handleSelectLanguage = (langId) => {
    setSongLang(langId);
    const audio = audioRef.current;
    if (audio) {
      audio.src = SONG_FILES[langId] || SONG_FILES.hi;
      audio.load();
      primeAudio();
    }
  };

  const handleUnlock = () => {
    primeAudio();
    setPhase("video");
  };

  const handleGiftUnlock = () => {
    startSong();
  };

  const handleVideoComplete = () => setPhase("cake");
  const handleCakeComplete = () => setPhase("lounge");

  const handleReplay = () => {
    wantSongPlayingRef.current = false;
    setRunKey((k) => k + 1);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;
    }
    setAudioMuted(false);
    setAudioStarted(false);
    setPhase("video");
  };

  return (
    <div className="app-wrapper">
      <audio
        ref={audioRef}
        src={SONG_FILES[songLang]}
        loop
        preload="auto"
      />

      <AnimatePresence mode="wait">
        {phase === "lock" && (
          <motion.div
            key="stage-lock"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeInOut" }}
          >
            <LockScreen onUnlock={handleUnlock} />
          </motion.div>
        )}

        {phase === "video" && (
          <motion.div
            key={`stage-video-${runKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeInOut" }}
          >
            <VideoIntro onComplete={handleVideoComplete} />
          </motion.div>
        )}

        {phase === "cake" && (
          <motion.div
            key={`stage-cake-${runKey}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeInOut" }}
          >
            <CakeCountdownIntro
              onSelectLanguage={handleSelectLanguage}
              onGiftUnlock={handleGiftUnlock}
              onComplete={handleCakeComplete}
            />
          </motion.div>
        )}

        {phase === "lounge" && (
          <motion.div
            key={`stage-lounge-${runKey}`}
            className="main-page-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: "easeInOut" }}
          >
            <ThreeBirthdayStage />
            <ReplayIconButton onReplay={handleReplay} />
          </motion.div>
        )}
      </AnimatePresence>

      {(audioStarted || phase === "lounge") && (
        <button
          className={`global-audio-btn ${audioStarted && !audioMuted ? "is-playing" : ""}`}
          onClick={toggleSong}
          aria-label={audioMuted || !audioStarted ? "Play music" : "Mute music"}
        >
          {audioMuted || !audioStarted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      )}
    </div>
  );
}
