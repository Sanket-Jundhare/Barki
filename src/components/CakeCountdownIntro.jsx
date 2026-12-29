import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import { RotateCcw, Gift } from "lucide-react";
import "./CakeCountdownIntro.css";

function firePartyPop() {
  const colors = ["#ff5ca8", "#b56bff", "#ffd166", "#4ef2e8", "#ffffff"];

  confetti({
    particleCount: 120,
    spread: 100,
    origin: { x: 0.5, y: 0.55 },
    colors,
  });

  setTimeout(() => {
    confetti({
      particleCount: 75,
      angle: 60,
      spread: 75,
      origin: { x: 0.05, y: 0.78 },
      colors,
    });
    confetti({
      particleCount: 75,
      angle: 120,
      spread: 75,
      origin: { x: 0.95, y: 0.78 },
      colors,
    });
  }, 160);
}

const CANDLES = [
  { id: 0, color: "pink" },
  { id: 1, color: "cyan" },
  { id: 2, color: "gold" },
  { id: 3, color: "purple" },
  { id: 4, color: "pink" },
];

const LANGUAGES = [
  { id: "hi", label: "Hindi", accent: "#ff5ca8" },
  { id: "mr", label: "Marathi", accent: "#ffd166" },
  { id: "en", label: "English", accent: "#4ef2e8" },
];

const WISH_COPY = {
  hi: {
    heading: "जन्मदिन मुबारक barkiii",
    blowHint: "मोमबत्तियाँ बुझाने के लिए कर्सर घुमाएँ 💨",
    wish: "एक विश माँगो…",
    giftPrompt: "यह रहा तुम्हारा गिफ्ट, खोलने के लिए क्लिक करो",
  },
  mr: {
    heading: "वाढदिवसाच्या हार्दिक शुभेच्छा barkiii",
    blowHint: "मेणबत्त्या विझवण्यासाठी कर्सर फिरवा 💨",
    wish: "एक इच्छा माग…",
    giftPrompt: "हे आहे तुझं गिफ्ट, उघडण्यासाठी क्लिक कर",
  },
  en: {
    heading: "Happy Birthday barkiii",
    blowHint: "Move cursor to blow candles 💨",
    wish: "Make a wish…",
    giftPrompt: "Here is your gift, click to unbox it",
  },
};

const ORBIT_STARS = [
  { x: -118, y: -38, delay: 0, size: "1.35rem", char: "✦" },
  { x: 118, y: -52, delay: 0.4, size: "1.5rem", char: "✨" },
  { x: -102, y: 58, delay: 0.8, size: "1.15rem", char: "★" },
  { x: 108, y: 52, delay: 1.2, size: "1.25rem", char: "✦" },
];

/** Cute anime-style blowing character that aims/puffs air toward the candles */
function AnimeBlower({ blowing, happy, facingRight }) {
  return (
    <svg
      viewBox="0 0 110 110"
      className="anime-blower-svg"
      style={{ transform: facingRight ? "scaleX(1)" : "scaleX(-1)" }}
      aria-hidden="true"
    >
      {/* Back ponytail */}
      <path
        d="M28 40 C10 42, 6 66, 20 82 C26 70, 32 58, 34 48 Z"
        fill="#24152b"
      />
      {/* Hair bow */}
      <circle cx="30" cy="40" r="6" fill="#ff5ca8" />

      {/* Head */}
      <circle cx="54" cy="52" r="30" fill="#f2c1a0" stroke="#a66f4d" strokeWidth="2" />

      {/* Anime bangs & top hair */}
      <path
        d="M24 52 C23 20, 86 18, 84 48 C76 34, 68 38, 62 30 C56 40, 44 34, 34 42 C30 46, 26 49, 24 52 Z"
        fill="#24152b"
      />
      {/* Hair shine highlight */}
      <path
        d="M42 29 Q54 24 66 29"
        stroke="#8d5ca8"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />

      {/* Big sparkling anime eyes */}
      {happy ? (
        <>
          <path d="M40 52 Q47 44 54 52" stroke="#24152b" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M62 52 Q69 44 76 52" stroke="#24152b" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <ellipse cx="47" cy="50" rx="6" ry="7" fill="#1e1121" />
          <ellipse cx="69" cy="50" rx="6" ry="7" fill="#1e1121" />
          <circle cx="49" cy="47.5" r="2.2" fill="#ffffff" />
          <circle cx="71" cy="47.5" r="2.2" fill="#ffffff" />
          <circle cx="45.5" cy="52.5" r="1" fill="#ff99c8" />
          <circle cx="67.5" cy="52.5" r="1" fill="#ff99c8" />
        </>
      )}

      {/* Puffed rosy cheeks while blowing! */}
      <ellipse
        cx="41"
        cy="61"
        rx={blowing ? "7.5" : "5.5"}
        ry={blowing ? "5.2" : "3.2"}
        fill="#ff7aa2"
        opacity={blowing ? "0.78" : "0.5"}
      />
      <ellipse
        cx="74"
        cy="61"
        rx={blowing ? "7.5" : "5.5"}
        ry={blowing ? "5.2" : "3.2"}
        fill="#ff7aa2"
        opacity={blowing ? "0.78" : "0.5"}
      />

      {/* Cute mouth: puffing "O" when blowing, big grin when all candles out */}
      {happy ? (
        <path
          d="M52 64 Q60 75 68 64 Z"
          fill="#ff5c8a"
          stroke="#6b1d3d"
          strokeWidth="1.6"
        />
      ) : (
        <ellipse
          cx="65"
          cy="64"
          rx={blowing ? "5.2" : "3.8"}
          ry={blowing ? "4.6" : "3.4"}
          fill="#8c2d52"
        />
      )}

      {/* Animated wind-swirl stream coming out of her mouth */}
      {blowing && !happy && (
        <g className="anime-wind-stream">
          <path
            d="M74 63 Q90 58 104 62"
            stroke="#4ef2e8"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M76 68 Q92 73 106 67"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity="0.85"
          />
          <circle cx="96" cy="59" r="2.2" fill="#4ef2e8" />
        </g>
      )}
    </svg>
  );
}

