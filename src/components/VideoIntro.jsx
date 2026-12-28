import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { FastForward, Play, Volume2, VolumeX } from "lucide-react";
import "./VideoIntro.css";

export default function VideoIntro({ onComplete }) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  const finishIntro = () => {
    if (fadingOut) return;
    setFadingOut(true);
    setTimeout(() => {
      if (onComplete) onComplete();
    }, 550);
  };

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    vid.currentTime = 0;
    vid.muted = false;
    vid.volume = 1.0;

    // Try unmuted autoplay first (allowed right after the LockScreen Unlock click!)
    const p = vid.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        // Fallback if browser still blocks unmuted autoplay
        vid.muted = true;
        setMuted(true);
        vid.play().catch(() => setPaused(true));
      });
    }
  }, []);

  const toggleMute = (e) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    const next = !muted;
    vid.muted = next;
    setMuted(next);
    if (vid.paused) {
      vid.play().then(() => setPaused(false)).catch(() => {});
    }
  };

  const handleTapVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.muted = false;
      setMuted(false);
      vid.play().then(() => setPaused(false)).catch(() => {});
    } else if (muted) {
      vid.muted = false;
      setMuted(false);
    }
  };

  return (
    <motion.div
      className="video-intro-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: fadingOut ? 0 : 1 }}
      transition={{ duration: 0.55, ease: "easeInOut" }}
      onClick={handleTapVideo}
    >
      <video
        ref={videoRef}
        src="./intro.mp4"
        className="video-intro-player"
        autoPlay
        muted={muted}
        playsInline
        preload="auto"
        onEnded={finishIntro}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
      />

      {paused && !fadingOut && (
        <button
          className="video-play-center"
          onClick={handleTapVideo}
          aria-label="Play intro video"
        >
          <Play size={34} fill="currentColor" />
        </button>
      )}

      {/* Minimal icon-only controls (top-right): Sound toggle + Skip */}
      <div className="video-intro-controls">
        <button
          className="video-icon-btn"
          onClick={toggleMute}
          aria-label={muted ? "Unmute video" : "Mute video"}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button
          className="video-icon-btn"
          onClick={(e) => {
            e.stopPropagation();
            finishIntro();
          }}
          aria-label="Skip intro"
        >
          <FastForward size={18} />
        </button>
      </div>
    </motion.div>
  );
}
