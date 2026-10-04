"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useSocket } from "../../lib/useSocket";
import { QuestionForm } from "../../components/QuestionForm";
import { ThemeToggle } from "../../components/ThemeToggle";
import type { RoomState, Question } from "@quizrush/shared";

const TYPE_LABELS: Record<string, string> = {
  "multiple-choice": "Multiple choice",
  "true-false": "True / False",
  "multi-select": "Multi-select",
  "type-in": "Type-in",
  "image-based": "Image",
};

export default function LobbyPage() {
  const params = useParams();
  const router = useRouter();
  const code = (params?.code as string) || "";
  const socket = useSocket();

  const [state, setState] = useState<RoomState | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [startError, setStartError] = useState("");
  const [starting, setStarting] = useState(false);

  const me = state?.players.find((p) => p.id === socket?.id);
  const isHost = me?.isHost ?? false;
  const players = state?.players ?? [];
  const questions = state?.questions ?? [];

  useEffect(() => {
    if (!socket || !code) return;

    const onState = (s: RoomState) => {
      if (s.code === code) setState(s);
    };

    const onStarted = () => {
      router.push(`/play/${code}`);
    };

    const onKicked = ({ reason }: { reason: string }) => {
      alert(reason);
      router.push("/");
    };

    socket.on("room-state", onState);
    socket.on("quiz-started", onStarted);
    socket.on("player-kicked", onKicked);

    socket.emit("request-state", { code });

    return () => {
      socket.off("room-state", onState);
      socket.off("quiz-started", onStarted);
      socket.off("player-kicked", onKicked);
    };
  }, [socket, code, router]);

  const handleAddQuestion = (q: Question) => {
    if (!socket) return;
    socket.emit("add-question", { code, question: q }, (res) => {
      if (res.ok) setShowForm(false);
    });
  };

  const handleRemoveQuestion = (questionId: string) => {
    if (!socket) return;
    socket.emit("remove-question", { code, questionId });
  };

  const handleStart = () => {
    if (!socket || questions.length === 0) return;
    setStarting(true);
    setStartError("");
    socket.emit("start-quiz", { code }, (res) => {
      setStarting(false);
      if (!res.ok) setStartError(res.error || "Failed to start");
    });
  };

  const handleKick = (playerId: string) => {
    if (!socket) return;
    socket.emit("kick-player", { code, playerId });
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
        <button
          onClick={() => (window.location.href = "/")}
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
            transition: "background 0.2s ease",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id="boltLobby" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="100%" stopColor="var(--accent-teal)" />
              </linearGradient>
            </defs>
            <path
              d="M13 2L4.5 13.5H11L10 22L19.5 10H13L13 2Z"
              fill="url(#boltLobby)"
              stroke="url(#boltLobby)"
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

        <div className="flex items-center gap-3 pr-1">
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
          <ThemeToggle />
        </div>
      </motion.nav>

      {/* CONTENT */}
      <section className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="glass mb-6 flex items-center justify-between p-6 sm:p-7"
        >
          <div>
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
              Room code
            </p>
            <h1
              style={{
                margin: "4px 0 0",
                fontSize: 40,
                fontWeight: 700,
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                letterSpacing: "0.16em",
                color: "var(--text-primary)",
              }}
            >
              {code}
            </h1>
            <p
              style={{
                margin: "6px 0 0",
                fontSize: 12.5,
                color: "var(--text-secondary)",
              }}
            >
              Share this with players so they can join.
            </p>
          </div>

          <div style={{ textAlign: "right" }}>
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
              Players
            </p>
            <p
              style={{
                margin: "4px 0 0",
                fontSize: 32,
                fontWeight: 700,
                color: "var(--text-primary)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {players.length}
            </p>
          </div>
        </motion.div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: 20,
          }}
          className="lg:!grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]"
        >
          {/* LEFT: Player roster */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.5,
              delay: 0.08,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="glass p-6"
          >
            <h2
              style={{
                margin: 0,
                fontSize: 14,
                fontWeight: 600,
                color: "var(--text-primary)",
              }}
            >
              In the room
            </h2>
            <p
              style={{
                margin: "4px 0 16px",
                fontSize: 12.5,
                color: "var(--text-secondary)",
              }}
            >
              {isHost
                ? "Players appear here as they join."
                : "Waiting for the host to start."}
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <AnimatePresence initial={false}>
                {players.map((p) => (
                  <motion.div
                    key={p.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{
                      duration: 0.3,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="inner-surface"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderRadius: 14,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          flexShrink: 0,
                          width: 28,
                          height: 28,
                          borderRadius: 999,
                          background: p.isHost
                            ? "linear-gradient(180deg, var(--accent) 0%, var(--accent-hover) 100%)"
                            : "var(--control-bg-hover)",
                          color: p.isHost ? "#fff" : "var(--text-secondary)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 12.5,
                          fontWeight: 600,
                          boxShadow: p.isHost
                            ? "inset 0 1px 0 0 rgba(255,255,255,0.3), 0 4px 12px -4px var(--accent-glow)"
                            : "inset 0 1px 0 0 rgba(255,255,255,0.5)",
                        }}
                      >
                        {p.name.charAt(0).toUpperCase()}
                      </span>
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 500,
                          color: "var(--text-primary)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {p.name}
                      </span>
                      {p.isHost && (
                        <span
                          style={{
                            flexShrink: 0,
                            fontSize: 10,
                            fontWeight: 600,
                            letterSpacing: "0.06em",
                            textTransform: "uppercase",
                            padding: "3px 8px",
                            borderRadius: 999,
                            background: "var(--accent-soft)",
                            color: "var(--accent)",
                            border: "1px solid rgba(79, 109, 255, 0.24)",
                          }}
                        >
                          Host
                        </span>
                      )}
                    </div>

                    {isHost && !p.isHost && (
                      <button
                        onClick={() => handleKick(p.id)}
                        aria-label={`Remove ${p.name}`}
                        style={{
                          flexShrink: 0,
                          border: "none",
                          background: "transparent",
                          color: "var(--text-tertiary)",
                          cursor: "pointer",
                          fontSize: 16,
                          lineHeight: 1,
                          padding: 4,
                          borderRadius: 999,
                          transition: "color 0.2s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = "var(--danger)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = "var(--text-tertiary)";
                        }}
                      >
                        ×
                      </button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {players.length === 0 && (
                <p
                  style={{
                    margin: 0,
                    padding: "20px 0",
                    textAlign: "center",
                    fontSize: 13,
                    color: "var(--text-tertiary)",
                  }}
                >
                  No players yet.
                </p>
              )}
            </div>
          </motion.div>

          {/* RIGHT: Host controls or waiting */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.5,
              delay: 0.14,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="glass p-6"
          >
            {isHost ? (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <h2
                      style={{
                        margin: 0,
                        fontSize: 14,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                      }}
                    >
                      Questions
                    </h2>
                    <p
                      style={{
                        margin: "4px 0 0",
                        fontSize: 12.5,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {questions.length === 0
                        ? "Add questions before starting."
                        : `${questions.length} question${
                            questions.length === 1 ? "" : "s"
                          } ready.`}
                    </p>
                  </div>

                  {!showForm && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setShowForm(true)}
                      className="btn-primary"
                      style={{ paddingLeft: 18, paddingRight: 18 }}
                    >
                      + Add question
                    </motion.button>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {showForm && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{
                        duration: 0.35,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{ overflow: "hidden" }}
                    >
                      <div
                        className="inner-surface-strong"
                        style={{
                          padding: 18,
                          borderRadius: 18,
                          marginBottom: 18,
                        }}
                      >
                        <QuestionForm
                          onSubmit={handleAddQuestion}
                          onCancel={() => setShowForm(false)}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    marginTop: showForm ? 0 : 4,
                  }}
                >
                  <AnimatePresence initial={false}>
                    {questions.map((q, i) => (
                      <motion.div
                        key={q.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{
                          duration: 0.3,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="inner-surface"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: "12px 14px",
                          borderRadius: 14,
                        }}
                      >
                        <span
                          style={{
                            flexShrink: 0,
                            width: 26,
                            height: 26,
                            borderRadius: 999,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                            fontWeight: 600,
                            background: "var(--control-bg-hover)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {i + 1}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 13.5,
                              fontWeight: 500,
                              color: "var(--text-primary)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {q.prompt}
                          </p>
                          <p
                            style={{
                              margin: "2px 0 0",
                              fontSize: 11.5,
                              color: "var(--text-tertiary)",
                            }}
                          >
                            {TYPE_LABELS[q.type]} · {q.timeLimit}s ·{" "}
                            {q.maxPoints} pts
                          </p>
                        </div>
                        <button
                          onClick={() => handleRemoveQuestion(q.id)}
                          aria-label="Remove question"
                          style={{
                            flexShrink: 0,
                            border: "none",
                            background: "transparent",
                            color: "var(--text-tertiary)",
                            cursor: "pointer",
                            fontSize: 16,
                            lineHeight: 1,
                            padding: 4,
                            borderRadius: 999,
                            transition: "color 0.2s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = "var(--danger)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color =
                              "var(--text-tertiary)";
                          }}
                        >
                          ×
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {startError && (
                  <div
                    style={{
                      marginTop: 16,
                      padding: "10px 14px",
                      borderRadius: 14,
                      fontSize: 13,
                      background: "var(--danger-soft)",
                      color: "var(--danger)",
                      border: "1px solid rgba(212, 58, 58, 0.22)",
                    }}
                  >
                    {startError}
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.985 }}
                  onClick={handleStart}
                  disabled={questions.length === 0 || starting}
                  className="btn-primary"
                  style={{ width: "100%", marginTop: 20 }}
                >
                  {starting
                    ? "Starting..."
                    : `Start quiz${
                        questions.length > 0 ? ` (${questions.length})` : ""
                      }`}
                </motion.button>
              </>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 260,
                  textAlign: "center",
                  padding: "20px 0",
                }}
              >
                <div
                  className="inner-surface"
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 999,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 16,
                  }}
                >
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 2.4,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      border: "2px solid var(--accent-soft)",
                      borderTopColor: "var(--accent)",
                    }}
                  />
                </div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 600,
                    color: "var(--text-primary)",
                  }}
                >
                  Waiting for host
                </h3>
                <p
                  style={{
                    margin: "6px 0 0",
                    fontSize: 13,
                    color: "var(--text-secondary)",
                    maxWidth: 260,
                  }}
                >
                  The quiz will start as soon as the host is ready.
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </section>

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
          Room {code}
        </p>
        <p
          className="hidden text-[11.5px] tracking-tight sm:block"
          style={{ color: "var(--text-tertiary)" }}
        >
          © 2026 QuizRush
        </p>
      </motion.footer>
    </main>
  );
}