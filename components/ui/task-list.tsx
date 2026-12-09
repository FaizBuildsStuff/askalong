"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";

import { StatusBadge } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export type TaskStepStatus = "pending" | "active" | "done";

export interface TaskStep {
  id: string;
  label: string;
  title: string;
  status: TaskStepStatus;
}

const SPRING = { type: "spring", duration: 0.28, bounce: 0 } as const;

export function TaskList({
  steps,
  defaultExpanded = true,
  className,
}: {
  steps: TaskStep[];
  defaultExpanded?: boolean;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (steps.length === 0) return null;

  const doneCount = steps.filter((s) => s.status === "done").length;
  const activeStep = steps.find((s) => s.status === "active");
  const allDone = doneCount === steps.length;

  const headerLabel = allDone
    ? `${steps.length} steps completed`
    : activeStep
      ? `${activeStep.label}...`
      : "Working...";

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border/50 bg-muted/25 text-xs",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/40"
      >
        <div className="flex min-w-0 items-center gap-2">
          <StatusBadge state={allDone ? "done" : "loading"} />
          <span className="truncate text-[12px] font-medium text-muted-foreground">
            {headerLabel}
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
            <div className="space-y-0.5 border-t border-border/40 px-3 py-2">
              {steps.map((step, index) => (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRING, delay: index * 0.025 }}
                  className="flex items-center gap-2.5 py-1"
                >
                  <div className="flex size-3.5 shrink-0 items-center justify-center">
                    {step.status === "pending" ? (
                      <span className="size-1.5 rounded-full bg-muted-foreground/30" />
                    ) : (
                      <StatusBadge
                        state={step.status === "done" ? "done" : "loading"}
                      />
                    )}
                  </div>

                  <span
                    className={cn(
                      "truncate text-[12px] leading-snug transition-colors",
                      step.status === "active"
                        ? "font-medium text-foreground"
                        : step.status === "done"
                          ? "text-muted-foreground"
                          : "text-muted-foreground/50"
                    )}
                  >
                    {step.title}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
