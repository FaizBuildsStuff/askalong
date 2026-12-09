"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { joinsLetters } from "@/lib/joined-script";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Progressively reveals text with a smooth Kobra-style blur-and-lift stream.
 */
export function StreamingText({
  text,
  active = true,
  speedMs = 24,
  onComplete,
  className,
}: {
  text: string;
  active?: boolean;
  speedMs?: number;
  onComplete?: () => void;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();

  const tokens = useMemo(() => {
    if (joinsLetters(text)) {
      return text.split(/(\s+)/).filter(Boolean);
    }
    return text.split(/(\s+)/).filter(Boolean);
  }, [text]);

  const [visibleCount, setVisibleCount] = useState(
    !active || reduceMotion ? tokens.length : 0
  );

  useEffect(() => {
    if (!active || reduceMotion) {
      setVisibleCount(tokens.length);
      onComplete?.();
      return;
    }

    setVisibleCount(0);
    // Adaptive batch size so long responses stream smoothly in ~1.6s–2.6s.
    const batchSize = Math.max(1, Math.ceil(tokens.length / 85));
    const interval = window.setInterval(() => {
      setVisibleCount((prev) => {
        const next = Math.min(tokens.length, prev + batchSize);
        if (next >= tokens.length) {
          window.clearInterval(interval);
          onComplete?.();
        }
        return next;
      });
    }, speedMs);

    return () => window.clearInterval(interval);
  }, [text, active, reduceMotion, speedMs, tokens.length, onComplete]);

  if (!active || reduceMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={cn("inline", className)}>
      {tokens.slice(0, visibleCount).map((token, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 0, filter: "blur(4px)" }}
          animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.22, ease: EASE }}
          className="inline"
        >
          {token}
        </motion.span>
      ))}
    </span>
  );
}

/**
 * Hook that progressively slices markdown/text for smooth streaming into ChatMarkdown.
 */
export function useStreamingSlice(
  fullText: string,
  enabled: boolean,
  onDone?: () => void
): { text: string; isStreaming: boolean } {
  const reduceMotion = useReducedMotion();
  const words = useMemo(() => fullText.split(/(\s+)/), [fullText]);
  const [count, setCount] = useState(
    !enabled || reduceMotion ? words.length : 0
  );

  useEffect(() => {
    if (!enabled || reduceMotion) {
      setCount(words.length);
      return;
    }

    setCount(0);
    const step = Math.max(1, Math.ceil(words.length / 75));
    const timer = window.setInterval(() => {
      setCount((prev) => {
        const next = Math.min(words.length, prev + step);
        if (next >= words.length) {
          window.clearInterval(timer);
          onDone?.();
        }
        return next;
      });
    }, 24);

    return () => window.clearInterval(timer);
  }, [fullText, enabled, reduceMotion, words.length, onDone]);

  if (!enabled || reduceMotion || count >= words.length) {
    return { text: fullText, isStreaming: false };
  }

  return {
    text: words.slice(0, count).join(""),
    isStreaming: true,
  };
}
