"use client";

import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Check, Copy } from "lucide-react";

import { QuestionCard } from "@/components/ui/question-card";
import { useStreamingSlice } from "@/components/ui/streaming-text";
import { cn } from "@/lib/utils";

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

function AnimatedWords({ text, baseDelay = 0 }: { text: string; baseDelay?: number }) {
  const words = text.split(" ");
  return (
    <motion.span
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: Math.min(0.028, 0.9 / Math.max(words.length, 1)),
            delayChildren: baseDelay,
          },
        },
      }}
    >
      {words.map((word, index) => (
        <motion.span
          key={index}
          className="inline-block whitespace-pre"
          variants={{
            hidden: { opacity: 0, y: 6, filter: "blur(4px)" },
            visible: {
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              transition: { duration: 0.28, ease: REVEAL_EASE },
            },
          }}
        >
          {word}
          {index < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </motion.span>
  );
}

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
  );

  return tokens.map((token, idx) => {
    if (!token) return null;

    if (token.startsWith("`") && token.endsWith("`") && token.length >= 2) {
      return (
        <code
          key={idx}
          className="rounded-md border border-border/50 bg-muted/60 px-1.5 py-0.5 font-mono text-[12.5px] text-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    if (token.startsWith("**") && token.endsWith("**") && token.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    }

    if (token.startsWith("*") && token.endsWith("*") && token.length >= 2) {
      return (
        <em key={idx} className="italic text-foreground/85">
          {token.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-muted-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {linkMatch[1]}
        </a>
      );
    }

    return token;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-border/60 bg-muted/25">
      <div className="flex items-center justify-between border-b border-border/50 px-3.5 py-1.5 text-[11px] text-muted-foreground">
        <span className="font-mono uppercase tracking-wider">
          {lang || "text"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? (
            <Check className="size-3 text-success" />
          ) : (
            <Copy className="size-3" />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderMarkdownBlocks(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(
        <CodeBlock key={`code-${i}`} code={codeLines.join("\n")} lang={lang} />
      );
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    if (/^(\s*[-*_]){3,}\s*$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} className="my-4 border-border/50" />);
      i++;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level <= 2) {
        blocks.push(
          <h3
            key={`h-${i}`}
            className="mt-4 mb-1.5 text-[15px] font-semibold tracking-[-0.015em] text-foreground first:mt-0"
          >
            {renderInline(text)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h-${i}`}
            className="mt-3 mb-1 text-[13.5px] font-semibold text-foreground/95 first:mt-0"
          >
            {renderInline(text)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Markdown table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-3 overflow-x-auto rounded-xl border border-border/60 bg-background/40"
        >
          <table className="w-full border-collapse text-left text-[13px] tabular-nums">
            <thead className="bg-muted/40 text-foreground">
              <tr>
                {headers.map((cell, ci) => (
                  <th
                    key={ci}
                    className="border-b border-border/60 px-3.5 py-2.5 text-[12px] font-semibold tracking-tight"
                  >
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.map((row, ri) => (
                <tr key={ri} className="transition-colors hover:bg-muted/20">
                  {headers.map((_, ci) => (
                    <td
                      key={ci}
                      className="px-3.5 py-2.5 align-top leading-relaxed text-foreground/90"
                    >
                      {renderInline(row[ci] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (line.trim().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-3 border-l-2 border-border pl-3.5 text-[14px] leading-relaxed text-muted-foreground"
        >
          {renderInline(quoteLines.join(" "))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-2.5 list-disc space-y-1.5 pl-5 text-[14.5px] leading-[1.68] marker:text-muted-foreground/60"
        >
          {items.map((item, idx) => (
            <li key={idx} className="text-foreground/90">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-2.5 list-decimal space-y-1.5 pl-5 text-[14.5px] leading-[1.68] marker:text-muted-foreground/80"
        >
          {items.map((item, idx) => (
            <li key={idx} className="text-foreground/90">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,4}\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith(">")
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className="my-2.5 text-[14.5px] leading-[1.7] text-foreground/90 first:mt-0 last:mb-0"
      >
        {renderInline(paraLines.join(" "))}
      </p>
    );
  }

  return blocks;
}

interface ParsedSection {
  title: string | null;
  body: string;
}

function splitSections(content: string): ParsedSection[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const sections: ParsedSection[] = [];
  let currentTitle: string | null = null;
  let buffer: string[] = [];
  let inCode = false;

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
    }

    if (!inCode) {
      const h2Match = line.match(/^##\s+(.+)$/);
      if (h2Match) {
        const prevBody = buffer.join("\n").trim();
        if (currentTitle !== null || prevBody.length > 0) {
          sections.push({ title: currentTitle, body: prevBody });
        }
        currentTitle = h2Match[1].trim();
        buffer = [];
        continue;
      }
    }

    buffer.push(line);
  }

  const tailBody = buffer.join("\n").trim();
  if (currentTitle !== null || tailBody.length > 0) {
    sections.push({ title: currentTitle, body: tailBody });
  }

  return sections;
}

function extractFollowUpItems(body: string): string[] {
  return body
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^(\d+\.|[-*•])\s+/.test(l))
    .map((l) =>
      l
        .replace(/^(\d+\.|[-*•])\s+/, "")
        .replace(/\*\*/g, "")
        .trim()
    )
    .filter(Boolean);
}

function extractTagChips(body: string): string[] | null {
  const trimmed = body.trim();
  if (!trimmed) return null;

  const lines = trimmed
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Bullet list of short tags
  if (lines.length >= 2 && lines.every((l) => /^[-*•\d.]+\s+/.test(l))) {
    const chips = lines
      .map((l) => l.replace(/^[-*•\d.]+\s+/, "").replace(/`/g, "").trim())
      .filter((c) => c.length > 0 && c.length <= 42);
    if (chips.length === lines.length) return chips;
  }

  // Single line of comma-separated tags
  if (lines.length === 1 && lines[0].includes(",")) {
    const chips = lines[0]
      .split(",")
      .map((s) => s.replace(/`/g, "").trim())
      .filter((c) => c.length > 0 && c.length <= 42);
    if (chips.length >= 3) return chips;
  }

  return null;
}

interface ClarifyQuestion {
  label: string;
  options: string[];
}

function extractClarifyQuestions(body: string): ClarifyQuestion[] {
  const questions: ClarifyQuestion[] = [];
  const lines = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Never treat Markdown table rows or separator lines as questions.
    if (line.startsWith("|") || /^[\s|:-]+$/.test(line)) continue;

    const cleaned = line.replace(/^(\d+\.|[-*•])\s+/, "").trim();
    if (!cleaned.includes("|")) continue;

    // Match either "**Question?** Opt 1 | Opt 2" OR "**Question:** Opt 1 | Opt 2"
    const match =
      cleaned.match(/^\*{0,2}([^:*]+?:)\*{0,2}\s*(.+)$/) ??
      cleaned.match(/^\*{0,2}([^?*]+?\?)\*{0,2}\s*(.+)$/);

    if (!match) continue;

    const label = match[1].replace(/\*/g, "").replace(/:$/, "").trim();
    const rawOptions = match[2].trim();
    if (!rawOptions.includes("|")) continue;

    const options = rawOptions
      .split("|")
      .map((opt) => opt.replace(/\*/g, "").trim())
      .filter((opt) => opt.length > 0 && !/^[:-\s]+$/.test(opt));

    if (label && !/^[\s|:-]+$/.test(label) && options.length >= 2) {
      questions.push({ label, options });
    }
  }

  return questions;
}

function TailorQuestionsCard({
  title,
  questions,
  onSelectFollowUp,
  onSubmitFollowUp,
}: {
  title: string;
  questions: ClarifyQuestion[];
  onSelectFollowUp?: (text: string) => void;
  onSubmitFollowUp?: (text: string) => void;
}) {
  const [selected, setSelected] = useState<Record<string, string>>({});

  const selectedEntries = Object.entries(selected);

  function toggleOption(label: string, option: string) {
    setSelected((prev) => {
      if (prev[label] === option) {
        const next = { ...prev };
        delete next[label];
        return next;
      }
      return { ...prev, [label]: option };
    });
  }

  function handleApply() {
    if (selectedEntries.length === 0) return;
    const summary = selectedEntries
      .map(([k, v]) => `${k}: ${v}`)
      .join(" | ");
    const message = `Refine this with my preferences — ${summary}`;
    if (onSubmitFollowUp) {
      onSubmitFollowUp(message);
    } else {
      onSelectFollowUp?.(message);
    }
  }

  return (
    <section className="rounded-2xl border border-border/60 bg-muted/20 px-4 py-3.5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
          {title}
        </h3>
        {selectedEntries.length > 0 && (
          <button
            type="button"
            onClick={() => setSelected({})}
            className="text-[11px] text-muted-foreground/70 transition-colors hover:text-foreground"
          >
            Reset
          </button>
        )}
      </div>

      <div className="space-y-3">
        {questions.map((q) => (
          <div key={q.label} className="space-y-1.5">
            <p className="text-[12.5px] font-medium text-foreground/90">
              {q.label}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {q.options.map((option) => {
                const isSelected = selected[q.label] === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleOption(q.label, option)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[12px] transition-all",
                      isSelected
                        ? "border-foreground/80 bg-foreground text-background font-medium"
                        : "border-border/70 bg-background/60 text-foreground/80 hover:border-foreground/40 hover:text-foreground"
                    )}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {selectedEntries.length > 0 && (
        <div className="mt-3.5 flex items-center justify-end border-t border-border/40 pt-3">
          <button
            type="button"
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-1.5 text-[12px] font-medium text-background transition-opacity hover:opacity-90"
          >
            <span>Apply &amp; Refine</span>
            <ArrowUpRight className="size-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}

function SectionCard({
  title,
  body,
  onSelectFollowUp,
  onSubmitFollowUp,
}: {
  title: string;
  body: string;
  onSelectFollowUp?: (text: string) => void;
  onSubmitFollowUp?: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const lowerTitle = title.toLowerCase();
  const isQuestionSection =
    lowerTitle.includes("clarif") ||
    lowerTitle.includes("question") ||
    lowerTitle.includes("tailor") ||
    lowerTitle.includes("customize");

  const clarifyQuestions = isQuestionSection
    ? extractClarifyQuestions(body)
    : [];

  if (clarifyQuestions.length > 0) {
    return (
      <QuestionCard
        title="Questions"
        questions={clarifyQuestions}
        onSubmit={(answer) => {
          if (onSubmitFollowUp) {
            onSubmitFollowUp(answer);
          } else {
            onSelectFollowUp?.(answer);
          }
        }}
      />
    );
  }

  const isNextSteps =
    lowerTitle.includes("next step") ||
    lowerTitle.includes("follow-up") ||
    lowerTitle.includes("what's next") ||
    lowerTitle.includes("what would you like");

  const isTagsSection =
    lowerTitle.includes("tag") || lowerTitle.includes("keyword");

  const tagChips = isTagsSection ? extractTagChips(body) : null;
  const followUpItems =
    isNextSteps && onSelectFollowUp ? extractFollowUpItems(body) : [];

  function handleCopySection() {
    void navigator.clipboard?.writeText(body).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  if (isNextSteps && followUpItems.length > 0 && onSelectFollowUp) {
    return (
      <div className="pt-2">
        <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/80">
          {title}
        </p>
        <div className="flex flex-col gap-1.5">
          {followUpItems.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectFollowUp(item)}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-muted/20 px-3.5 py-2.5 text-left text-[13px] text-foreground/85 transition-colors hover:border-border hover:bg-muted/45 hover:text-foreground"
            >
              <span className="leading-snug">{item}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="group/section rounded-2xl border border-border/50 bg-muted/15 px-4 py-3.5 transition-colors hover:border-border/80">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
          {title}
        </h3>
        <button
          type="button"
          onClick={handleCopySection}
          aria-label={`Copy ${title}`}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-muted-foreground/70 opacity-0 transition-all hover:bg-accent hover:text-foreground group-hover/section:opacity-100 focus-visible:opacity-100"
        >
          {copied ? (
            <>
              <Check className="size-3 text-success" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {tagChips ? (
        <div className="flex flex-wrap gap-1.5">
          {tagChips.map((tag, idx) => (
            <span
              key={idx}
              className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1 text-[12.5px] font-medium text-foreground/90"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : (
        <div className="space-y-1">{renderMarkdownBlocks(body)}</div>
      )}
    </section>
  );
}

export function ChatMarkdown({
  content,
  className,
  animate = false,
  onSelectFollowUp,
  onSubmitFollowUp,
}: {
  content: string;
  className?: string;
  animate?: boolean;
  onSelectFollowUp?: (text: string) => void;
  onSubmitFollowUp?: (text: string) => void;
}) {
  const { text: streamedContent } = useStreamingSlice(content, animate);
  const sections = splitSections(streamedContent);
  const hasCategorizedSections = sections.some((s) => s.title !== null);

  if (!hasCategorizedSections) {
    return (
      <div className={cn("space-y-1", className)}>
        {renderMarkdownBlocks(streamedContent)}
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {sections.map((section, idx) => (
        <motion.div
          key={`${section.title ?? "intro"}-${idx}`}
          initial={animate ? { opacity: 0, y: 6, filter: "blur(3px)" } : false}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.28, ease: REVEAL_EASE }}
        >
          {section.title === null ? (
            <div className="space-y-1">
              {renderMarkdownBlocks(section.body)}
            </div>
          ) : (
            <SectionCard
              title={section.title}
              body={section.body}
              onSelectFollowUp={onSelectFollowUp}
              onSubmitFollowUp={onSubmitFollowUp}
            />
          )}
        </motion.div>
      ))}
    </div>
  );
}
