import type {
  Player,
  Question,
  RoomState,
  AnswerPayload,
  RevealPayload,
  Scoreboard,
} from "./types";

// ============================================================
// Client -> Server
// ============================================================

export interface ClientToServerEvents {
  "create-room": (
    payload: { hostName: string },
    callback?: (res: { code: string }) => void
  ) => void;

  "join-room": (
    payload: { code: string; name: string },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;

  "leave-room": () => void;

  "request-state": (payload: { code: string }) => void;

  // ---- Host only ----
  "add-question": (
    payload: { code: string; question: Question },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;

  "remove-question": (payload: { code: string; questionId: string }) => void;

  "reorder-questions": (payload: { code: string; order: string[] }) => void;

  "start-quiz": (
    payload: { code: string },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;

  "next-question": (payload: { code: string }) => void;

  "skip-question": (payload: { code: string }) => void;

  "pause-question": (payload: { code: string; paused: boolean }) => void;

  "end-quiz": (payload: { code: string }) => void;

  "kick-player": (payload: { code: string; playerId: string }) => void;

  // ---- Player only ----
  "submit-answer": (
    payload: { code: string; answer: AnswerPayload },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
}

// ============================================================
// Server -> Client
// ============================================================

export interface ServerToClientEvents {
  "room-state": (state: RoomState) => void;
  "room-created": (payload: { code: string }) => void;
  "joined-room": (payload: { code: string }) => void;
  "error": (payload: { message: string }) => void;

  // ---- Game loop ----
  "quiz-started": (payload: { code: string; totalQuestions: number }) => void;

  "question-started": (payload: {
    code: string;
    index: number;
    total: number;
    question: Question;
    startedAt: number;
    endsAt: number;
  }) => void;

  "question-paused": (payload: { code: string; paused: boolean }) => void;

  "question-revealed": (payload: RevealPayload & { code: string }) => void;

  "scoreboard-update": (payload: Scoreboard) => void;

  "quiz-ended": (payload: { code: string; finalLeaderboard: Player[] }) => void;

  "player-kicked": (payload: { reason: string }) => void;
}

export interface InterServerEvents {}

export interface SocketData {
  player?: Player;
  roomCode?: string;
}

export type { Player, Question, RoomState };