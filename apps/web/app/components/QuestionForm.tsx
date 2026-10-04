"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { Question, QuestionType, Option } from "@quizrush/shared";

interface QuestionFormProps {
  onSubmit: (question: Question) => void;
  onCancel: () => void;
}

const TYPE_LABELS: Record<QuestionType, string> = {
  "multiple-choice": "Multiple choice",
  "true-false": "True / False",
  "multi-select": "Multi-select",
  "type-in": "Type-in",
  "image-based": "Image",
};

const TYPE_ORDER: QuestionType[] = [
  "multiple-choice",
  "true-false",
  "multi-select",
  "type-in",
  "image-based",
];

const TIME_OPTIONS = [5, 10, 15, 20, 30];
const POINT_OPTIONS = [500, 1000, 1500, 2000];

function makeId() {
  return "opt-" + Math.random().toString(36).slice(2, 9);
}

export function QuestionForm({ onSubmit, onCancel }: QuestionFormProps) {
  const [type, setType] = useState<QuestionType>("multiple-choice");
  const [prompt, setPrompt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [options, setOptions] = useState<Option[]>([
    { id: makeId(), text: "" },
    { id: makeId(), text: "" },
    { id: makeId(), text: "" },
    { id: makeId(), text: "" },
  ]);
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [correctText, setCorrectText] = useState("");
  const [timeLimit, setTimeLimit] = useState(20);
  const [maxPoints, setMaxPoints] = useState(1000);
  const [error, setError] = useState("");

  const isTrueFalse = type === "true-false";
  const isMultiSelect = type === "multi-select";
  const isTypeIn = type === "type-in";
  const isChoiceType =
    type === "multiple-choice" ||
    type === "true-false" ||
    type === "multi-select" ||
    type === "image-based";

  const handleTypeChange = (nextType: QuestionType) => {
    setType(nextType);
    setError("");
    setCorrectIds([]);
    setCorrectText("");

    if (nextType === "true-false") {
      setOptions([
        { id: "true", text: "True" },
        { id: "false", text: "False" },
      ]);
    } else if (
      nextType === "multiple-choice" ||
      nextType === "multi-select" ||
      nextType === "image-based"
    ) {
      setOptions([
        { id: makeId(), text: "" },
        { id: makeId(), text: "" },
        { id: makeId(), text: "" },
        { id: makeId(), text: "" },
      ]);
    }
  };

  const updateOptionText = (id: string, text: string) => {
    setOptions((prev) => prev.map((o) => (o.id === id ? { ...o, text } : o)));
  };

  const addOption = () => {
    if (options.length >= 6) return;
    setOptions((prev) => [...prev, { id: makeId(), text: "" }]);
  };

  const removeOption = (id: string) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((o) => o.id !== id));
    setCorrectIds((prev) => prev.filter((cid) => cid !== id));
  };

  const toggleCorrect = (id: string) => {
    if (isMultiSelect) {
      setCorrectIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    } else {
      setCorrectIds([id]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!prompt.trim()) {
      setError("Write the question prompt.");
      return;
    }

    if (isTypeIn) {
      if (!correctText.trim()) {
        setError("Provide at least one accepted answer.");
        return;
      }
    } else if (isChoiceType) {
      const filled = options.filter((o) => o.text.trim());
      if (filled.length < 2) {
        setError("Fill in at least two options.");
        return;
      }
      if (correctIds.length === 0) {
        setError("Mark the correct answer.");
        return;
      }
    }

    let correctAnswer: string | string[];
    if (isTypeIn) {
      correctAnswer = correctText.trim();
    } else if (isMultiSelect) {
      correctAnswer = correctIds;
    } else {
      correctAnswer = correctIds[0];
    }

    const question: Question = {
      id: "q-" + Math.random().toString(36).slice(2, 10),
      type,
      prompt: prompt.trim(),
      correctAnswer,
      timeLimit,
      maxPoints,
    };

    if (type === "image-based" && imageUrl.trim()) {
      question.imageUrl = imageUrl.trim();
    }

    if (isChoiceType) {
      question.options = options.filter((o) => o.text.trim());
    }

    onSubmit(question);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Type selector */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: 8,
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "var(--text-secondary)",
          }}
        >
          Question type
        </label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {TYPE_ORDER.map((t) => {
            const active = t === type;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                style={{
                  padding: "7px 12px",
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: "pointer",
                  border: active
                    ? "1px solid rgba(79, 109, 255, 0.4)"
                    : "1px solid var(--control-border)",
                  background: active
                    ? "var(--accent-soft)"
                    : "var(--control-bg)",
                  color: active ? "var(--accent)" : "var(--text-secondary)",
                  transition: "all 0.2s ease",
                }}
              >
                {TYPE_LABELS[t]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Prompt */}
      <div>
        <label
          style={{
            display: "block",
            marginBottom: 8,
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "var(--text-secondary)",
          }}
        >
          Question
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="What do you want to ask?"
          rows={2}
          className="input-glass"
          style={{ resize: "none", fontFamily: "inherit" }}
        />
      </div>

      {/* Image URL (only for image-based) */}
      {type === "image-based" && (
        <div>
          <label
            style={{
              display: "block",
              marginBottom: 8,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
            }}
          >
            Image URL
          </label>
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://..."
            className="input-glass"
          />
        </div>
      )}

      {/* Options (for choice types) */}
      {isChoiceType && (
        <div>
          <label
            style={{
              display: "block",
              marginBottom: 8,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
            }}
          >
            {isMultiSelect
              ? "Options (mark every correct one)"
              : "Options (mark the correct one)"}
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {options.map((opt) => {
              const isCorrect = correctIds.includes(opt.id);
              return (
                <div
                  key={opt.id}
                  style={{ display: "flex", alignItems: "center", gap: 8 }}
                >
                  <button
                    type="button"
                    onClick={() => toggleCorrect(opt.id)}
                    aria-label="Mark correct"
                    style={{
                      flexShrink: 0,
                      width: 28,
                      height: 28,
                      borderRadius: isMultiSelect ? 8 : 999,
                      border: isCorrect
                        ? "1px solid var(--accent)"
                        : "1px solid var(--control-border)",
                      background: isCorrect
                        ? "var(--accent)"
                        : "var(--control-bg)",
                      boxShadow: isCorrect
                        ? "0 0 0 3px var(--accent-soft)"
                        : "none",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "all 0.2s ease",
                    }}
                  >
                    {isCorrect && (
                      <svg
                        width="14"
                        height="14"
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
                  </button>
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => updateOptionText(opt.id, e.target.value)}
                    disabled={isTrueFalse}
                    placeholder={`Option ${options.indexOf(opt) + 1}`}
                    className="input-glass"
                    style={{ flex: 1 }}
                  />
                  {!isTrueFalse && options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(opt.id)}
                      aria-label="Remove option"
                      style={{
                        flexShrink: 0,
                        width: 28,
                        height: 28,
                        borderRadius: 999,
                        border: "1px solid var(--control-border)",
                        background: "var(--control-bg)",
                        cursor: "pointer",
                        color: "var(--text-tertiary)",
                        fontSize: 16,
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
            {!isTrueFalse && options.length < 6 && (
              <button
                type="button"
                onClick={addOption}
                style={{
                  alignSelf: "flex-start",
                  padding: "7px 12px",
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 500,
                  cursor: "pointer",
                  border: "1px dashed var(--control-border)",
                  background: "transparent",
                  color: "var(--text-secondary)",
                  marginTop: 2,
                }}
              >
                + Add option
              </button>
            )}
          </div>
        </div>
      )}

      {/* Type-in accepted answer */}
      {isTypeIn && (
        <div>
          <label
            style={{
              display: "block",
              marginBottom: 8,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
            }}
          >
            Accepted answer
          </label>
          <input
            type="text"
            value={correctText}
            onChange={(e) => setCorrectText(e.target.value)}
            placeholder="The answer players must type"
            className="input-glass"
          />
          <p
            style={{
              margin: "8px 4px 0",
              fontSize: 11.5,
              lineHeight: 1.5,
              color: "var(--text-tertiary)",
            }}
          >
            Matching ignores capital letters and extra spaces.
          </p>
        </div>
      )}

      {/* Time and points */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div>
          <label
            style={{
              display: "block",
              marginBottom: 8,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
            }}
          >
            Time limit
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {TIME_OPTIONS.map((t) => {
              const active = t === timeLimit;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTimeLimit(t)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: "pointer",
                    border: active
                      ? "1px solid rgba(79, 109, 255, 0.4)"
                      : "1px solid var(--control-border)",
                    background: active
                      ? "var(--accent-soft)"
                      : "var(--control-bg)",
                    color: active ? "var(--accent)" : "var(--text-secondary)",
                    transition: "all 0.2s ease",
                  }}
                >
                  {t}s
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label
            style={{
              display: "block",
              marginBottom: 8,
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-secondary)",
            }}
          >
            Max points
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {POINT_OPTIONS.map((p) => {
              const active = p === maxPoints;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setMaxPoints(p)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: "pointer",
                    border: active
                      ? "1px solid rgba(79, 109, 255, 0.4)"
                      : "1px solid var(--control-border)",
                    background: active
                      ? "var(--accent-soft)"
                      : "var(--control-bg)",
                    color: active ? "var(--accent)" : "var(--text-secondary)",
                    transition: "all 0.2s ease",
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 14,
            fontSize: 13,
            background: "var(--danger-soft)",
            color: "var(--danger)",
            border: "1px solid rgba(212, 58, 58, 0.22)",
          }}
        >
          {error}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: "flex", gap: 10, paddingTop: 4 }}>
        <button
          type="button"
          onClick={onCancel}
          className="btn-glass"
          style={{ paddingLeft: 22, paddingRight: 22 }}
        >
          Cancel
        </button>
        <motion.button
          type="submit"
          whileTap={{ scale: 0.985 }}
          className="btn-primary"
          style={{ flex: 1 }}
        >
          Add question
        </motion.button>
      </div>
    </form>
  );
}