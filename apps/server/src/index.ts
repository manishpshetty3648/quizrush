import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import cors from "cors";
import type {
  Player,
  Question,
  RoomState,
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
  RevealEntry,
} from "@quizrush/shared";

const app = express();
app.use(cors());

const server = createServer(app);
const io = new Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

interface AnswerRecord {
  answer: string | string[];
  timestamp: number;
}

interface Room {
  code: string;
  status: "lobby" | "question" | "reveal" | "ended";
  currentQuestionIndex: number;
  players: Map<string, Player>;
  questions: Question[];
  hostSocketId?: string;
  questionStartedAt?: number;
  questionEndsAt?: number;
  paused: boolean;
  pausedAt?: number;
  remainingMsOnPause?: number;
  timer?: ReturnType<typeof setTimeout>;
  answers: Map<string, AnswerRecord>;
  title: string;
}

const rooms = new Map<string, Room>();

/* ------------------------------------------------------------------
   Helpers
------------------------------------------------------------------ */

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function buildRoomState(room: Room): RoomState {
  // Strip correct answers before broadcasting to clients
  const sanitizedQuestions = room.questions.map((q) => {
    const { correctAnswer: _ca, ...rest } = q;
    return { ...rest, correctAnswer: "" };
  });

  const state: RoomState = {
    code: room.code,
    status: room.status,
    currentQuestionIndex: room.currentQuestionIndex,
    players: Array.from(room.players.values()),
    questions: sanitizedQuestions,
    answeredCount: room.answers.size,
  };

  if (room.questionStartedAt !== undefined) {
    state.questionStartedAt = room.questionStartedAt;
  }
  return state;
}

function broadcastRoomState(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;
  io.to(roomCode).emit("room-state", buildRoomState(room));
}

function stripAnswer(question: Question) {
  const { correctAnswer: _ca, ...rest } = question;
  return rest;
}

function computeScore(
  timeTakenMs: number,
  timeLimitSec: number,
  maxPoints: number
): number {
  const ratio = Math.min(timeTakenMs / (timeLimitSec * 1000), 1);
  const raw = maxPoints * (1 - ratio);
  return Math.max(0, Math.round(raw));
}

function answersMatch(
  submitted: string | string[],
  correct: string | string[]
): boolean {
  if (Array.isArray(correct)) {
    if (!Array.isArray(submitted)) return false;
    if (submitted.length !== correct.length) return false;
    const a = [...submitted].sort();
    const b = [...correct].sort();
    return a.every((v, i) => v === b[i]);
  }
  if (Array.isArray(submitted)) return false;
  return submitted.trim().toLowerCase() === correct.trim().toLowerCase();
}

function clearRoomTimer(room: Room) {
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = undefined;
  }
}

/* ------------------------------------------------------------------
   Game loop helpers
------------------------------------------------------------------ */

function startQuestion(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  const question = room.questions[room.currentQuestionIndex];
  if (!question) {
    endQuiz(roomCode);
    return;
  }

  room.status = "question";
  room.answers.clear();
  room.paused = false;
  room.pausedAt = undefined;
  room.remainingMsOnPause = undefined;
  room.questionStartedAt = Date.now();
  room.questionEndsAt = room.questionStartedAt + question.timeLimit * 1000;

  // Broadcast to everyone in the room without the correct answer
  io.to(roomCode).emit("question-started", {
    code: roomCode,
    index: room.currentQuestionIndex,
    total: room.questions.length,
    question: stripAnswer(question) as unknown as Question,
    startedAt: room.questionStartedAt,
    endsAt: room.questionEndsAt,
  });

  // Also refresh room state so the host's spectating count resets
  broadcastRoomState(roomCode);

  clearRoomTimer(room);
  room.timer = setTimeout(
    () => revealQuestion(roomCode),
    question.timeLimit * 1000
  );
}

