"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useSocket } from "./lib/useSocket";
import { ThemeToggle } from "./components/ThemeToggle";
import { Sheet } from "./components/Sheet";

type SheetId = "features" | "how" | "leaderboard" | null;

const FEATURES = [
  {
    id: "mc",
    icon: "mc",
    color: "",
    title: "Multiple choice",
    summary: "Four options, one correct answer.",
    detail: [
      "The host writes the question and adds up to four answer options.",
      "One option is marked as the correct answer.",
      "The host sets a time limit per question, usually between 10 and 30 seconds.",
      "Players tap an option. Once submitted, the answer is locked.",
      "Points are awarded using the speed formula. Faster correct answers score higher.",
    ],
  },
  {
    id: "tf",
    icon: "tf",
    color: "teal",
    title: "True or False",
    summary: "Two choices, zero hesitation.",
    detail: [
      "Best for warm up rounds or quick refresher questions.",
      "The host writes a statement. Players decide if it is true or false.",
      "Time limits are typically short, between 5 and 10 seconds.",
      "Scoring follows the same speed formula as multiple choice.",
      "Great for keeping the energy up between heavier rounds.",
    ],
  },
  {
    id: "ms",
    icon: "ms",
    color: "amber",
    title: "Multi-select",
    summary: "Players pick every correct option.",
    detail: [
      "The host defines a set of options and marks two or more as correct.",
      "Players must select every correct option before submitting.",
      "The host can enable partial credit, so players who pick some correct answers still score.",
      "Selecting a wrong option cancels the entire submission in strict mode.",
      "Works well for questions with layered answers, like listing ingredients or steps.",
    ],
  },
  {
    id: "ti",
    icon: "ti",
    color: "rose",
    title: "Type-in answer",
    summary: "Free text, matched against accepted answers.",
    detail: [
      "The host writes the question and lists every accepted answer.",
      "Matching ignores capital letters and extra spaces by default.",
      "Common misspellings can be added as alternate accepted answers.",
      "Time limits are usually a bit longer because typing takes more time.",
      "Useful for names, numbers, dates, and short factual answers.",
    ],
  },
  {
    id: "img",
    icon: "img",
    color: "",
    title: "Image-based",
    summary: "Attach images to questions or options.",
    detail: [
      "The host can attach an image to the question itself or to each option.",
      "Common uses: identify the flag, name the logo, spot the landmark, read the chart.",
      "Images are shown to every player at the same moment.",
      "Combines well with any other format, so an image question can still be multiple choice.",
      "Keep images under one megabyte for fast loading on slow connections.",
    ],
  },
];

const STEPS = [
  {
    n: 1,
    title: "Create",
    summary: "Build the quiz as host.",
    detail: [
      "Enter your name and click Create room.",
      "Add a title for the quiz so players know what they are joining.",
      "Add questions one at a time. Each question has a prompt, a type, a timer, and points.",
      "Reorder questions using drag and drop before the quiz starts.",
      "Preview any question to check how it will look on a player screen.",
    ],
  },
  {
    n: 2,
    title: "Share",
    summary: "Send the room code.",
    detail: [
      "The room gets a six character code when it is created.",
      "Share the code in chat, in a call, or show it on a shared screen.",
      "Players open the site, type their name, enter the code, and they are in.",
      "No account, no email, no download. The whole join flow takes about five seconds.",
      "The lobby shows every connected player before you start.",
    ],
  },
  {
    n: 3,
    title: "Answer",
    summary: "Run the questions live.",
    detail: [
      "The host clicks Start when everyone is ready.",
      "The question appears on every screen at the same moment.",
      "A timer counts down. Players tap or type their answer before it hits zero.",
      "The host can pause the timer, skip a question, or remove a disruptive player.",
      "No answer counts are shown during the question, so nobody can copy from the crowd.",
    ],
  },
  {
    n: 4,
    title: "Win",
    summary: "Watch the leaderboard reshuffle.",
    detail: [
      "Points are awarded the moment a player answers correctly.",
      "Formula: max points multiplied by one minus the fraction of the timer used.",
      "Wrong answers score zero. No negative points.",
      "The leaderboard reorders live and smoothly animates as scores change.",
      "At the end, the top three players see a podium and the host sees the full breakdown.",
    ],
  },
];

