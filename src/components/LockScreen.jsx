import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { Sparkles, KeyRound, Unlock, Eye, EyeOff, X } from "lucide-react";
import "./LockScreen.css";

// Target: December 30, 2026 at 12:00:00 AM (local time)
// Once the clock passes this moment, the site opens directly with no lock screen!
export const UNLOCK_TARGET = new Date(2026, 11, 30, 0, 0, 0, 0).getTime();

function getTimeLeft() {
  const diff = Math.max(0, UNLOCK_TARGET - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { diff, days, hours, minutes, seconds };
}

function pad(n) {
  return String(n).padStart(2, "0");
}

export default function LockScreen({ onUnlock }) {
  const [timeLeft, setTimeLeft] = useState(getTimeLeft);
  const [modalOpen, setModalOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const unlockingRef = useRef(false);
  const unlockTimerRef = useRef(null);
  const errorTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const triggerUnlock = () => {
    if (unlockingRef.current) return;
    unlockingRef.current = true;
    setUnlocking(true);
    setModalOpen(false);
    confetti({
      particleCount: 95,
      spread: 90,
      origin: { y: 0.58 },
      colors: ["#ff5ca8", "#ffd166", "#4ef2e8", "#b56bff", "#ffffff"],
    });
    unlockTimerRef.current = setTimeout(() => {
      if (onUnlock) onUnlock();
    }, 550);
  };

  useEffect(() => {
    if (timeLeft.diff === 0) {
      triggerUnlock();
      return;
    }

    const id = setInterval(() => {
      const next = getTimeLeft();
      setTimeLeft(next);
      if (next.diff === 0) {
        clearInterval(id);
        triggerUnlock();
      }
    }, 1000);

    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password.trim().toLowerCase() === "barkiii") {
      setError(false);
      triggerUnlock();
    } else {
      setError(true);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      errorTimerRef.current = setTimeout(() => setError(false), 1200);
    }
  };

  return (
    <motion.div
      className="lock-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: unlocking ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.55, ease: "easeInOut" }}
    >
      <div className="lock-ambient-glow glow-a" aria-hidden="true" />
      <div className="lock-ambient-glow glow-b" aria-hidden="true" />

      {/* ONLY the live countdown dead-center */}
      <div className="lock-timer-grid" aria-label="Countdown">
        {[
          { label: "Days", value: pad(timeLeft.days), cls: "pink" },
          { label: "Hours", value: pad(timeLeft.hours), cls: "purple" },
          { label: "Min", value: pad(timeLeft.minutes), cls: "cyan" },
          { label: "Sec", value: pad(timeLeft.seconds), cls: "gold" },
        ].map((u) => (
          <div key={u.label} className={`lock-timer-box t-${u.cls}`}>
            <span className="lock-timer-val">{u.value}</span>
            <span className="lock-timer-lbl">{u.label}</span>
          </div>
        ))}
      </div>

      {/* Tiny subtle corner icon — click to open password field */}
      <button
        type="button"
        className="lock-secret-icon"
        onClick={() => setModalOpen(true)}
        aria-label="Open access"
      >
        <Sparkles size={15} />
      </button>

      {/* Password popup modal (opens only when corner icon is clicked) */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            className="lock-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
          >
            <motion.form
              className={`lock-modal-card ${error ? "is-shake" : ""}`}
              initial={{ opacity: 0, scale: 0.88, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 12 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSubmit}
            >
              <button
                type="button"
                className="lock-modal-close"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>

              <div className="lock-input-wrap">
                <KeyRound size={17} className="lock-input-icon" />
                <input
                  type={showPass ? "text" : "password"}
                  className={`lock-input ${error ? "has-error" : ""}`}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(false);
                  }}
                  autoComplete="off"
                  autoFocus
                  aria-label="Password"
                />
                <button
                  type="button"
                  className="lock-eye-btn"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              <p className="lock-hint">Hint: My Name is ?</p>

              {error && <p className="lock-error">Wrong password</p>}

              <motion.button
                type="submit"
                className="lock-unlock-btn"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
              >
                <Unlock size={17} />
                <span>Unlock</span>
              </motion.button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
