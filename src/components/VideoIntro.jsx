import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { FastForward, Play, Volume2, VolumeX } from "lucide-react";
import "./VideoIntro.css";

const INTRO_VIDEOS = ["./intro-first.mp4", "./intro.mp4"];

const FADE_OUT_MS = 700;
const HOLD_BLACK_MS = 500;
const FADE_IN_MS = 950;

export default function VideoIntro({ onComplete }) {
  const videoRefs = useRef([]);
  const finishingRef = useRef(false);
  const transitioningRef = useRef(false);
  const timersRef = useRef([]);
  const volumeIntervalRef = useRef(null);
  const onCompleteRef = useRef(onComplete);

  const [activeIndex, setActiveIndex] = useState(0);
  // "playing" | "fadeOut" | "holdBlack" | "fadeIn"
  const [sceneState, setSceneState] = useState("fadeIn");
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    if (volumeIntervalRef.current) {
      clearInterval(volumeIntervalRef.current);
      volumeIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearScheduled();
    };
  }, [clearScheduled]);

  const rampVolume = useCallback((vid, from, to, durationMs) => {
    if (!vid) return;
    if (volumeIntervalRef.current) {
      clearInterval(volumeIntervalRef.current);
      volumeIntervalRef.current = null;
    }
    const steps = 14;
    const stepMs = Math.max(16, Math.floor(durationMs / steps));
    let currentStep = 0;
    vid.volume = Math.min(1, Math.max(0, from));

    volumeIntervalRef.current = setInterval(() => {
      currentStep += 1;
      const progress = Math.min(1, currentStep / steps);
      vid.volume = Math.min(1, Math.max(0, from + (to - from) * progress));
      if (progress >= 1) {
        clearInterval(volumeIntervalRef.current);
        volumeIntervalRef.current = null;
      }
    }, stepMs);
  }, []);

  const finishIntro = useCallback(() => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    clearScheduled();
    setSceneState("fadeOut");
    setFadingOut(true);

    const activeVid = videoRefs.current[activeIndex];
    if (activeVid && !activeVid.paused) {
      rampVolume(activeVid, activeVid.volume, 0, 500);
    }

    timersRef.current.push(
      setTimeout(() => {
        videoRefs.current.forEach((vid) => {
          if (vid && !vid.paused) vid.pause();
        });
        if (onCompleteRef.current) onCompleteRef.current();
      }, 650)
    );
  }, [activeIndex, clearScheduled, rampVolume]);

  const startCinemaCutToNext = useCallback(() => {
    if (finishingRef.current || transitioningRef.current) return;
    if (activeIndex >= INTRO_VIDEOS.length - 1) {
      finishIntro();
      return;
    }

    transitioningRef.current = true;
    const currentVid = videoRefs.current[activeIndex];
    if (currentVid && !currentVid.paused) {
      rampVolume(currentVid, currentVid.volume, 0, FADE_OUT_MS);
    }

    // 1. Dip to cinema black
    setSceneState("fadeOut");

    timersRef.current.push(
      setTimeout(() => {
        if (finishingRef.current) return;

        // 2. Hold on pure black (dramatic movie beat) and switch to next scene
        setSceneState("holdBlack");
        if (currentVid) currentVid.pause();
        setActiveIndex((prev) => prev + 1);

        timersRef.current.push(
          setTimeout(() => {
            if (finishingRef.current) return;

            // 3. Reveal next scene smoothly from black
            setSceneState("fadeIn");
            const nextVid = videoRefs.current[activeIndex + 1];
            if (nextVid) {
              rampVolume(nextVid, 0, 1, FADE_IN_MS * 0.85);
            }

            timersRef.current.push(
              setTimeout(() => {
                transitioningRef.current = false;
                if (!finishingRef.current) {
                  setSceneState("playing");
                }
              }, FADE_IN_MS)
            );
          }, HOLD_BLACK_MS)
        );
      }, FADE_OUT_MS)
    );
  }, [activeIndex, finishIntro, rampVolume]);

  // Initial opening fade-in for the very first video
  useEffect(() => {
    if (activeIndex !== 0) return;
    const t = setTimeout(() => {
      if (!transitioningRef.current && !finishingRef.current) {
        setSceneState("playing");
      }
    }, FADE_IN_MS);
    timersRef.current.push(t);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const activeVid = videoRefs.current[activeIndex];
    if (!activeVid) return;

    // Pause inactive videos
    videoRefs.current.forEach((vid, idx) => {
      if (vid && idx !== activeIndex) {
        vid.pause();
      }
    });

    activeVid.currentTime = 0;
    activeVid.volume = activeIndex === 0 ? 1.0 : 0.0;
    activeVid.muted = muted;

    const p = activeVid.play();
    if (p && typeof p.catch === "function") {
      p.then(() => {
        setPaused(false);
      }).catch(() => {
        if (!muted) {
          activeVid.muted = true;
          setMuted(true);
          activeVid
            .play()
            .then(() => setPaused(false))
            .catch(() => setPaused(true));
        } else {
          setPaused(true);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  useEffect(() => {
    const activeVid = videoRefs.current[activeIndex];
    if (activeVid) {
      activeVid.muted = muted;
    }
  }, [muted, activeIndex]);

  const toggleMute = (e) => {
    e.stopPropagation();
    const activeVid = videoRefs.current[activeIndex];
    if (!activeVid) return;
    const next = !muted;
    activeVid.muted = next;
    setMuted(next);
    if (activeVid.paused) {
      activeVid
        .play()
        .then(() => setPaused(false))
        .catch(() => {});
    }
  };

  const handleTapVideo = (e) => {
    if (e && typeof e.stopPropagation === "function") {
      e.stopPropagation();
    }
    const activeVid = videoRefs.current[activeIndex];
    if (!activeVid) return;
    if (activeVid.paused) {
      activeVid.muted = false;
      setMuted(false);
      activeVid
        .play()
        .then(() => setPaused(false))
        .catch(() => {});
    } else if (muted) {
      activeVid.muted = false;
      setMuted(false);
    }
  };

  const isBlackout = sceneState === "fadeOut" || sceneState === "holdBlack";

  return (
    <motion.div
      className="video-intro-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: fadingOut ? 0 : 1 }}
      transition={{ duration: 0.65, ease: "easeInOut" }}
      onClick={handleTapVideo}
    >
      {INTRO_VIDEOS.map((src, idx) => {
        const isActive = idx === activeIndex;
        const motionClass = isActive
          ? sceneState === "fadeOut"
            ? "is-scene-exit"
            : sceneState === "fadeIn"
              ? "is-scene-enter"
              : "is-scene-playing"
          : "";
        return (
          <video
            key={src}
            ref={(el) => {
              videoRefs.current[idx] = el;
            }}
            src={src}
            className={`video-intro-player ${isActive ? "is-active" : "is-preloaded"} ${motionClass}`}
            muted={isActive ? muted : true}
            playsInline
            preload="auto"
            onEnded={isActive ? startCinemaCutToNext : undefined}
            onError={isActive ? startCinemaCutToNext : undefined}
            onPlay={isActive ? () => setPaused(false) : undefined}
            onPause={
              isActive
                ? () => {
                    if (!finishingRef.current && !transitioningRef.current) {
                      setPaused(true);
                    }
                  }
                : undefined
            }
          />
        );
      })}

      {/* Cinematic fade-through-black curtain & subtle letterbox shutter */}
      <div
        className={`cinema-curtain ${isBlackout ? "is-closed" : "is-open"}`}
        aria-hidden="true"
      />
      <div
        className={`cinema-bar cinema-bar-top ${isBlackout ? "is-closed" : ""}`}
        aria-hidden="true"
      />
      <div
        className={`cinema-bar cinema-bar-bottom ${isBlackout ? "is-closed" : ""}`}
        aria-hidden="true"
      />

      {paused && !fadingOut && !transitioningRef.current && (
        <button
          type="button"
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
          type="button"
          className="video-icon-btn"
          onClick={toggleMute}
          aria-label={muted ? "Unmute video" : "Mute video"}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button
          type="button"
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
