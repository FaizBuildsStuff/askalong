"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Printer,
  Sparkles,
  X,
} from "lucide-react";

import { ChatMarkdown } from "@/components/chat-markdown";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

interface ArtifactStudioProps {
  content: string;
  title?: string;
  onChangeContent: (next: string) => void;
  onRefineSection: (
    sectionText: string,
    instruction: string,
  ) => Promise<string>;
  onClose: () => void;
}

function splitMarkdownSections(markdown: string): string[] {
  const lines = markdown.split("\n");
  const sections: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line) && current.length > 0) {
      sections.push(current.join("\n"));
      current = [line];
    } else {
      current.push(line);
    }
  }

  if (current.length > 0) {
    sections.push(current.join("\n"));
  }

  return sections.filter((s) => s.trim().length > 0);
}

export function ArtifactStudio({
  content,
  title = "Output Studio",
  onChangeContent,
  onRefineSection,
  onClose,
}: ArtifactStudioProps) {
  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [copied, setCopied] = useState(false);
  const [refiningIdx, setRefiningIdx] = useState<number | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const sections = splitMarkdownSections(content);

  function handleCopy() {
    void navigator.clipboard?.writeText(content).then(() => {
      setCopied(true);
      toast({ message: "Markdown copied", state: "success" });
      window.setTimeout(() => setCopied(false), 1800);
    });
  }

  function handleDownloadMarkdown() {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug || "askalong-output"}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast({ message: "Markdown downloaded", state: "success" });
  }

  function handleExportPdf() {
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) {
      toast({ message: "Allow pop-ups to export PDF", state: "error" });
      return;
    }

    const escaped = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    win.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 740px; margin: 40px auto; padding: 0 24px; color: #111; line-height: 1.65; }
      h1 { font-size: 20px; margin-bottom: 20px; border-bottom: 1px solid #e5e5e5; padding-bottom: 12px; }
      pre { white-space: pre-wrap; font-family: inherit; font-size: 14px; margin: 0; }
    </style>
  </head>
  <body>
    <h1>${title.replace(/</g, "&lt;")}</h1>
    <pre>${escaped}</pre>
    <script>window.onload = () => { window.print(); };</script>
  </body>
</html>`);
    win.document.close();
  }

  async function handleSectionAction(idx: number, instruction: string) {
    if (refiningIdx !== null) return;
    const target = sections[idx];
    if (!target) return;

    setRefiningIdx(idx);
    try {
      const updated = await onRefineSection(target, instruction);
      if (updated.trim()) {
        const nextSections = [...sections];
        nextSections[idx] = updated.trim();
        onChangeContent(nextSections.join("\n\n"));
        toast({ message: "Section updated", state: "success" });
      }
    } catch {
      toast({ message: "Unable to refine section", state: "error" });
    } finally {
      setRefiningIdx(null);
    }
  }

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="
        fixed inset-y-0 right-0 z-40 flex w-full flex-col
        border-l border-border bg-background shadow-2xl
        md:static md:z-10 md:h-dvh md:w-[460px] md:shrink-0 md:shadow-none
        lg:w-[520px]
      "
    >
      {/* Header */}
      <div className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-border/80 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-muted/50">
            <FileText className="size-3.5 text-foreground" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">
              Output Studio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Preview / Edit toggle */}
          <div className="mr-1 flex items-center rounded-lg border border-border/80 bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors ${
                mode === "preview"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="size-3" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors ${
                mode === "edit"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Pencil className="size-3" />
              Edit
            </button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Copy markdown"
            onClick={handleCopy}
            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-500" />
            ) : (
              <Copy className="size-3.5" />
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Download Markdown"
            onClick={handleDownloadMarkdown}
            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
          >
            <Download className="size-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Export PDF"
            onClick={handleExportPdf}
            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
          >
            <Printer className="size-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close Output Studio"
            onClick={onClose}
            className="size-7 rounded-lg text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {mode === "edit" ? (
          <textarea
            value={content}
            onChange={(e) => onChangeContent(e.target.value)}
            aria-label="Edit output markdown"
            className="
              h-full min-h-[420px] w-full resize-none rounded-xl border border-border/80
              bg-muted/20 p-4 font-mono text-[13px] leading-relaxed text-foreground
              outline-none focus:border-foreground/30
            "
          />
        ) : (
          <div className="space-y-4">
            {sections.map((section, idx) => {
              const isRefining = refiningIdx === idx;
              return (
                <div
                  key={`${idx}-${section.slice(0, 24)}`}
                  className="group relative rounded-xl border border-transparent p-2 transition-colors hover:border-border/60 hover:bg-muted/20"
                >
                  <div className="mb-1.5 flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    {isRefining ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                        <Loader2 className="size-2.5 animate-spin" />
                        Refining...
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void handleSectionAction(
                              idx,
                              "Make this section sharper and more persuasive while keeping the same markdown structure.",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                        >
                          <Sparkles className="size-2.5" />
                          Sharpen
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleSectionAction(
                              idx,
                              "Make this section much more concise and scannable.",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                        >
                          Shorten
                        </button>
                      </>
                    )}
                  </div>

                  <ChatMarkdown content={section} animate={false} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.aside>
  );
}
