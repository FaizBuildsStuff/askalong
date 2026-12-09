"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, MessageSquareText } from "lucide-react";

import { cn } from "@/lib/utils";

export interface QuestionItem {
  label: string;
  description?: string;
  options: string[];
}

const EASE = [0.22, 1, 0.36, 1] as const;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function CircularProgress({
  progress,
}: {
  progress: number;
}) {
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = circumference * (1 - clamped);

  return (
    <svg
      viewBox="0 0 22 22"
      className="size-5 shrink-0 -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx="11"
        cy="11"
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        className="text-border"
      />
      {clamped > 0 && (
        <motion.circle
          cx="11"
          cy="11"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.3, ease: EASE }}
          className="text-foreground"
        />
      )}
    </svg>
  );
}

export function QuestionCard({
  title = "Questions",
  questions,
  onSubmit,
  className,
}: {
  title?: string;
  questions: QuestionItem[];
  onSubmit: (formattedAnswer: string) => void;
  className?: string;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [customMode, setCustomMode] = useState<Record<string, boolean>>({});
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const customInputRef = useRef<HTMLInputElement>(null);

  if (questions.length === 0) return null;

  const current = questions[Math.min(stepIndex, questions.length - 1)];
  const currentAnswer = answers[current.label] ?? "";
  const isCustomActive = Boolean(customMode[current.label]);
  const currentCustomText = customInputs[current.label] ?? "";
  const isLast = stepIndex === questions.length - 1;
  const answeredCount = Object.keys(answers).length;
  const progress = questions.length > 0 ? answeredCount / questions.length : 0;

  function selectOption(option: string) {
    if (submitted) return;
    setCustomMode((prev) => ({ ...prev, [current.label]: false }));
    setAnswers((prev) => ({ ...prev, [current.label]: option }));
  }

  function activateCustom() {
    if (submitted) return;
    setCustomMode((prev) => ({ ...prev, [current.label]: true }));
    if (currentCustomText.trim()) {
      setAnswers((prev) => ({
        ...prev,
        [current.label]: currentCustomText.trim(),
      }));
    } else {
      setAnswers((prev) => {
        const next = { ...prev };
        delete next[current.label];
        return next;
      });
    }
    requestAnimationFrame(() => customInputRef.current?.focus());
  }

  function handleCustomChange(value: string) {
    setCustomInputs((prev) => ({ ...prev, [current.label]: value }));
    setAnswers((prev) => {
      const next = { ...prev };
      if (value.trim()) {
        next[current.label] = value.trim();
      } else {
        delete next[current.label];
      }
      return next;
    });
  }

  function handleNextOrContinue() {
    if (submitted) return;
    if (!isLast) {
      setStepIndex((i) => Math.min(questions.length - 1, i + 1));
      return;
    }

    const entries = Object.entries(answers);
    if (entries.length === 0) return;

    setSubmitted(true);
    const summary = entries.map(([k, v]) => `${k} ${v}`).join(" | ");
    onSubmit(`Here are my answers — ${summary}`);
  }

  function handleSkip() {
    if (submitted) return;
    if (!isLast) {
      setStepIndex((i) => Math.min(questions.length - 1, i + 1));
      return;
    }
    const entries = Object.entries(answers);
    setSubmitted(true);
    if (entries.length > 0) {
      const summary = entries.map(([k, v]) => `${k} ${v}`).join(" | ");
      onSubmit(`Here are my answers — ${summary}`);
    } else {
      onSubmit("Skip the questions and generate the full result based on best practices.");
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (submitted) return;
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        if ((!isLast && currentAnswer) || (isLast && answeredCount > 0)) {
          event.preventDefault();
          handleNextOrContinue();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const nextLetter = LETTERS[current.options.length] ?? "E";

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/80 bg-card/80 p-5 shadow-sm backdrop-blur-sm",
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-lg border border-blue-500/20 bg-blue-500/12 text-blue-400">
            <MessageSquareText className="size-3.5" />
          </span>
          <span className="text-[14px] font-semibold tracking-tight text-foreground">
            {title}
          </span>
        </div>

        <CircularProgress progress={progress} />
      </div>

      {/* Question Body */}
      <div className="mt-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.label}
            initial={{ opacity: 0, x: 8, filter: "blur(3px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: -8, filter: "blur(3px)" }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <h4 className="text-[15px] font-semibold leading-snug text-foreground">
              {current.label}
            </h4>

            {current.description && (
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                {current.description}
              </p>
            )}

            <div className="mt-4 space-y-1.5">
              {current.options.map((option, idx) => {
                const letter = LETTERS[idx] ?? String(idx + 1);
                const selected = !isCustomActive && currentAnswer === option;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={submitted}
                    aria-pressed={selected}
                    onClick={() => selectOption(option)}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13.5px] transition-colors",
                      selected
                        ? "bg-muted/70 text-foreground"
                        : "text-foreground/90 hover:bg-muted/40"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium transition-colors",
                        selected
                          ? "border-foreground bg-foreground text-background"
                          : "border-border/80 bg-muted/40 text-muted-foreground group-hover:border-muted-foreground/60 group-hover:text-foreground"
                      )}
                    >
                      {letter}
                    </span>
                    <span className="leading-snug">{option}</span>
                  </button>
                );
              })}

              {/* Custom "Something else..." row */}
              <div
                onClick={() => {
                  if (!isCustomActive) activateCustom();
                }}
                className={cn(
                  "flex w-full cursor-text items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13.5px] transition-colors",
                  isCustomActive
                    ? "bg-muted/70 text-foreground"
                    : "text-muted-foreground hover:bg-muted/40"
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium transition-colors",
                    isCustomActive && currentCustomText.trim()
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/80 bg-muted/40 text-muted-foreground"
                  )}
                >
                  {nextLetter}
                </span>

                {isCustomActive ? (
                  <input
                    ref={customInputRef}
                    type="text"
                    disabled={submitted}
                    value={currentCustomText}
                    onChange={(e) => handleCustomChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && currentAnswer) {
                        e.preventDefault();
                        handleNextOrContinue();
                      }
                    }}
                    placeholder="Something else..."
                    className="w-full bg-transparent text-[13.5px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
                  />
                ) : (
                  <span className="text-muted-foreground/80">
                    Something else...
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between gap-2">
        <div>
          {stepIndex > 0 && (
            <button
              type="button"
              disabled={submitted}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="h-8 rounded-lg border border-border/70 bg-muted/40 px-3 text-[12.5px] font-medium text-foreground/90 transition-colors hover:bg-muted/70 disabled:pointer-events-none disabled:opacity-40"
            >
              Previous
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={submitted}
            onClick={handleSkip}
            className="h-8 rounded-lg border border-border/70 bg-muted/40 px-3 text-[12.5px] font-medium text-foreground/90 transition-colors hover:bg-muted/70 disabled:pointer-events-none disabled:opacity-40"
          >
            Skip
          </button>

          <button
            type="button"
            disabled={
              submitted ||
              (!isLast && !currentAnswer) ||
              (isLast && answeredCount === 0)
            }
            onClick={handleNextOrContinue}
            className="inline-flex h-8 items-center gap-2 rounded-lg bg-foreground/90 px-3 text-[12.5px] font-medium text-background transition-all hover:bg-foreground disabled:pointer-events-none disabled:bg-muted/60 disabled:text-muted-foreground"
          >
            <span>{submitted ? "Sent" : isLast ? "Continue" : "Next"}</span>
            <span className="hidden items-center gap-0.5 text-[10px] opacity-70 sm:inline-flex">
              <kbd className="rounded border border-current/25 px-1 py-0.5 font-sans leading-none">
                ⌘
              </kbd>
              <kbd className="inline-flex items-center rounded border border-current/25 px-1 py-0.5 font-sans leading-none">
                <CornerDownLeft className="size-2.5" />
              </kbd>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
