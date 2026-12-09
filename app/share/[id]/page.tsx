import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Globe2, Sparkles } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { ChatMarkdown } from "@/components/chat-markdown";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SharedMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Array<{ title: string; url: string }>;
}

export default async function SharedSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  await ensureSchema();

  const rows = await sql`
    SELECT id, title, model, research, messages, created_at
    FROM chat_sessions
    WHERE id = ${id} AND is_public = TRUE
    LIMIT 1
  `;

  if (rows.length === 0) {
    notFound();
  }

  const session = rows[0];
  const messages = Array.isArray(session.messages)
    ? (session.messages as SharedMessage[])
    : [];
  const title =
    typeof session.title === "string" && session.title.trim()
      ? session.title
      : "Shared AskAlong Session";

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[760px] items-center justify-between gap-4 px-5">
          <Link
            href="/"
            className="flex items-center gap-2 transition-opacity hover:opacity-80"
          >
            <BrandLogo
              markClassName="size-5"
              textClassName="text-[18px] tracking-[-0.06em]"
            />
          </Link>

          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
          >
            <Sparkles className="size-3.5" />
            Try AskAlong
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[720px] px-5 py-10">
        <div className="mb-8 border-b border-border/60 pb-5">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <span className="rounded-full border border-border/80 bg-muted/40 px-2.5 py-0.5 font-medium">
              Shared conversation
            </span>
            {Boolean(session.research) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-muted/40 px-2.5 py-0.5">
                <Globe2 className="size-3" />
                Web research
              </span>
            )}
          </div>
          <h1 className="text-xl font-semibold tracking-[-0.025em] sm:text-2xl">
            {title}
          </h1>
        </div>

        <div className="space-y-7">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "user" ? (
                <div className="max-w-[82%] rounded-2xl border border-border/50 bg-neutral-100 px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap text-neutral-900 dark:border-neutral-800 dark:bg-neutral-800/75 dark:text-neutral-100">
                  {msg.content}
                </div>
              ) : (
                <div className="w-full space-y-3">
                  <ChatMarkdown content={msg.content} animate={false} />

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                      {msg.sources.map((source) => {
                        let domain = "";
                        try {
                          domain = new URL(source.url).hostname.replace(
                            /^www\./,
                            "",
                          );
                        } catch {
                          domain = source.url;
                        }

                        return (
                          <a
                            key={source.url}
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center justify-between gap-2.5 rounded-xl border border-border/70 bg-card/60 px-3 py-2 text-left transition-colors hover:border-border hover:bg-accent/50"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12px] font-medium text-foreground">
                                {source.title}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {domain}
                              </p>
                            </div>
                            <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-border/80 bg-card/60 p-6 text-center">
          <p className="text-sm font-medium">
            Want personalized guidance for your own projects?
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Start a free conversation with real-time web research and memory.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-5 text-xs font-medium text-background transition-opacity hover:opacity-90"
          >
            <Sparkles className="size-3.5" />
            Get started with AskAlong
          </Link>
        </div>
      </main>
    </div>
  );
}