function revealQuestion(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;
  if (room.status !== "question") return;

  clearRoomTimer(room);
  room.status = "reveal";

  const question = room.questions[room.currentQuestionIndex];
  if (!question) return;

  const startedAt = room.questionStartedAt ?? Date.now();
  const entries: RevealEntry[] = [];

  // Build a reveal entry for every non-host player
  room.players.forEach((player, socketId) => {
    // Host spectates only, no scoring
    if (player.isHost) return;

    const record = room.answers.get(socketId);
    if (!record) {
      entries.push({
        playerId: socketId,
        name: player.name,
        submitted: null,
        correct: false,
        pointsAwarded: 0,
      });
      return;
    }

    const isCorrect = answersMatch(record.answer, question.correctAnswer);
    let points = 0;

    if (isCorrect) {
      const timeTaken = record.timestamp - startedAt;
      points = computeScore(timeTaken, question.timeLimit, question.maxPoints);
      player.score += points;
    }

    entries.push({
      playerId: socketId,
      name: player.name,
      submitted: record.answer,
      correct: isCorrect,
      pointsAwarded: points,
    });
  });

  // Sort entries by points desc, then by time submitted asc
  entries.sort((a, b) => {
    if (b.pointsAwarded !== a.pointsAwarded) {
      return b.pointsAwarded - a.pointsAwarded;
    }
    const aTime = room.answers.get(a.playerId)?.timestamp ?? Infinity;
    const bTime = room.answers.get(b.playerId)?.timestamp ?? Infinity;
    return aTime - bTime;
  });

  // Leaderboard excludes the host
  const leaderboard = Array.from(room.players.values())
    .filter((p) => !p.isHost)
    .sort((a, b) => b.score - a.score);

  io.to(roomCode).emit("question-revealed", {
    code: roomCode,
    questionId: question.id,
    correctAnswer: question.correctAnswer,
    entries,
    leaderboard,
  });

  io.to(roomCode).emit("scoreboard-update", {
    players: leaderboard,
    updatedAt: Date.now(),
  });

  broadcastRoomState(roomCode);
}

function endQuiz(roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;

  clearRoomTimer(room);
  room.status = "ended";

  const finalLeaderboard = Array.from(room.players.values())
    .filter((p) => !p.isHost)
    .sort((a, b) => b.score - a.score);

  io.to(roomCode).emit("quiz-ended", {
    code: roomCode,
    finalLeaderboard,
  });

  broadcastRoomState(roomCode);
}

/* ------------------------------------------------------------------
   Socket handlers
------------------------------------------------------------------ */

