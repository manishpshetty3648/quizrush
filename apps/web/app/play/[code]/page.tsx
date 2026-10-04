"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useSocket } from "../../lib/useSocket";
import { ThemeToggle } from "../../components/ThemeToggle";
import type { Player, Question, RevealEntry } from "@quizrush/shared";

type Phase = "waiting" | "question" | "reveal" | "ended";

interface QuestionState {
  index: number;
  total: number;
  question: Question;
  startedAt: number;
  endsAt: number;
}

export default function PlayPage() {
  const params = useParams();
  const router = useRouter();
  const code = (params?.code as string) || "";
  const socket = useSocket();

  const [phase, setPhase] = useState<Phase>("waiting");
  const [question, setQuestion] = useState<QuestionState | null>(null);
  const [paused, setPaused] = useState(false);
  const [reveal, setReveal] = useState<{
    correctAnswer: string | string[];
    entries: RevealEntry[];
    leaderboard: Player[];
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<Player[]>([]);
  const [finalLeaderboard, setFinalLeaderboard] = useState<Player[] | null>(null);

  const [selected, setSelected] = useState<string[]>([]);
  const [textAnswer, setTextAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  const [isHost, setIsHost] = useState(false);

  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /* ---------- Socket listeners ---------- */

  useEffect(() => {
    if (!socket || !code) return;

    const onRoomState = (s: {
      players: Player[];
      answeredCount?: number;
    }) => {
      const me = s.players.find((p) => p.id === socket.id);
      setIsHost(me?.isHost ?? false);
      setLeaderboard(s.players);
      if (typeof s.answeredCount === "number") setAnsweredCount(s.answeredCount);
    };

    const onQuestionStarted = (payload: {
      index: number;
      total: number;
      question: Question;
      startedAt: number;
      endsAt: number;
    }) => {
      setPhase("question");
      setPaused(false);
      setReveal(null);
      setSelected([]);
      setTextAnswer("");
      setSubmitted(false);
      setAnsweredCount(0);
      setQuestion({
        index: payload.index,
        total: payload.total,
        question: payload.question,
        startedAt: payload.startedAt,
        endsAt: payload.endsAt,
      });
    };

    const onPaused = ({ paused: p }: { paused: boolean }) => setPaused(p);

    const onRevealed = (payload: {
      correctAnswer: string | string[];
      entries: RevealEntry[];
      leaderboard: Player[];
    }) => {
      setPhase("reveal");
      setReveal({
        correctAnswer: payload.correctAnswer,
        entries: payload.entries,
        leaderboard: payload.leaderboard,
      });
    };

    const onScoreboard = ({ players }: { players: Player[] }) =>
      setLeaderboard(players);

    const onEnded = ({ finalLeaderboard }: { finalLeaderboard: Player[] }) => {
      setPhase("ended");
      setFinalLeaderboard(finalLeaderboard);
    };

    const onKicked = ({ reason }: { reason: string }) => {
      alert(reason);
      router.push("/");
    };

    socket.on("room-state", onRoomState);
    socket.on("question-started", onQuestionStarted);
    socket.on("question-paused", onPaused);
    socket.on("question-revealed", onRevealed);
    socket.on("scoreboard-update", onScoreboard);
    socket.on("quiz-ended", onEnded);
    socket.on("player-kicked", onKicked);

    socket.emit("request-state", { code });

    return () => {
      socket.off("room-state", onRoomState);
      socket.off("question-started", onQuestionStarted);
      socket.off("question-paused", onPaused);
      socket.off("question-revealed", onRevealed);
      socket.off("scoreboard-update", onScoreboard);
      socket.off("quiz-ended", onEnded);
      socket.off("player-kicked", onKicked);
    };
  }, [socket, code, router]);

  /* ---------- Local timer tick ---------- */

  useEffect(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (phase !== "question" || !question || paused) return;

    const tick = () => {
      const now = Date.now();
      setTimeRemaining(Math.max(0, question.endsAt - now));
    };
    tick();
    tickRef.current = setInterval(tick, 100);

    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [phase, question, paused]);

  /* ---------- Answer submission ---------- */

  const submitNow = (answer: string | string[]) => {
    if (!socket || !question || submitted || isHost) return;
    socket.emit(
      "submit-answer",
      {
        code,
        answer: {
          questionId: question.question.id,
          answer,
          timestamp: Date.now(),
        },
      },
      (res: { ok: boolean; error?: string }) => {
        if (res.ok) setSubmitted(true);
      }
    );
  };

  const handleChoiceClick = (optId: string) => {
    if (submitted || isHost) return;
    const qType = question?.question.type;
    if (qType === "multi-select") {
      setSelected((prev) =>
        prev.includes(optId)
          ? prev.filter((x) => x !== optId)
          : [...prev, optId]
      );
    } else {
      setSelected([optId]);
      submitNow(optId);
    }
  };

  const handleMultiSubmit = () => {
    if (selected.length === 0) return;
    submitNow(selected);
  };

  const handleTextSubmit = () => {
    if (!textAnswer.trim()) return;
    submitNow(textAnswer.trim());
  };

  /* ---------- Host controls ---------- */

  const hostNext = () => socket?.emit("next-question", { code });
  const hostSkip = () => socket?.emit("skip-question", { code });
  const hostPause = () =>
    socket?.emit("pause-question", { code, paused: !paused });
  const hostEnd = () => {
    if (confirm("End the quiz now?")) socket?.emit("end-quiz", { code });
  };

  /* ---------- Derived ---------- */

  const myEntry = useMemo(
    () => reveal?.entries.find((e) => e.playerId === socket?.id),
    [reveal, socket?.id]
  );

  const progress = question
    ? ((question.endsAt - timeRemaining) /
        (question.endsAt - question.startedAt)) *
      100
    : 0;

  const secondsLeft = Math.ceil(timeRemaining / 1000);

  const timerColor =
    progress > 65
      ? "var(--danger)"
      : progress > 35
      ? "var(--accent-amber)"
      : "var(--accent)";

  /* ================================================================
     RENDER
  ================================================================ */

  // ---------- ENDED ----------
  if (phase === "ended" && finalLeaderboard) {
    const podium = finalLeaderboard.slice(0, 3);
    const rest = finalLeaderboard.slice(3);
    const medals = ["#d97a04", "#8a919c", "#a86b1f"];

    return (
      <main className="page-bg flex min-h-screen flex-col">
        <div className="grain" aria-hidden />
        <div className="glow-teal" aria-hidden />
        <div className="glow-rose" aria-hidden />

        <section className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-16">
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            style={{
              margin: 0,
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "var(--text-primary)",
              textAlign: "center",
            }}
          >
            Final results
          </motion.h1>
          <p
            style={{
              margin: "6px 0 40px",
              fontSize: 14,
              color: "var(--text-secondary)",
              textAlign: "center",
            }}
          >
            Here is how everyone finished.
          </p>

          {finalLeaderboard.length === 0 ? (
            <p
              style={{
                fontSize: 14,
                color: "var(--text-tertiary)",
                marginBottom: 32,
              }}
            >
              No players answered.
            </p>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "center",
                  gap: 12,
                  marginBottom: 32,
                }}
              >
                {[1, 0, 2].map((order) => {
                  const p = podium[order];
                  if (!p) return <div key={order} style={{ width: 110 }} />;
                  const heights = [140, 180, 120];
                  const height = heights[order];
                  return (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, y: 40 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.6,
                        delay: 0.1 + order * 0.12,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{
                        width: 110,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 999,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 18,
                          fontWeight: 700,
                          color: "#fff",
                          background: `linear-gradient(180deg, ${medals[order]} 0%, ${medals[order]}cc 100%)`,
                          boxShadow: `0 4px 16px -4px ${medals[order]}80, inset 0 1px 0 0 rgba(255,255,255,0.3)`,
                        }}
                      >
                        {order + 1}
                      </div>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 13,
                          fontWeight: 600,
                          color: "var(--text-primary)",
                          textAlign: "center",
                          maxWidth: 100,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {p.name}
                      </p>
                      <div
                        style={{
                          width: "100%",
                          height,
                          borderRadius: "16px 16px 0 0",
                          background:
                            "linear-gradient(180deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.25) 100%)",
                          border: "1px solid rgba(255, 255, 255, 0.75)",
                          borderBottom: "none",
                          boxShadow:
                            "inset 0 1px 0 0 rgba(255,255,255,0.9), 0 8px 24px -8px rgba(20,24,30,0.15)",
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "center",
                          paddingTop: 14,
                          fontSize: 14,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {p.score.toLocaleString()}
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {rest.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.5,
                    delay: 0.6,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="glass"
                  style={{ width: "100%", maxWidth: 420, padding: 20 }}
                >
                  <p
                    style={{
                      margin: "0 0 12px",
                      fontSize: 11,
                      fontWeight: 500,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Everyone else
                  </p>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {rest.map((p, i) => (
                      <div
                        key={p.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "10px 14px",
                          borderRadius: 14,
                          background: "rgba(255, 255, 255, 0.45)",
                          border: "1px solid rgba(255, 255, 255, 0.7)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              color: "var(--text-tertiary)",
                              width: 20,
                              textAlign: "center",
                            }}
                          >
                            {i + 4}
                          </span>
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
                </motion.div>
              )}
            </>
          )}

          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => router.push("/")}
            className="btn-primary"
            style={{ marginTop: 32 }}
          >
            Back to home
          </motion.button>
        </section>
      </main>
    );
  }

  // ---------- WAITING ----------
  if (phase === "waiting") {
    return (
      <main className="page-bg flex min-h-screen flex-col items-center justify-center">
        <div className="grain" aria-hidden />
        <div className="glow-teal" aria-hidden />
        <div className="glow-rose" aria-hidden />
        <div className="relative z-10 text-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "linear" }}
            style={{
              width: 26,
              height: 26,
              borderRadius: 999,
              border: "2px solid var(--accent-soft)",
              borderTopColor: "var(--accent)",
              margin: "0 auto 16px",
            }}
          />
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: "var(--text-secondary)",
            }}
          >
            Getting ready...
          </p>
        </div>
      </main>
    );
  }

  // ---------- QUESTION / REVEAL ----------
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
        <div className="flex items-center gap-2.5 pl-2">
          <span
            className="text-[12px] font-semibold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Room {code}
          </span>
        </div>

        {question && (
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--text-secondary)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            Question {question.index + 1} / {question.total}
          </span>
        )}

        <div className="flex items-center gap-3 pr-1">
          {isHost && (
            <>
              {phase === "question" && (
                <>
                  <button
                    onClick={hostPause}
                    className="nav-link"
                    style={{ fontSize: 12 }}
                  >
                    {paused ? "Resume" : "Pause"}
                  </button>
                  <button
                    onClick={hostSkip}
                    className="nav-link"
                    style={{ fontSize: 12 }}
                  >
                    Skip
                  </button>
                </>
              )}
              {phase === "reveal" && (
                <button
                  onClick={hostNext}
                  className="nav-link"
                  style={{ fontSize: 12, color: "var(--accent)" }}
                >
                  Next →
                </button>
              )}
              <button
                onClick={hostEnd}
                className="nav-link"
                style={{ fontSize: 12, color: "var(--danger)" }}
              >
                End
              </button>
            </>
          )}
          <span
            className={`status-dot ${socket ? "is-connected" : "is-connecting"}`}
          />
          <ThemeToggle />
        </div>
      </motion.nav>

      {/* TIMER BAR */}
      {phase === "question" && question && (
        <div
          style={{
            position: "relative",
            zIndex: 10,
            width: "calc(100% - 2rem)",
            maxWidth: 1024,
            margin: "16px auto 0",
            height: 6,
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.5)",
            border: "1px solid rgba(255, 255, 255, 0.7)",
            overflow: "hidden",
            boxShadow: "inset 0 1px 2px rgba(20,24,30,0.08)",
          }}
        >
          <motion.div
            animate={{ width: `${Math.max(0, 100 - progress)}%` }}
            transition={{ duration: 0.15, ease: "linear" }}
            style={{
              height: "100%",
              background: timerColor,
              borderRadius: 999,
              transition: "background 0.4s ease",
            }}
          />
        </div>
      )}

      {/* MAIN CONTENT */}
      <section className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-8">
        <AnimatePresence mode="wait">
          {/* QUESTION PHASE */}
          {phase === "question" && question && (
            <motion.div
              key={`q-${question.question.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{ display: "flex", flexDirection: "column", gap: 20 }}
            >
              {/* Question card */}
              <div className="glass" style={{ padding: 28 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 16,
                  }}
                >
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      padding: "4px 10px",
                      borderRadius: 999,
                      background: "var(--accent-soft)",
                      color: "var(--accent)",
                      border: "1px solid rgba(79, 109, 255, 0.22)",
                    }}
                  >
                    {question.question.type.replace("-", " ")}
                  </span>
                  <span
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      color: timerColor,
                      fontVariantNumeric: "tabular-nums",
                      transition: "color 0.4s ease",
                    }}
                  >
                    {paused ? "Paused" : `${secondsLeft}s`}
                  </span>
                </div>

                {question.question.imageUrl && (
                  <div
                    style={{
                      marginBottom: 16,
                      borderRadius: 18,
                      overflow: "hidden",
                      border: "1px solid rgba(255,255,255,0.7)",
                      boxShadow: "0 8px 24px -8px rgba(20,24,30,0.15)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={question.question.imageUrl}
                      alt="Question"
                      style={{
                        display: "block",
                        width: "100%",
                        maxHeight: 280,
                        objectFit: "cover",
                      }}
                    />
                  </div>
                )}

                <h2
                  style={{
                    margin: 0,
                    fontSize: 24,
                    fontWeight: 600,
                    lineHeight: 1.3,
                    letterSpacing: "-0.02em",
                    color: "var(--text-primary)",
                  }}
                >
                  {question.question.prompt}
                </h2>
              </div>

              {/* Answer options - host spectates, does not answer */}
              {isHost ? (
                <div
                  className="glass"
                  style={{ padding: 32, textAlign: "center" }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Spectating
                  </p>
                  <p
                    style={{
                      margin: "14px 0 0",
                      fontSize: 36,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontVariantNumeric: "tabular-nums",
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {answeredCount}
                    <span
                      style={{
                        fontSize: 18,
                        fontWeight: 500,
                        color: "var(--text-secondary)",
                        marginLeft: 8,
                      }}
                    >
                      answered
                    </span>
                  </p>
                  <div
                    style={{
                      marginTop: 22,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 10,
                    }}
                  >
                    <motion.span
                      animate={{ opacity: [1, 0.5, 1], scale: [1, 1.2, 1] }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      style={{
                        display: "inline-block",
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: paused
                          ? "var(--accent-amber)"
                          : "var(--accent)",
                        boxShadow: paused
                          ? "0 0 0 4px var(--accent-amber-soft, rgba(217,122,4,0.14))"
                          : "0 0 0 4px var(--accent-soft)",
                      }}
                    />
                    <span
                      style={{
                        fontSize: 13,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {paused ? "Paused" : "Players answering..."}
                    </span>
                  </div>
                </div>
              ) : question.question.type === "type-in" ? (
                <div className="glass" style={{ padding: 24 }}>
                  <input
                    type="text"
                    value={textAnswer}
                    onChange={(e) => setTextAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleTextSubmit();
                    }}
                    disabled={submitted}
                    placeholder="Type your answer..."
                    className="input-glass"
                    style={{
                      textAlign: "center",
                      fontSize: 18,
                      padding: "16px 20px",
                    }}
                    autoFocus
                  />
                  <motion.button
                    whileTap={{ scale: 0.985 }}
                    onClick={handleTextSubmit}
                    disabled={submitted || !textAnswer.trim()}
                    className="btn-primary"
                    style={{ width: "100%", marginTop: 12 }}
                  >
                    {submitted ? "Submitted" : "Submit answer"}
                  </motion.button>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      question.question.options?.length === 2
                        ? "1fr 1fr"
                        : "1fr",
                    gap: 10,
                  }}
                >
                  {question.question.options?.map((opt) => {
                    const isSelected = selected.includes(opt.id);
                    const isMulti = question.question.type === "multi-select";
                    return (
                      <motion.button
                        key={opt.id}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => handleChoiceClick(opt.id)}
                        disabled={submitted}
                        style={{
                          padding: "18px 20px",
                          borderRadius: 18,
                          fontSize: 16,
                          fontWeight: 500,
                          textAlign: "left",
                          cursor: submitted ? "default" : "pointer",
                          background: isSelected
                            ? "var(--accent-soft)"
                            : "rgba(255, 255, 255, 0.55)",
                          border: isSelected
                            ? "1px solid var(--accent)"
                            : "1px solid rgba(255, 255, 255, 0.7)",
                          color: isSelected
                            ? "var(--accent)"
                            : "var(--text-primary)",
                          boxShadow: isSelected
                            ? "inset 0 1px 0 0 rgba(255,255,255,0.7), 0 0 0 4px var(--accent-soft)"
                            : "inset 0 1px 0 0 rgba(255, 255, 255, 0.85), 0 2px 6px -2px rgba(20,24,30,0.06)",
                          transition:
                            "all 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                        }}
                      >
                        <span
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: isMulti ? 6 : 999,
                            border: isSelected
                              ? "1px solid var(--accent)"
                              : "1px solid var(--control-border)",
                            background: isSelected
                              ? "var(--accent)"
                              : "transparent",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {isSelected && (
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#fff"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          )}
                        </span>
                        {opt.text}
                      </motion.button>
                    );
                  })}

                  {question.question.type === "multi-select" && (
                    <motion.button
                      whileTap={{ scale: 0.985 }}
                      onClick={handleMultiSubmit}
                      disabled={submitted || selected.length === 0}
                      className="btn-primary"
                      style={{ marginTop: 4 }}
                    >
                      {submitted
                        ? "Submitted"
                        : `Submit ${
                            selected.length > 0 ? `(${selected.length})` : ""
                          }`}
                    </motion.button>
                  )}
                </div>
              )}

              {submitted && !isHost && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  style={{
                    margin: 0,
                    textAlign: "center",
                    fontSize: 13,
                    color: "var(--text-secondary)",
                  }}
                >
                  Answer locked. Waiting for the timer...
                </motion.p>
              )}
            </motion.div>
          )}

          {/* REVEAL PHASE */}
          {phase === "reveal" && reveal && question && (
            <motion.div
              key={`r-${question.question.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr",
                gap: 20,
              }}
              className="lg:!grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
            >
              <div
                style={{ display: "flex", flexDirection: "column", gap: 16 }}
              >
                {!isHost ? (
                  <div
                    className="glass"
                    style={{
                      padding: 24,
                      textAlign: "center",
                      borderColor: myEntry?.correct
                        ? "rgba(16, 161, 94, 0.4)"
                        : "rgba(212, 58, 58, 0.3)",
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: 11,
                        fontWeight: 500,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Your result
                    </p>
                    <h2
                      style={{
                        margin: "8px 0 4px",
                        fontSize: 28,
                        fontWeight: 700,
                        color: myEntry?.correct
                          ? "var(--success)"
                          : "var(--danger)",
                      }}
                    >
                      {myEntry?.correct
                        ? "Correct"
                        : myEntry
                        ? "Incorrect"
                        : "No answer"}
                    </h2>
                    {myEntry && myEntry.correct && myEntry.pointsAwarded > 0 && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: 14,
                          fontWeight: 600,
                          color: "var(--success)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        +{myEntry.pointsAwarded} points
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="glass" style={{ padding: 24, textAlign: "center" }}>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 11,
                        fontWeight: 500,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Round complete
                    </p>
                    <p
                      style={{
                        margin: "8px 0 0",
                        fontSize: 15,
                        color: "var(--text-primary)",
                      }}
                    >
                      {reveal.entries.filter((e) => e.correct).length} of{" "}
                      {reveal.entries.length} answered correctly
                    </p>
                  </div>
                )}

                <div className="glass" style={{ padding: 20 }}>
                  <p
                    style={{
                      margin: "0 0 10px",
                      fontSize: 11,
                      fontWeight: 500,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--text-secondary)",
                    }}
                  >
                    Correct answer
                  </p>
                  <div
                    style={{
                      padding: "12px 16px",
                      borderRadius: 14,
                      background: "var(--success-soft)",
                      border: "1px solid rgba(16, 161, 94, 0.3)",
                      fontSize: 15,
                      fontWeight: 500,
                      color: "var(--success)",
                    }}
                  >
                    {Array.isArray(reveal.correctAnswer)
                      ? reveal.correctAnswer
                          .map((id) => {
                            const opt = question.question.options?.find(
                              (o) => o.id === id
                            );
                            return opt?.text ?? id;
                          })
                          .join(", ")
                      : question.question.options?.find(
                          (o) => o.id === reveal.correctAnswer
                        )?.text ?? String(reveal.correctAnswer)}
                  </div>
                </div>
              </div>

              <div className="glass" style={{ padding: 20 }}>
                <p
                  style={{
                    margin: "0 0 12px",
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--text-secondary)",
                  }}
                >
                  Leaderboard
                </p>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  {reveal.leaderboard.slice(0, 8).map((p, i) => (
                    <motion.div
                      key={p.id}
                      layout
                      transition={{
                        duration: 0.3,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "9px 12px",
                        borderRadius: 12,
                        background:
                          p.id === socket?.id
                            ? "var(--accent-soft)"
                            : "rgba(255, 255, 255, 0.4)",
                        border:
                          p.id === socket?.id
                            ? "1px solid rgba(79, 109, 255, 0.3)"
                            : "1px solid rgba(255, 255, 255, 0.7)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            color:
                              i === 0
                                ? "var(--accent-amber)"
                                : "var(--text-tertiary)",
                            width: 18,
                            textAlign: "center",
                          }}
                        >
                          {i + 1}
                        </span>
                        <span
                          style={{
                            fontSize: 13.5,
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
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: "var(--text-primary)",
                        }}
                      >
                        {p.score.toLocaleString()}
                      </span>
                    </motion.div>
                  ))}
                </div>

                {isHost && (
                  <motion.button
                    whileTap={{ scale: 0.985 }}
                    onClick={hostNext}
                    className="btn-primary"
                    style={{ width: "100%", marginTop: 16 }}
                  >
                    {question.index + 1 >= question.total
                      ? "See final results"
                      : "Next question →"}
                  </motion.button>
                )}

                {!isHost && (
                  <p
                    style={{
                      margin: "16px 0 0",
                      textAlign: "center",
                      fontSize: 12.5,
                      color: "var(--text-tertiary)",
                    }}
                  >
                    Waiting for the host...
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* FOOTER */}
      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="relative z-10 mx-auto mb-6 flex w-[calc(100%-2rem)] max-w-4xl items-center justify-between px-2 pb-2"
      >
        <p
          className="text-[11.5px] tracking-tight"
          style={{ color: "var(--text-tertiary)" }}
        >
          {paused ? "Paused by host" : "Live"}
        </p>
        <p
          className="hidden text-[11.5px] tracking-tight sm:block"
          style={{ color: "var(--text-tertiary)" }}
        >
          {leaderboard.length} player{leaderboard.length === 1 ? "" : "s"}
        </p>
      </motion.footer>
    </main>
  );
}