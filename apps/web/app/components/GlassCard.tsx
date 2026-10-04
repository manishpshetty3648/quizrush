"use client";

import { motion, HTMLMotionProps } from "framer-motion";

type Intensity = "subtle" | "default" | "strong";

interface GlassCardProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  intensity?: Intensity;
  /** Adds a soft lift + shadow bloom on hover */
  interactive?: boolean;
}

const intensityMap: Record<Intensity, string> = {
  subtle: "glass-subtle",
  default: "glass",
  strong: "glass-strong",
};

export function GlassCard({
  children,
  intensity = "default",
  interactive = false,
  className = "",
  ...props
}: GlassCardProps) {
  return (
    <motion.div
      className={[
        "relative rounded-3xl",
        intensityMap[intensity],
        interactive
          ? "transition-transform duration-300 ease-out will-change-transform hover:-translate-y-0.5"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {/* Top-edge "glass lip" — a thin refraction highlight */}
      <span
        aria-hidden
        className="
          pointer-events-none absolute inset-x-3 top-0 h-px rounded-full
          bg-gradient-to-r from-transparent via-white/80 to-transparent
          dark:via-white/25
        "
      />

      {/* Bottom inner shadow — sits the surface into the page */}
      <span
        aria-hidden
        className="
          pointer-events-none absolute inset-x-6 -bottom-px h-px rounded-full
          bg-gradient-to-r from-transparent via-black/[0.06] to-transparent
          dark:via-white/[0.04]
        "
      />

      {children}
    </motion.div>
  );
}