io.on("connection", (socket) => {
  console.log("[connect]", socket.id);

  /* ---------- Room management ---------- */

  socket.on("create-room", ({ hostName }, callback) => {
    const code = generateRoomCode();
    const host: Player = {
      id: socket.id,
      name: hostName,
      score: 0,
      isHost: true,
    };

    const room: Room = {
      code,
      status: "lobby",
      currentQuestionIndex: -1,
      players: new Map([[socket.id, host]]),
      questions: [],
      answers: new Map(),
      hostSocketId: socket.id,
      paused: false,
      title: "Untitled quiz",
    };

    rooms.set(code, room);
    socket.join(code);
    socket.data.player = host;
    socket.data.roomCode = code;

    console.log("[create-room]", code, "by", hostName);
    socket.emit("room-created", { code });
    if (callback) callback({ code });
    socket.emit("room-state", buildRoomState(room));
    broadcastRoomState(code);
  });

  socket.on("join-room", ({ code, name }, callback) => {
    const normalized = code.toUpperCase().trim();
    const room = rooms.get(normalized);

    if (!room) {
      socket.emit("error", { message: "Room not found" });
      if (callback) callback({ ok: false, error: "Room not found" });
      return;
    }

    const player: Player = {
      id: socket.id,
      name,
      score: 0,
      isHost: false,
    };

    room.players.set(socket.id, player);
    socket.join(room.code);
    socket.data.player = player;
    socket.data.roomCode = room.code;

    console.log("[join-room]", room.code, "by", name);
    socket.emit("joined-room", { code: room.code });
    if (callback) callback({ ok: true });

    socket.emit("room-state", buildRoomState(room));
    broadcastRoomState(room.code);

    // If a question is live, catch the late joiner up
    if (room.status === "question") {
      const question = room.questions[room.currentQuestionIndex];
      if (question && room.questionStartedAt && room.questionEndsAt) {
        socket.emit("question-started", {
          code: room.code,
          index: room.currentQuestionIndex,
          total: room.questions.length,
          question: stripAnswer(question) as unknown as Question,
          startedAt: room.questionStartedAt,
          endsAt: room.questionEndsAt,
        });
      }
    }
  });

  socket.on("request-state", ({ code }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room) return;
    socket.emit("room-state", buildRoomState(room));

    if (room.status === "question") {
      const question = room.questions[room.currentQuestionIndex];
      if (question && room.questionStartedAt && room.questionEndsAt) {
        socket.emit("question-started", {
          code: room.code,
          index: room.currentQuestionIndex,
          total: room.questions.length,
          question: stripAnswer(question) as unknown as Question,
          startedAt: room.questionStartedAt,
          endsAt: room.questionEndsAt,
        });
      }
    }
  });

  /* ---------- Host: quiz building ---------- */

  socket.on("add-question", ({ code, question }, callback) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room) {
      if (callback) callback({ ok: false, error: "Room not found" });
      return;
    }
    if (socket.id !== room.hostSocketId) {
      if (callback)
        callback({ ok: false, error: "Only the host can add questions" });
      return;
    }
    if (room.status !== "lobby") {
      if (callback) callback({ ok: false, error: "Quiz already started" });
      return;
    }

    room.questions.push(question);
    if (callback) callback({ ok: true });
    broadcastRoomState(room.code);
  });

  socket.on("remove-question", ({ code, questionId }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    if (room.status !== "lobby") return;
    room.questions = room.questions.filter((q) => q.id !== questionId);
    broadcastRoomState(room.code);
  });

  socket.on("reorder-questions", ({ code, order }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    if (room.status !== "lobby") return;

    const map = new Map(room.questions.map((q) => [q.id, q]));
    const reordered = order
      .map((id) => map.get(id))
      .filter(Boolean) as Question[];
    if (reordered.length === room.questions.length) {
      room.questions = reordered;
      broadcastRoomState(room.code);
    }
  });

  /* ---------- Host: game control ---------- */

  socket.on("start-quiz", ({ code }, callback) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room) {
      if (callback) callback({ ok: false, error: "Room not found" });
      return;
    }
    if (socket.id !== room.hostSocketId) {
      if (callback) callback({ ok: false, error: "Only the host can start" });
      return;
    }
    if (room.questions.length === 0) {
      if (callback) callback({ ok: false, error: "Add at least one question" });
      return;
    }

    const nonHostPlayers = Array.from(room.players.values()).filter(
      (p) => !p.isHost
    );
    if (nonHostPlayers.length < 1) {
      if (callback)
        callback({ ok: false, error: "Need at least one player to start" });
      return;
    }

    // Reset all scores. The host does not compete.
    room.players.forEach((p) => (p.score = 0));
    room.currentQuestionIndex = -1;
    room.answers.clear();

    io.to(room.code).emit("quiz-started", {
      code: room.code,
      totalQuestions: room.questions.length,
    });

    if (callback) callback({ ok: true });

    // Move to first question
    room.currentQuestionIndex = 0;
    startQuestion(room.code);
  });

  socket.on("next-question", ({ code }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    if (room.status !== "reveal") return;

    room.currentQuestionIndex += 1;

    if (room.currentQuestionIndex >= room.questions.length) {
      endQuiz(room.code);
    } else {
      startQuestion(room.code);
    }
  });

  socket.on("skip-question", ({ code }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    if (room.status !== "question") return;
    revealQuestion(room.code);
  });

  socket.on("pause-question", ({ code, paused }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    if (room.status !== "question") return;

    if (paused && !room.paused) {
      room.paused = true;
      room.pausedAt = Date.now();
      const remaining = Math.max(
        0,
        (room.questionEndsAt ?? Date.now()) - room.pausedAt
      );
      room.remainingMsOnPause = remaining;
      clearRoomTimer(room);
      io.to(room.code).emit("question-paused", {
        code: room.code,
        paused: true,
      });
    } else if (!paused && room.paused) {
      room.paused = false;
      const remaining = room.remainingMsOnPause ?? 5000;
      const now = Date.now();
      if (room.questionEndsAt) {
        room.questionEndsAt = now + remaining;
      }
      room.questionStartedAt = now;
      clearRoomTimer(room);
      room.timer = setTimeout(() => revealQuestion(room.code), remaining);
      io.to(room.code).emit("question-paused", {
        code: room.code,
        paused: false,
      });
    }
  });

  socket.on("end-quiz", ({ code }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    endQuiz(room.code);
  });

  socket.on("kick-player", ({ code, playerId }) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room || socket.id !== room.hostSocketId) return;
    if (playerId === room.hostSocketId) return;

    const target = io.sockets.sockets.get(playerId);
    if (target) {
      target.emit("player-kicked", { reason: "Removed by host" });
      target.leave(room.code);
    }
    room.players.delete(playerId);
    broadcastRoomState(room.code);
  });

  /* ---------- Player: answer submission ---------- */

  socket.on("submit-answer", ({ code, answer }, callback) => {
    const room = rooms.get(code.toUpperCase().trim());
    if (!room) {
      if (callback) callback({ ok: false, error: "Room not found" });
      return;
    }
    if (room.status !== "question") {
      if (callback) callback({ ok: false, error: "No question is live" });
      return;
    }
    if (!room.players.has(socket.id)) {
      if (callback) callback({ ok: false, error: "You are not in this room" });
      return;
    }
    if (room.players.get(socket.id)?.isHost) {
      if (callback)
        callback({ ok: false, error: "Host does not answer questions" });
      return;
    }
    if (room.answers.has(socket.id)) {
      if (callback) callback({ ok: false, error: "Already answered" });
      return;
    }

    const question = room.questions[room.currentQuestionIndex];
    if (!question || question.id !== answer.questionId) {
      if (callback) callback({ ok: false, error: "Question mismatch" });
      return;
    }

    room.answers.set(socket.id, {
      answer: answer.answer,
      timestamp: Date.now(),
    });

    if (callback) callback({ ok: true });

    // Broadcast the updated room state so the host sees the live count
    broadcastRoomState(room.code);

    // Count non-host players
    const activePlayers = Array.from(room.players.values()).filter(
      (p) => !p.isHost
    ).length;

    // If every competing player has answered, reveal immediately
    if (activePlayers > 0 && room.answers.size >= activePlayers) {
      revealQuestion(room.code);
    }
  });

  /* ---------- Disconnect ---------- */

  socket.on("disconnect", () => {
    console.log("[disconnect]", socket.id);
    rooms.forEach((room, code) => {
      if (room.players.has(socket.id)) {
        room.players.delete(socket.id);

        if (room.players.size === 0) {
          clearRoomTimer(room);
          rooms.delete(code);
          console.log("[room-deleted]", code);
          return;
        }

        // If the host left, end the quiz
        if (room.hostSocketId === socket.id) {
          clearRoomTimer(room);
          io.to(code).emit("quiz-ended", {
            code,
            finalLeaderboard: Array.from(room.players.values())
              .filter((p) => !p.isHost)
              .sort((a, b) => b.score - a.score),
          });
          rooms.delete(code);
          return;
        }

        broadcastRoomState(code);
      }
    });
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`QuizRush server running on port ${PORT}`);
});