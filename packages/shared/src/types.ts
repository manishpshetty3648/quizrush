import { z } from "zod";

export const QuestionTypeSchema = z.enum([
  "multiple-choice",
  "true-false",
  "multi-select",
  "type-in",
  "image-based",
]);

export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const OptionSchema = z.object({
  id: z.string(),
  text: z.string(),
  imageUrl: z.string().optional(),
});

export type Option = z.infer<typeof OptionSchema>;

export const QuestionSchema = z.object({
  id: z.string(),
  type: QuestionTypeSchema,
  prompt: z.string(),
  imageUrl: z.string().optional(),
  options: z.array(OptionSchema).optional(),
  correctAnswer: z.union([z.string(), z.array(z.string())]),
  timeLimit: z.number().default(20),
  maxPoints: z.number().default(1000),
});

export type Question = z.infer<typeof QuestionSchema>;

export const PlayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  score: z.number().default(0),
  isHost: z.boolean().default(false),
});

export type Player = z.infer<typeof PlayerSchema>;

export const RoomStateSchema = z.object({
  code: z.string(),
  status: z.enum(["lobby", "question", "reveal", "ended"]),
  currentQuestionIndex: z.number(),
  players: z.array(PlayerSchema),
  questions: z.array(QuestionSchema),
  questionStartedAt: z.number().optional(),
  answeredCount: z.number().default(0),
});

export type RoomState = z.infer<typeof RoomStateSchema>;

// ---- Game loop types ----

// What a client sends when submitting an answer
export interface AnswerPayload {
  questionId: string;
  answer: string | string[];
  timestamp: number;
}

// Per-player score on the reveal
export interface RevealEntry {
  playerId: string;
  name: string;
  submitted: string | string[] | null;
  correct: boolean;
  pointsAwarded: number;
}

// The full reveal payload after a question
export interface RevealPayload {
  questionId: string;
  correctAnswer: string | string[];
  entries: RevealEntry[];
  leaderboard: Player[];
}

// A live scoreboard entry (used during the game)
export interface Scoreboard {
  players: Player[];
  updatedAt: number;
}