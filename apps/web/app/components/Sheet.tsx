"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function Sheet({ open, onClose, title, subtitle, children }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Scrim */}
          <motion.div
            key="scrim"
            className="sheet-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
          />

          {/* Centering wrapper */}
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 101,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              pointerEvents: "none",
            }}
          >
            <motion.div
              key="panel"
              className="sheet-panel no-scrollbar"
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{
                type: "spring",
                stiffness: 380,
                damping: 32,
                mass: 0.9,
              }}
              style={{
                width: "100%",
                maxWidth: 480,
                maxHeight: "min(720px, calc(100vh - 32px))",
                overflowY: "auto",
                scrollbarWidth: "none",
                msOverflowStyle: "none",
                pointerEvents: "auto",
                paddingBottom: 22,
              }}
            >
              {/* Grab handle */}
              <div className="sheet-handle" />

              {/* Header */}
              <div style={{ padding: "18px 24px 12px" }}>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 22,
                    fontWeight: 600,
                    letterSpacing: "-0.02em",
                    color: "var(--text-primary)",
                  }}
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    style={{
                      margin: "6px 0 0",
                      fontSize: 13.5,
                      lineHeight: 1.5,
                      color: "var(--text-secondary)",
                    }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>

              {/* Content */}
              <div style={{ padding: "4px 20px 8px" }}>{children}</div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}