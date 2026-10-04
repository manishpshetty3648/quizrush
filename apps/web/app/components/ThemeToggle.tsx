"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    setIsDark(stored === "dark");
    setMounted(true);
  }, []);

  const setTheme = (dark: boolean) => {
    if (dark === isDark) return;

    // Enable smooth cross-fade
    document.documentElement.classList.add("theme-transitioning");

    setIsDark(dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
    document.documentElement.classList.toggle("dark", dark);

    // Remove the transition class after the animation finishes
    window.setTimeout(() => {
      document.documentElement.classList.remove("theme-transitioning");
    }, 600);
  };

  if (!mounted) {
    return <div style={{ width: 84, height: 36 }} />;
  }

  return (
    <motion.div
      role="group"
      aria-label="Theme"
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        width: 84,
        height: 36,
        padding: 3,
        borderRadius: 999,
        background: isDark
          ? "rgba(20, 24, 30, 0.55)"
          : "rgba(255, 255, 255, 0.55)",
        border: isDark
          ? "1px solid rgba(255, 255, 255, 0.08)"
          : "1px solid rgba(255, 255, 255, 0.85)",
        backdropFilter: "blur(20px) saturate(180%)",
        WebkitBackdropFilter: "blur(20px) saturate(180%)",
        boxShadow: isDark
          ? "inset 0 1px 2px rgba(0,0,0,0.4), inset 0 -1px 0 rgba(255,255,255,0.04), 0 2px 8px rgba(0,0,0,0.3)"
          : "inset 0 1px 2px rgba(20,24,30,0.06), inset 0 -1px 0 rgba(255,255,255,0.6), 0 2px 8px rgba(20,24,30,0.08)",
        transition:
          "background 0.4s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.4s ease, box-shadow 0.4s ease",
      }}
    >
      <motion.div
        aria-hidden
        initial={false}
        animate={{ x: isDark ? 42 : 0 }}
        transition={{ type: "spring", stiffness: 600, damping: 34, mass: 0.6 }}
        style={{
          position: "absolute",
          top: 3,
          left: 3,
          width: 36,
          height: 28,
          borderRadius: 999,
          background: isDark
            ? "linear-gradient(180deg, rgba(72,82,98,0.9) 0%, rgba(44,52,64,0.9) 100%)"
            : "linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(244,246,249,0.95) 100%)",
          boxShadow: isDark
            ? "0 2px 6px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.3)"
            : "0 2px 6px rgba(20,24,30,0.14), inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(0,0,0,0.02)",
          transition:
            "background 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease",
        }}
      />

      <button
        onClick={() => setTheme(false)}
        aria-label="Light mode"
        aria-pressed={!isDark}
        style={{
          position: "relative",
          zIndex: 1,
          width: 36,
          height: 28,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "none",
          background: "transparent",
          cursor: "pointer",
          borderRadius: 999,
          color: isDark ? "var(--text-tertiary)" : "var(--accent-amber)",
          transition: "color 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
          outline: "none",
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v1.5M12 19.5V21M4.22 4.22l1.06 1.06M18.72 18.72l1.06 1.06M3 12h1.5M19.5 12H21M5.28 18.72l-1.06 1.06M18.72 5.28l1.06-1.06" />
        </svg>
      </button>

      <button
        onClick={() => setTheme(true)}
        aria-label="Dark mode"
        aria-pressed={isDark}
        style={{
          position: "relative",
          zIndex: 1,
          width: 36,
          height: 28,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "none",
          background: "transparent",
          cursor: "pointer",
          borderRadius: 999,
          color: isDark ? "var(--accent)" : "var(--text-tertiary)",
          transition: "color 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
          outline: "none",
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      </button>
    </motion.div>
  );
}