export default function Home() {
  const router = useRouter();
  const socket = useSocket();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"home" | "join">("home");
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [activeSheet, setActiveSheet] = useState<SheetId>(null);
  const [hoveredNav, setHoveredNav] = useState<SheetId>(null);

  const [openFeature, setOpenFeature] = useState<string | null>(null);
  const [openStep, setOpenStep] = useState<number | null>(null);

  // The pill sits under whichever nav item is currently hovered, or
  // under the active sheet's item if the user is not hovering.
  const pillTarget = hoveredNav || activeSheet;

  const closeSheet = () => {
    setActiveSheet(null);
    setOpenFeature(null);
    setOpenStep(null);
  };

  const reloadToHome = () => {
    window.location.href = "/";
  };

  const navItems: { id: Exclude<SheetId, null>; label: string }[] = [
    { id: "features", label: "Features" },
    { id: "how", label: "How it works" },
    { id: "leaderboard", label: "Leaderboard" },
  ];

  const createRoom = () => {
    if (!name.trim() || !socket) return;
    setError("");
    setConnecting(true);

    // 1. Send the event without the callback
    socket.emit("create-room", { hostName: name.trim() });

    // 2. Listen for the "room-created" event the server sends back
    const handleRoomCreated = ({ code }: { code: string }) => {
      setConnecting(false);
      router.push(`/lobby/${code}`);
    };
    socket.once("room-created", handleRoomCreated);

    // 3. Add a safety timeout so the button doesn't spin forever if it fails
    setTimeout(() => {
      if (connecting) {
        setConnecting(false);
        setError("Connection timed out. Please try again.");
        socket.off("room-created", handleRoomCreated);
      }
    }, 8000);
  };

  const joinRoom = () => {
    if (!name.trim() || !code.trim() || !socket) return;
    setError("");
    setConnecting(true);
    socket.emit(
      "join-room",
      { code: code.trim().toUpperCase(), name: name.trim() },
      ({ ok, error }) => {
        setConnecting(false);
        if (!ok) {
          setError(error || "Failed to join");
          return;
        }
        router.push(`/lobby/${code.trim().toUpperCase()}`);
      }
    );
  };

  return (
    <main className="page-bg flex min-h-screen flex-col">
      <div className="grain" aria-hidden />
      <div className="glow-teal" aria-hidden />
      <div className="glow-rose" aria-hidden />

      {/* NAVBAR */}
      <motion.nav
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="navbar relative z-20 mx-auto mt-6 flex w-[calc(100%-2rem)] max-w-5xl items-center justify-between px-3 py-2.5 sm:px-4"
      >
        {/* Logo - clickable, reloads */}
        <button
          onClick={reloadToHome}
          aria-label="QuizRush home"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "6px 10px",
            marginLeft: 4,
            border: "none",
            background: "transparent",
            borderRadius: 999,
            cursor: "pointer",
            transition: "background 0.2s ease, transform 0.15s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "var(--control-bg)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id="bolt" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="100%" stopColor="var(--accent-teal)" />
              </linearGradient>
            </defs>
            <path
              d="M13 2L4.5 13.5H11L10 22L19.5 10H13L13 2Z"
              fill="url(#bolt)"
              stroke="url(#bolt)"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="text-[14px] font-semibold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            QuizRush
          </span>
        </button>

        {/* Center nav - with sliding pill */}
        <div
          className="hidden items-center gap-1 sm:flex"
          onMouseLeave={() => setHoveredNav(null)}
        >
          {navItems.map((item) => {
            const isHovered = hoveredNav === item.id;
            const isActive = activeSheet === item.id;
            const showPill = pillTarget === item.id;

            return (
              <button
                key={item.id}
                className="nav-link"
                onMouseEnter={() => setHoveredNav(item.id)}
                onFocus={() => setHoveredNav(item.id)}
                onClick={() => setActiveSheet(item.id)}
                style={{
                  color: isActive
                    ? "var(--accent)"
                    : isHovered
                    ? "var(--text-primary)"
                    : "var(--text-secondary)",
                  position: "relative",
                }}
              >
                {showPill && (
                  <motion.span
                    layoutId="navPill"
                    className="nav-pill"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{
                      opacity: activeSheet ? 0.35 : 1,
                      scale: activeSheet ? 0.92 : 1,
                    }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{
                      type: "spring",
                      stiffness: 500,
                      damping: 35,
                      mass: 0.7,
                      opacity: { duration: 0.25, ease: [0.22, 1, 0.36, 1] },
                    }}
                    aria-hidden
                  />
                )}
                <span className="nav-link-inner">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 pr-1">
          <div className="hidden items-center gap-2 sm:flex">
            <span
              className={`status-dot ${
                socket ? "is-connected" : "is-connecting"
              }`}
            />
            <span
              className="text-[11px] font-medium"
              style={{ color: "var(--text-tertiary)" }}
            >
              {socket ? "Live" : "..."}
            </span>
          </div>
          <ThemeToggle />
        </div>
      </motion.nav>

      {/* HERO */}
      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-14 sm:py-20">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="mb-10 max-w-2xl text-center"
        >
          <h1
            className="text-balance text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[52px]"
            style={{ color: "var(--text-primary)" }}
          >
            Realtime quizzes.{" "}
            <span className="text-accent-gradient">Fastest finger wins.</span>
          </h1>
          <p
            className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Host a quiz, share a code, watch the leaderboard reshuffle in real
            time as players race to answer.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="glass w-full max-w-[440px] p-8 sm:p-10"
        >
          <div className="space-y-5">
            <div>
              <label
                className="mb-2 block text-[11px] font-medium uppercase tracking-[0.08em]"
                style={{ color: "var(--text-secondary)" }}
              >
                Your name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex"
                className="input-glass"
              />
            </div>

            {mode === "join" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                style={{ overflow: "hidden" }}
              >
                <label
                  className="mb-2 block text-[11px] font-medium uppercase tracking-[0.08em]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Room code
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  maxLength={6}
                  className="input-glass text-center font-mono text-xl uppercase tracking-[0.3em]"
                />
              </motion.div>
            )}

            {error && (
              <div
                className="rounded-2xl px-3.5 py-2.5 text-sm"
                style={{
                  background: "var(--danger-soft)",
                  color: "var(--danger)",
                  border: "1px solid rgba(212, 58, 58, 0.22)",
                }}
              >
                {error}
              </div>
            )}

            {mode === "home" ? (
              <div className="flex gap-3 pt-1">
                <button
                  onClick={createRoom}
                  disabled={!name.trim() || !socket || connecting}
                  className="btn-primary flex-1"
                >
                  {connecting ? "Creating..." : "Create room"}
                </button>
                <button
                  onClick={() => setMode("join")}
                  disabled={!name.trim()}
                  className="btn-glass flex-1"
                >
                  Join room
                </button>
              </div>
            ) : (
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => {
                    setMode("home");
                    setError("");
                  }}
                  className="btn-glass px-4"
                  aria-label="Back"
                >
                  ←
                </button>
                <button
                  onClick={joinRoom}
                  disabled={
                    !name.trim() || !code.trim() || !socket || connecting
                  }
                  className="btn-primary flex-1"
                >
                  {connecting ? "Joining..." : "Enter room"}
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 pt-2">
              <span
                className={`status-dot ${
                  socket ? "is-connected" : "is-connecting"
                }`}
              />
              <p
                className="text-[12px]"
                style={{ color: "var(--text-secondary)" }}
              >
                {socket ? "Connected to server" : "Connecting..."}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* FOOTER */}
      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="relative z-10 mx-auto mb-6 flex w-[calc(100%-2rem)] max-w-5xl items-center justify-between px-2 pb-2"
      >
        <p
          className="text-[11.5px] tracking-tight"
          style={{ color: "var(--text-tertiary)" }}
        >
          Built with Next.js, Socket.IO, Framer Motion
        </p>
        <p
          className="hidden text-[11.5px] tracking-tight sm:block"
          style={{ color: "var(--text-tertiary)" }}
        >
          © 2026 QuizRush
        </p>
      </motion.footer>

      {/* ============ SHEET: FEATURES ============ */}
      <Sheet
        open={activeSheet === "features"}
        onClose={closeSheet}
        title="Question types"
        subtitle="Tap any format to see how it works and when to use it."
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {FEATURES.map((f) => {
            const isOpen = openFeature === f.id;
            return (
              <button
                key={f.id}
                className={`sheet-row ${isOpen ? "open" : ""}`}
                onClick={() => setOpenFeature(isOpen ? null : f.id)}
                aria-expanded={isOpen}
              >
                <div className="sheet-row-inner">
                  <div className={`sheet-icon ${f.color}`}>
                    {f.icon === "mc" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 6h11M9 12h11M9 18h11" />
                        <circle cx="4" cy="6" r="1.5" fill="currentColor" stroke="none" />
                        <circle cx="4" cy="12" r="1.5" fill="currentColor" stroke="none" />
                        <circle cx="4" cy="18" r="1.5" fill="currentColor" stroke="none" />
                      </svg>
                    )}
                    {f.icon === "tf" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6L9 17l-5-5" />
                      </svg>
                    )}
                    {f.icon === "ms" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 11l3 3L22 4" />
                        <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                      </svg>
                    )}
                    {f.icon === "ti" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="6" width="20" height="12" rx="2" />
                        <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
                      </svg>
                    )}
                    {f.icon === "img" && (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="9" cy="9" r="2" />
                        <path d="M21 15l-5-5L5 21" />
                      </svg>
                    )}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                      {f.title}
                    </p>
                    <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--text-secondary)" }}>
                      {f.summary}
                    </p>
                  </div>
                  <svg className="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </div>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="detail"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: "hidden" }}
                    >
                      <div className="sheet-detail">
                        <ul>
                          {f.detail.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* ============ SHEET: HOW IT WORKS ============ */}
      <Sheet
        open={activeSheet === "how"}
        onClose={closeSheet}
        title="How it works"
        subtitle="Tap any step to see the full flow and practical tips."
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {STEPS.map((s) => {
            const isOpen = openStep === s.n;
            return (
              <button
                key={s.n}
                className={`sheet-row ${isOpen ? "open" : ""}`}
                onClick={() => setOpenStep(isOpen ? null : s.n)}
                aria-expanded={isOpen}
              >
                <div className="sheet-row-inner">
                  <div className="step-num">{s.n}</div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                      {s.title}
                    </p>
                    <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--text-secondary)" }}>
                      {s.summary}
                    </p>
                  </div>
                  <svg className="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </div>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="detail"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      style={{ overflow: "hidden" }}
                    >
                      <div className="sheet-detail">
                        <ul>
                          {s.detail.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* ============ SHEET: LEADERBOARD ============ */}
      <Sheet
        open={activeSheet === "leaderboard"}
        onClose={closeSheet}
        title="Leaderboard"
        subtitle="Here is a sample table showing how the live board looks mid game."
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <span className="sample-badge">
            <span className="dot" />
            Sample data
          </span>
          <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>
            Live reshuffling
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {[
            { rank: 1, name: "Alex", score: 4820, color: "var(--accent)" },
            { rank: 2, name: "Maya", score: 4310, color: "var(--accent-teal)" },
            { rank: 3, name: "Dev", score: 3900, color: "var(--accent-amber)" },
            { rank: 4, name: "Sara", score: 3420, color: "var(--accent-rose)" },
            { rank: 5, name: "Kai", score: 2980, color: "var(--accent)" },
          ].map((p) => (
            <div key={p.rank} className="lb-row">
              <div className={`lb-rank ${p.rank === 1 ? "top" : ""}`}>
                {p.rank}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 999,
                    background: p.color,
                    boxShadow: `0 0 8px ${p.color}`,
                  }}
                />
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 500,
                    color: "var(--text-primary)",
                  }}
                >
                  {p.name}
                </span>
              </div>
              <span
                className="tabular-nums"
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                }}
              >
                {p.score.toLocaleString()}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 20,
            padding: 14,
            borderRadius: 16,
            background: "rgba(255, 255, 255, 0.4)",
            border: "1px solid rgba(255, 255, 255, 0.7)",
            fontSize: 12.5,
            lineHeight: 1.6,
            color: "var(--text-secondary)",
          }}
        >
          <p style={{ margin: 0 }}>
            <strong style={{ color: "var(--text-primary)", fontWeight: 600 }}>
              Scoring formula:
            </strong>{" "}
            max points multiplied by one minus the fraction of the timer used.
            Answer fast and answer right to climb.
          </p>
          <p style={{ margin: "10px 0 0" }}>
            <strong style={{ color: "var(--text-primary)", fontWeight: 600 }}>
              Live updates:
            </strong>{" "}
            the board reorders after every question with a spring animation, so
            nobody misses the moment their rank changes.
          </p>
          <p style={{ margin: "10px 0 0" }}>
            <strong style={{ color: "var(--text-primary)", fontWeight: 600 }}>
              Anti-copy:
            </strong>{" "}
            answer counts stay hidden until the timer ends. Nobody can peek at
            the crowd.
          </p>
        </div>
      </Sheet>
    </main>
  );
}
