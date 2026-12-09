"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Sparkles } from "lucide-react";

import { StatusBadge } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export type ReasoningStepStatus = "pending" | "active" | "done";

export interface ReasoningStep {
  id: string;
  label: string;
  title: string;
  detail?: string;
  status: ReasoningStepStatus;
}

const SPRING = { type: "spring", duration: 0.3, bounce: 0 } as const;
const EASE = [0.22, 1, 0.36, 1] as const;

export function ReasoningSteps({
  steps,
  defaultExpanded = true,
  className,
}: {
  steps: ReasoningStep[];
  defaultExpanded?: boolean;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (steps.length === 0) return null;

  const doneCount = steps.filter((s) => s.status === "done").length;
  const activeStep = steps.find((s) => s.status === "active");
  const allDone = doneCount === steps.length;

  const summaryText = allDone
    ? `Thought through ${steps.length} steps`
    : activeStep
      ? `${activeStep.label}...`
      : "Reasoning...";

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border/50 bg-muted/20 text-xs",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/35"
      >
        <div className="flex min-w-0 items-center gap-2">
          {allDone ? (
            <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />
          ) : (
            <StatusBadge state="loading" />
          )}
          <span className="truncate text-[12px] font-medium text-muted-foreground">
            {summaryText}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="text-[11px] font-medium tabular-nums text-muted-foreground/70">
            {doneCount}/{steps.length}
          </span>
          <ChevronDown
            className={cn(
              "size-3.5 text-muted-foreground/70 transition-transform duration-200",
              expanded && "rotate-180"
            )}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
            <div className="border-t border-border/40 px-3.5 py-2.5">
              <div className="relative space-y-2.5 pl-4 before:absolute before:bottom-1.5 before:left-[5px] before:top-1.5 before:w-px before:bg-border/70">
                {steps.map((step, index) => (
                  <motion.div
                    key={step.id}
                    initial={{ opacity: 0, y: 4, filter: "blur(3px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.25, ease: EASE, delay: index * 0.04 }}
                    className="relative"
                  >
                    <span
                      className={cn(
                        "absolute -left-4 top-1 flex size-2.5 items-center justify-center rounded-full ring-2 ring-background",
                        step.status === "active"
                          ? "bg-foreground animate-pulse"
                          : step.status === "done"
                            ? "bg-success"
                            : "bg-muted-foreground/35"
                      )}
                    />

                    <p
                      className={cn(
                        "text-[12px] leading-snug transition-colors",
                        step.status === "active"
                          ? "font-medium text-foreground"
                          : step.status === "done"
                            ? "text-muted-foreground"
                            : "text-muted-foreground/55"
                      )}
                    >
                      {step.title}
                    </p>

                    {step.detail && (
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground/70">
                        {step.detail}
                      </p>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