export default function CakeCountdownIntro({
  onComplete,
  onGiftUnlock,
  onSelectLanguage,
}) {
  // Stage: "lang" -> "cake" -> "pop" -> "gift" -> "giftOpen" -> "reveal"
  const [stage, setStage] = useState("lang");
  const [selectedLang, setSelectedLang] = useState("hi");
  const [litCandles, setLitCandles] = useState([true, true, true, true, true]);
  const [blowerPos, setBlowerPos] = useState({ x: 0, y: 0, active: false, facingRight: true });
  const [isBlowing, setIsBlowing] = useState(true);
  const candleRefs = useRef([]);
  const sceneRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  const onGiftUnlockRef = useRef(onGiftUnlock);
  const timersRef = useRef([]);
  const poppedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onGiftUnlockRef.current = onGiftUnlock;
  }, [onComplete, onGiftUnlock]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  // Trigger party pop -> gift box automatically when ALL 5 candles are off!
  useEffect(() => {
    if (stage !== "cake" || poppedRef.current) return;
    if (litCandles.every((isLit) => !isLit)) {
      poppedRef.current = true;
      setIsBlowing(false);
      setStage("pop");
      firePartyPop();
      timersRef.current.push(
        setTimeout(() => {
          setStage("gift");
        }, 1450)
      );
    }
  }, [litCandles, stage]);

  const handleChooseLanguage = (langId) => {
    setSelectedLang(langId);
    if (onSelectLanguage) onSelectLanguage(langId);
    poppedRef.current = false;
    setLitCandles([true, true, true, true, true]);
    setIsBlowing(true);
    setStage("cake");
  };

  const copy = WISH_COPY[selectedLang] || WISH_COPY.hi;

  const blowOutCandle = (idx) => {
    setLitCandles((prev) => {
      if (!prev[idx]) return prev;
      const next = [...prev];
      next[idx] = false;
      return next;
    });
  };

  // Track cursor / touch drag to move the anime character & blow out candles under her wind!
  const handleScenePointerMove = (e) => {
    if (stage !== "cake") return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    const centerX = window.innerWidth / 2;

    setBlowerPos({
      x: clientX,
      y: clientY,
      active: true,
      facingRight: clientX <= centerX + 10,
    });
    setIsBlowing(true);

    // Check distance to every candle flame so moving/dragging blows them out smoothly
    candleRefs.current.forEach((el, idx) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      if (Math.hypot(clientX - cx, clientY - cy) < 58) {
        blowOutCandle(idx);
      }
    });
  };

  const handleOpenGift = () => {
    if (stage !== "gift") return;
    setStage("giftOpen");
    if (onGiftUnlockRef.current) onGiftUnlockRef.current();
    confetti({
      particleCount: 120,
      spread: 118,
      origin: { x: 0.5, y: 0.52 },
      colors: ["#4ef2e8", "#ffd166", "#ff5ca8", "#ffffff"],
    });

    timersRef.current.push(
      setTimeout(() => {
        setStage("reveal");
      }, 1150)
    );

    timersRef.current.push(
      setTimeout(() => {
        if (onCompleteRef.current) onCompleteRef.current();
      }, 1900)
    );
  };

  const allOut = litCandles.every((c) => !c);

  return (
    <motion.div
      ref={sceneRef}
      className={`cci-overlay ${stage === "cake" ? "is-blower-cursor" : ""} ${stage === "gift" || stage === "giftOpen" ? "is-gift-mood" : ""} ${stage === "reveal" ? "is-revealing" : ""}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: stage === "reveal" ? 0 : 1 }}
      transition={{ duration: 0.65, ease: "easeInOut" }}
      onPointerMove={handleScenePointerMove}
      onPointerDown={handleScenePointerMove}
    >
      {/* Cursor-following anime character blowing air on the candles! */}
      {stage === "cake" && blowerPos.active && (
        <div
          className="anime-cursor-follower"
          style={{
            left: `${blowerPos.x}px`,
            top: `${blowerPos.y}px`,
          }}
        >
          <AnimeBlower
            blowing={isBlowing}
            happy={allOut}
            facingRight={blowerPos.facingRight}
          />
        </div>
      )}

      <motion.div
        className="cci-burst"
        initial={{ scale: 0, opacity: 0 }}
        animate={{
          scale: stage === "giftOpen" || stage === "reveal" ? 5.2 : 0,
          opacity: stage === "giftOpen" || stage === "reveal" ? 1 : 0,
        }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      />

      <AnimatePresence mode="wait">
        {/* STEP 0: CLEAN LANGUAGE PICKER */}
        {stage === "lang" && (
          <motion.div
            key="lang-scene"
            className="cci-scene cci-lang-scene"
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -16 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="cci-lang-row">
              {LANGUAGES.map((lang) => (
                <motion.button
                  key={lang.id}
                  type="button"
                  className="cci-lang-btn"
                  style={{ "--lang-accent": lang.accent }}
                  whileHover={{ scale: 1.07, y: -3 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleChooseLanguage(lang.id)}
                >
                  {lang.label}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {/* STEP 1: CAKE — BLOW OUT ALL 5 CANDLES WITH THE ANIME CHARACTER CURSOR */}
        {(stage === "cake" || stage === "pop") && (
          <motion.div
            key="cake-scene"
            className="cci-scene cci-cake-scene"
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.82, y: 26 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="cci-cake-heading">{copy.heading}</h1>

            {/* Resting anime preview beside the cake before user moves cursor */}
            {stage === "cake" && !blowerPos.active && (
              <div className="anime-idle-hint">
                <AnimeBlower blowing={true} happy={false} facingRight={true} />
                <span className="anime-hint-pill">{copy.blowHint}</span>
              </div>
            )}

            {stage === "cake" && blowerPos.active && (
              <div className="anime-hint-spacer">
                <span className="anime-hint-pill">{copy.blowHint}</span>
              </div>
            )}

            {stage === "pop" && (
              <>
                <motion.div
                  className="cci-pop-center"
                  initial={{ scale: 0.2, rotate: -25, opacity: 0 }}
                  animate={{ scale: 1.25, rotate: [0, -10, 10, 0], opacity: 1 }}
                  transition={{ duration: 0.45, type: "spring" }}
                >
                  🎉
                </motion.div>
                <motion.div
                  className="cci-popper popper-left"
                  initial={{ x: -80, y: 50, rotate: -35, scale: 0.4, opacity: 0 }}
                  animate={{ x: 0, y: 0, rotate: 18, scale: 1.25, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260 }}
                >
                  🎉
                </motion.div>
                <motion.div
                  className="cci-popper popper-right"
                  initial={{ x: 80, y: 50, rotate: 35, scale: 0.4, opacity: 0 }}
                  animate={{ x: 0, y: 0, rotate: -18, scale: 1.25, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260 }}
                >
                  🎉
                </motion.div>
              </>
            )}

            <div className="cci-cake">
              <div className="cci-candles-row">
                {CANDLES.map((c, idx) => {
                  const isLit = litCandles[idx];
                  return (
                    <div
                      key={c.id}
                      className="cci-candle-unit"
                      ref={(el) => {
                        candleRefs.current[idx] = el;
                      }}
                      onClick={() => blowOutCandle(idx)}
                    >
                      <AnimatePresence mode="wait">
                        {isLit ? (
                          <motion.div
                            key="flame"
                            className="cci-flame-wrap"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0.2, opacity: 0, y: -12 }}
                            transition={{ duration: 0.22 }}
                          >
                            <span
                              className="cci-flame"
                              style={{ animationDelay: `${idx * 0.12}s` }}
                            />
                            <span className="cci-flame-core" />
                          </motion.div>
                        ) : (
                          <motion.div
                            key="smoke"
                            className="cci-smoke-wrap"
                            initial={{ opacity: 0, y: 4, scale: 0.6 }}
                            animate={{ opacity: [0, 0.9, 0], y: -42, scale: 1.8 }}
                            transition={{ duration: 1.05 }}
                          >
                            <span className="cci-smoke" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                      <div className={`cci-candle-body cci-candle-${c.color}`} />
                    </div>
                  );
                })}
              </div>

              <div className="cci-tier cci-tier-top">
                <div className="cci-drips" />
              </div>
              <div className="cci-tier cci-tier-bottom">
                <div className="cci-drips cci-drips-bottom" />
              </div>
              <div className="cci-plate" />
            </div>
          </motion.div>
        )}

        {/* STEP 2: UNIQUE MYSTERY GIFT BOX (TEAL & GOLD, CLICK TO UNBOX) */}
        {(stage === "gift" || stage === "giftOpen" || stage === "reveal") && (
          <motion.div
            key="gift-scene"
            className="cci-scene cci-gift-scene"
            initial={{ opacity: 0, scale: 0.72, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 18 }}
          >
            <p className="cci-gift-script">{copy.wish}</p>

            {stage === "gift" && (
              <motion.div
                className="cci-gift-prompt"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: [0, -4, 0] }}
                transition={{
                  opacity: { delay: 0.25 },
                  y: { duration: 2.2, repeat: Infinity, ease: "easeInOut" },
                }}
              >
                <Gift size={17} />
                <span>{copy.giftPrompt}</span>
              </motion.div>
            )}

            <div className="cci-gift-pedestal-wrap">
              {stage === "gift" &&
                ORBIT_STARS.map((s, idx) => (
                  <motion.span
                    key={idx}
                    className="cci-orbit-star"
                    style={{
                      left: `calc(50% + ${s.x}px)`,
                      top: `calc(50% + ${s.y}px)`,
                      fontSize: s.size,
                    }}
                    animate={{
                      opacity: [0.3, 1, 0.3],
                      scale: [0.75, 1.25, 0.75],
                      y: [0, -8, 0],
                    }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      delay: s.delay,
                      ease: "easeInOut",
                    }}
                    aria-hidden="true"
                  >
                    {s.char}
                  </motion.span>
                ))}

              <motion.button
                type="button"
                className={`cci-gift-box ${stage === "gift" ? "is-clickable" : ""}`}
                onClick={handleOpenGift}
                aria-label="Unbox gift"
                whileHover={stage === "gift" ? { scale: 1.09, rotate: 2 } : undefined}
                whileTap={stage === "gift" ? { scale: 0.93 } : undefined}
                animate={
                  stage === "gift"
                    ? { y: [0, -10, 0] }
                    : { y: 0, scale: 1.06 }
                }
                transition={
                  stage === "gift"
                    ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
                    : { duration: 0.3 }
                }
              >
                <motion.div
                  className="cci-gift-lid"
                  animate={
                    stage === "giftOpen" || stage === "reveal"
                      ? { y: -175, x: 64, rotate: 38, opacity: 0 }
                      : { y: 0, x: 0, rotate: 0, opacity: 1 }
                  }
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="cci-bow">
                    <span className="cci-bow-loop left" />
                    <span className="cci-bow-loop right" />
                    <span className="cci-bow-knot" />
                  </div>
                  <div className="cci-lid-ribbon" />
                </motion.div>

                <motion.div
                  className="cci-gift-glow"
                  animate={{
                    opacity: stage === "giftOpen" || stage === "reveal" ? 1 : 0.25,
                    scale: stage === "giftOpen" || stage === "reveal" ? 2.8 : 0.8,
                  }}
                  transition={{ duration: 0.55 }}
                />

                <div className="cci-gift-base">
                  <div className="cci-base-ribbon-v" />
                  <div className="cci-base-ribbon-h" />
                </div>
              </motion.button>

              <div className="cci-gift-floor-glow" aria-hidden="true" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function ReplayIconButton({ onReplay }) {
  return (
    <motion.button
      className="cci-replay-icon-btn"
      onClick={onReplay}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.12, rotate: -25 }}
      whileTap={{ scale: 0.92 }}
      aria-label="Replay"
    >
      <RotateCcw size={18} />
    </motion.button>
  );
}
