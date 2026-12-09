"use client";

import { Suspense, useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  Plus,
  Globe2,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  FileText,
  ArrowUpRight,
  Loader2,
  Copy,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Toggle } from "@/components/ui/toggle";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandMark } from "@/components/brand-logo";
import {
  Conversation,
  ConversationBubble,
  ConversationContent,
  ConversationThinking,
  ConversationTool,
} from "@/components/ui/conversation";
import {
  ReasoningSteps,
  type ReasoningStep,
} from "@/components/ui/reasoning-steps";
import { toast } from "@/components/ui/toast";
import { ChatMarkdown } from "@/components/chat-markdown";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface GroundingSource {
  title: string;
  url: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sources?: GroundingSource[];
  tasks?: ReasoningStep[];
}

function isSimpleOrMemoryPrompt(promptText: string): boolean {
  const lower = promptText.trim().toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);

  if (
    /^(hi|hello|hey|yo|sup|thanks|thank you|ok|okay|cool|nice|got it)\b/.test(
      lower
    ) &&
    words.length <= 8
  ) {
    return true;
  }

  if (
    /\b(my name is|remember that|save this|save now|forget|what is my name|who am i)\b/.test(
      lower
    ) &&
    words.length <= 14
  ) {
    return true;
  }

  if (
    words.length <= 7 &&
    !/\b(fiverr|gig|upwork|shopify|store|seo|proposal|pricing|strategy|plan|build|create)\b/.test(
      lower
    )
  ) {
    return true;
  }

  return false;
}

function extractTopicSnippet(promptText: string): string {
  const cleaned = promptText
    .replace(/\b(hey|hi|please|can you|i want to|help me|give me|all details|fully seo|and high ranking)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "your request";
  return cleaned.length > 36 ? `${cleaned.slice(0, 36).trim()}...` : cleaned;
}

function buildTaskSteps(promptText: string, useResearch: boolean): ReasoningStep[] {
  if (isSimpleOrMemoryPrompt(promptText)) {
    return [];
  }

  const lower = promptText.toLowerCase();
  const topic = extractTopicSnippet(promptText);

  if (lower.includes("fiverr") || lower.includes("gig")) {
    return [
      {
        id: "plan",
        label: "Planning",
        title: `Analyzing Fiverr niche for "${topic}"`,
        status: "active",
      },
      {
        id: "search",
        label: useResearch ? "Searching" : "Structuring",
        title: useResearch
          ? "Searching high-ranking SEO keywords & tags"
          : "Mapping high-ranking SEO keywords & tags",
        status: "pending",
      },
      {
        id: "draft",
        label: "Drafting",
        title: "Writing SEO title, packages, description & FAQs",
        status: "pending",
      },
      {
        id: "polish",
        label: "Polishing",
        title: "Optimizing conversion & ranking signals",
        status: "pending",
      },
    ];
  }

  if (
    lower.includes("upwork") ||
    lower.includes("profile") ||
    lower.includes("proposal")
  ) {
    return [
      {
        id: "plan",
        label: "Planning",
        title: `Reviewing Upwork positioning for "${topic}"`,
        status: "active",
      },
      {
        id: "search",
        label: useResearch ? "Searching" : "Structuring",
        title: "Identifying high-converting keywords & hooks",
        status: "pending",
      },
      {
        id: "draft",
        label: "Drafting",
        title: "Structuring overview, deliverables & pricing",
        status: "pending",
      },
      {
        id: "polish",
        label: "Polishing",
        title: "Refining client-ready copy & next steps",
        status: "pending",
      },
    ];
  }

  if (lower.includes("shopify") || lower.includes("store")) {
    return [
      {
        id: "plan",
        label: "Planning",
        title: `Mapping store positioning for "${topic}"`,
        status: "active",
      },
      {
        id: "search",
        label: useResearch ? "Searching" : "Structuring",
        title: "Planning storefront, SEO & conversion flow",
        status: "pending",
      },
      {
        id: "draft",
        label: "Drafting",
        title: "Building launch checklist & growth strategy",
        status: "pending",
      },
      {
        id: "polish",
        label: "Polishing",
        title: "Finalizing actionable roadmap",
        status: "pending",
      },
    ];
  }

  return [
    {
      id: "plan",
      label: "Planning",
      title: `Breaking down "${topic}"`,
      status: "active",
    },
    {
      id: "search",
      label: useResearch ? "Searching" : "Analyzing",
      title: useResearch
        ? `Searching context for "${topic}"`
        : `Structuring key points for "${topic}"`,
      status: "pending",
    },
    {
      id: "draft",
      label: "Drafting",
      title: "Drafting tailored response",
      status: "pending",
    },
  ];
}

interface SavedSession {
  id: string;
  project_id: string | null;
  title: string;
  model: string;
  research: boolean;
  messages: ChatMessage[];
}

const INCOGNITO_STORAGE_KEY = "askalong_incognito_session";
const INCOGNITO_TTL_MS = 24 * 60 * 60 * 1000;
const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

function IncognitoIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 11h18" />
      <path d="M6.5 11L8 5.5a1.5 1.5 0 0 1 1.45-1.1h5.1A1.5 1.5 0 0 1 16 5.5L17.5 11" />
      <circle cx="8" cy="16.5" r="2.75" />
      <circle cx="16" cy="16.5" r="2.75" />
      <path d="M10.75 16.5h2.5" />
    </svg>
  );
}

const suggestions = [
  {
    label: "Create a gig",
    domain: "fiverr.com",
    prompt: "Help me create a Fiverr gig for ",
  },
  {
    label: "Optimize profile",
    domain: "upwork.com",
    prompt: "Help me optimize my Upwork profile",
  },
  {
    label: "Start a store",
    domain: "shopify.com",
    prompt: "Help me launch a Shopify store",
  },
];

const models = [
  {
    name: "Auto",
    description: "Best model for your task",
  },
  {
    name: "Gemini Flash",
    description: "Fast and efficient responses",
  },
];

function HomeInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session");
  const projectId = searchParams.get("project");
  const isIncognitoParam = searchParams.get("incognito") === "1";

  const [incognito, setIncognito] = useState(isIncognitoParam);
  const [prompt, setPrompt] = useState("");
  const [research, setResearch] = useState(true);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [model, setModel] = useState("Auto");
  const [files, setFiles] = useState<File[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionTitle, setSessionTitle] = useState<string>("");
  const [loadingSession, setLoadingSession] = useState(false);
  const [saving, setSaving] = useState(false);
  const [liveTasks, setLiveTasks] = useState<ReasoningStep[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);

  const [convoSearchOpen, setConvoSearchOpen] = useState(false);
  const [convoSearchQuery, setConvoSearchQuery] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [searchDismissedForScroll, setSearchDismissedForScroll] =
    useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const convoScrollRef = useRef<HTMLDivElement>(null);
  const convoSearchInputRef = useRef<HTMLInputElement>(null);
  const lastScrollTopRef = useRef(0);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setIncognito(isIncognitoParam);
  }, [isIncognitoParam]);

  useEffect(() => {
    function applySavedPreferences() {
      try {
        const savedMemory = localStorage.getItem("askalong_memory_enabled");
        if (savedMemory === "true" || savedMemory === "false") {
          setMemoryEnabled(savedMemory === "true");
        }
        if (sessionId) return;
        const savedModel = localStorage.getItem("askalong_default_model");
        if (savedModel === "Auto" || savedModel === "Gemini Flash") {
          setModel(savedModel);
        }
        const savedResearch = localStorage.getItem("askalong_default_research");
        if (savedResearch === "true" || savedResearch === "false") {
          setResearch(savedResearch === "true");
        }
      } catch {
        // ignore storage errors
      }
    }

    applySavedPreferences();
    window.addEventListener("askalong:preferences-changed", applySavedPreferences);
    return () => {
      window.removeEventListener("askalong:preferences-changed", applySavedPreferences);
    };
  }, [sessionId]);

  useEffect(() => {
    function handleIncognitoCleared() {
      if (incognito) {
        setMessages([]);
        setSessionTitle("");
      }
    }

    window.addEventListener("askalong:incognito-cleared", handleIncognitoCleared);
    return () => {
      window.removeEventListener("askalong:incognito-cleared", handleIncognitoCleared);
    };
  }, [incognito]);

  useEffect(() => {
    function resetChat() {
      setPrompt("");
      setFiles([]);
      setMessages([]);
      setSessionTitle("");
      try {
        sessionStorage.removeItem(INCOGNITO_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      inputRef.current?.focus();
    }

    window.addEventListener("askalong:new-chat", resetChat);

    return () => {
      window.removeEventListener("askalong:new-chat", resetChat);
    };
  }, []);

  useEffect(() => {
    if (incognito) {
      try {
        const raw = sessionStorage.getItem(INCOGNITO_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            messages?: ChatMessage[];
            expiresAt?: number;
          };
          if (
            parsed.expiresAt &&
            parsed.expiresAt > Date.now() &&
            Array.isArray(parsed.messages)
          ) {
            setMessages(parsed.messages);
          } else {
            sessionStorage.removeItem(INCOGNITO_STORAGE_KEY);
            setMessages([]);
          }
        } else {
          setMessages([]);
        }
      } catch {
        setMessages([]);
      }
      setSessionTitle("");
      return;
    }

    if (!sessionId) {
      setMessages([]);
      setSessionTitle("");
      return;
    }

    let cancelled = false;
    async function loadSession() {
      setLoadingSession(true);
      try {
        const res = await fetch(`/api/sessions/${sessionId}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { session: SavedSession };
        if (cancelled || !data.session) return;
        setMessages(
          Array.isArray(data.session.messages) ? data.session.messages : []
        );
        setSessionTitle(data.session.title || "");
        setModel(data.session.model || "Auto");
        setResearch(
          typeof data.session.research === "boolean"
            ? data.session.research
            : true
        );
      } catch (error) {
        console.error("Failed to load session:", error);
      } finally {
        if (!cancelled) {
          setLoadingSession(false);
        }
      }
    }

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, [sessionId, incognito]);

  function handleToggleIncognito() {
    if (incognito) {
      try {
        sessionStorage.removeItem(INCOGNITO_STORAGE_KEY);
      } catch {
        // ignore
      }
      setIncognito(false);
      setMessages([]);
      setSessionTitle("");
      router.replace("/");
    } else {
      try {
        sessionStorage.removeItem(INCOGNITO_STORAGE_KEY);
      } catch {
        // ignore
      }
      setIncognito(true);
      setMessages([]);
      setSessionTitle("");
      router.replace("/?incognito=1");
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, saving, liveTasks]);

  useEffect(() => {
    if (!saving || liveTasks.length === 0) return;

    const timer = window.setInterval(() => {
      setLiveTasks((current) => {
        const activeIndex = current.findIndex((s) => s.status === "active");
        if (activeIndex === -1 || activeIndex >= current.length - 1) {
          return current;
        }
        return current.map((step, index) => {
          if (index <= activeIndex) return { ...step, status: "done" };
          if (index === activeIndex + 1) return { ...step, status: "active" };
          return step;
        });
      });
    }, 1300);

    return () => window.clearInterval(timer);
  }, [saving, liveTasks.length]);

  async function readAttachments(selectedFiles: File[]) {
    const MAX_FILE_BYTES = 4 * 1024 * 1024;
    const encoded: Array<{ name: string; mimeType: string; data: string }> = [];

    for (const file of selectedFiles) {
      if (file.size > MAX_FILE_BYTES) {
        toast({
          message: `${file.name} is too large (max 4MB)`,
          state: "warning",
        });
        continue;
      }

      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }

      encoded.push({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        data: btoa(binary),
      });
    }

    return encoded;
  }

  async function persistMessages(
    updatedMessages: ChatMessage[],
    firstPrompt: string
  ) {
    if (incognito) {
      try {
        sessionStorage.setItem(
          INCOGNITO_STORAGE_KEY,
          JSON.stringify({
            messages: updatedMessages,
            expiresAt: Date.now() + INCOGNITO_TTL_MS,
          })
        );
      } catch {
        // ignore storage errors
      }
      return;
    }

    if (sessionId) {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedMessages,
          model,
          research,
        }),
      });
      if (res.ok) {
        window.dispatchEvent(new Event("askalong:sessions-updated"));
      }
    } else {
      const title =
        firstPrompt.length > 56
          ? `${firstPrompt.slice(0, 56)}...`
          : firstPrompt;
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          projectId,
          model,
          research,
          messages: updatedMessages,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { session: SavedSession };
        setSessionTitle(data.session.title);
        router.replace(`/?session=${data.session.id}`);
        window.dispatchEvent(new Event("askalong:sessions-updated"));
      }
    }
  }

  async function handleSubmit(overridePrompt?: string) {
    const rawText = typeof overridePrompt === "string" ? overridePrompt : prompt;
    const trimmed = rawText.trim();
    if (!trimmed || saving) return;

    const pendingFiles = typeof overridePrompt === "string" ? [] : files;
    const attachmentSummary =
      pendingFiles.length > 0
        ? `\n\n[Attachments: ${pendingFiles.map((f) => f.name).join(", ")}]`
        : "";

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: `${trimmed}${attachmentSummary}`,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMessage];
    const initialTasks = buildTaskSteps(trimmed, research);
    setMessages(nextMessages);
    setLiveTasks(initialTasks);
    if (typeof overridePrompt !== "string") {
      setPrompt("");
      setFiles([]);
    }
    setSaving(true);

    try {
      const attachments =
        pendingFiles.length > 0 ? await readAttachments(pendingFiles) : [];

      const chatRes = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          model,
          research,
          memoryEnabled: !incognito && memoryEnabled,
          attachments,
        }),
      });

      const chatData = (await chatRes.json().catch(() => ({}))) as {
        reply?: string;
        sources?: GroundingSource[];
        error?: string;
      };

      if (!chatRes.ok || !chatData.reply) {
        throw new Error(
          chatData.error || "Unable to get a response from Gemini."
        );
      }

      const completedTasks: ReasoningStep[] = initialTasks.map((step) => ({
        ...step,
        status: "done",
      }));

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: chatData.reply,
        createdAt: new Date().toISOString(),
        sources:
          chatData.sources && chatData.sources.length > 0
            ? chatData.sources
            : undefined,
        tasks: completedTasks.length > 0 ? completedTasks : undefined,
      };

      const withReply = [...nextMessages, assistantMessage];
      setRevealingId(assistantMessage.id);
      setMessages(withReply);
      setLiveTasks([]);
      await persistMessages(withReply, trimmed);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to send message.";
      toast({ message, state: "error" });
      setLiveTasks([]);
      await persistMessages(nextMessages, trimmed).catch(() => {});
    } finally {
      setSaving(false);
    }
  }

  function handleSuggestion(value: string) {
    setPrompt(value);

    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(value.length, value.length);
    });
  }

  const hasMessages = messages.length > 0;

  const normalizedConvoQuery = convoSearchQuery.trim().toLowerCase();
  const matchedMessageIds = normalizedConvoQuery
    ? messages
        .filter((m) => m.content.toLowerCase().includes(normalizedConvoQuery))
        .map((m) => m.id)
    : [];
  const safeMatchIndex =
    matchedMessageIds.length > 0
      ? Math.min(activeMatchIndex, matchedMessageIds.length - 1)
      : 0;
  const activeMatchedMessageId =
    matchedMessageIds.length > 0 ? matchedMessageIds[safeMatchIndex] : null;

  useEffect(() => {
    setActiveMatchIndex(0);
  }, [convoSearchQuery]);

  useEffect(() => {
    if (!activeMatchedMessageId) return;
    messageRefs.current[activeMatchedMessageId]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [activeMatchedMessageId, safeMatchIndex]);

  useEffect(() => {
    setConvoSearchOpen(false);
    setConvoSearchQuery("");
    setActiveMatchIndex(0);
    setSearchDismissedForScroll(false);
    lastScrollTopRef.current = 0;
  }, [sessionId]);

  useEffect(() => {
    if (!hasMessages) return;

    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearchDismissedForScroll(false);
        setConvoSearchOpen(true);
        window.setTimeout(() => {
          convoSearchInputRef.current?.focus();
          convoSearchInputRef.current?.select();
        }, 60);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasMessages]);

  function handleConvoScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const currentTop = el.scrollTop;
    const distanceFromBottom = el.scrollHeight - el.clientHeight - currentTop;
    const isScrollingUp = currentTop < lastScrollTopRef.current;

    if (distanceFromBottom < 32) {
      setSearchDismissedForScroll(false);
      if (!convoSearchQuery.trim()) {
        setConvoSearchOpen(false);
      }
    } else if (
      isScrollingUp &&
      distanceFromBottom > 32 &&
      !searchDismissedForScroll
    ) {
      setConvoSearchOpen(true);
    }

    lastScrollTopRef.current = currentTop;
  }

  function handleCycleMatch(direction: 1 | -1) {
    if (matchedMessageIds.length === 0) return;
    setActiveMatchIndex(
      (prev) =>
        (prev + direction + matchedMessageIds.length) %
        matchedMessageIds.length,
    );
  }

  function renderConvoHighlight(text: string) {
    if (!normalizedConvoQuery) return text;
    const lower = text.toLowerCase();
    const parts: React.ReactNode[] = [];
    let cursor = 0;

    while (cursor < text.length) {
      const idx = lower.indexOf(normalizedConvoQuery, cursor);
      if (idx === -1) {
        parts.push(text.slice(cursor));
        break;
      }
      if (idx > cursor) {
        parts.push(text.slice(cursor, idx));
      }
      parts.push(
        <mark
          key={`${idx}-${cursor}`}
          className="rounded-[4px] bg-foreground/15 px-0.5 font-medium text-foreground dark:bg-white/20 dark:text-white"
        >
          {text.slice(idx, idx + normalizedConvoQuery.length)}
        </mark>,
      );
      cursor = idx + normalizedConvoQuery.length;
    }

    return parts;
  }

  return (
    <TooltipProvider>
      <main
        className={`relative flex w-full min-w-0 flex-col items-center bg-background text-foreground ${
          hasMessages
            ? "h-dvh max-h-dvh min-h-0 flex-none overflow-hidden justify-between pt-12 pb-5 md:pt-8"
            : "min-h-dvh flex-1 justify-center px-5 py-16"
        }`}
      >
        {/* Top-right controls */}
        <div className="absolute right-4 top-3 z-30 flex items-center gap-1.5">
          {hasMessages && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <motion.button
                    type="button"
                    layout
                    whileTap={{ scale: 0.96 }}
                    transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                    onClick={() => {
                      if (convoSearchOpen) {
                        setConvoSearchOpen(false);
                        setSearchDismissedForScroll(true);
                      } else {
                        setSearchDismissedForScroll(false);
                        setConvoSearchOpen(true);
                        window.setTimeout(() => {
                          convoSearchInputRef.current?.focus();
                        }, 60);
                      }
                    }}
                    aria-label="Search conversation"
                    aria-pressed={convoSearchOpen}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors duration-200 ${
                      convoSearchOpen
                        ? "bg-neutral-900 text-white shadow-xs dark:bg-neutral-100 dark:text-neutral-900"
                        : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                    }`}
                  />
                }
              >
                <Search className="size-3.5 shrink-0" />
              </TooltipTrigger>

              <TooltipContent side="bottom" sideOffset={8}>
                Search conversation
              </TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger
              render={
                <motion.button
                  type="button"
                  layout
                  whileTap={{ scale: 0.96 }}
                  transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                  onClick={handleToggleIncognito}
                  aria-label={incognito ? "Exit incognito" : "Turn on incognito"}
                  aria-pressed={incognito}
                  className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors duration-300 ${
                    incognito
                      ? "border border-dashed border-neutral-400 bg-neutral-900 text-white hover:bg-neutral-800 dark:border-neutral-600 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
                      : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                  }`}
                />
              }
            >
              <IncognitoIcon className="size-4 shrink-0" />
              <AnimatePresence initial={false}>
                {incognito && (
                  <motion.span
                    key="incognito-pill-label"
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: "auto" }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                    className="overflow-hidden whitespace-nowrap"
                  >
                    Incognito
                  </motion.span>
                )}
              </AnimatePresence>
            </TooltipTrigger>

            <TooltipContent side="bottom" sideOffset={8}>
              {incognito ? "Exit incognito" : "Turn on incognito"}
            </TooltipContent>
          </Tooltip>
        </div>

        {loadingSession && !hasMessages && (
          <div className="mb-4 w-full max-w-[660px] flex-1 space-y-4 pt-12 pb-4 md:pt-8">
            <Skeleton className="h-5 w-44 rounded-md" />
            <div className="space-y-3 pt-2">
              <div className="flex justify-end">
                <Skeleton className="h-10 w-56 rounded-2xl" />
              </div>
              <div className="flex justify-start">
                <Skeleton className="h-14 w-72 rounded-2xl" />
              </div>
            </div>
          </div>
        )}

        {/* Floating premium conversation search bar */}
        <AnimatePresence initial={false}>
          {hasMessages && convoSearchOpen && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.97 }}
              transition={{ duration: 0.24, ease: SMOOTH_EASE }}
              className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-14 md:px-24"
            >
              <div
                className="
                  pointer-events-auto flex h-10 w-full max-w-[460px] items-center gap-2
                  rounded-full border border-border/80 bg-background/85 px-3.5
                  shadow-[0_10px_36px_rgba(0,0,0,0.09)]
                  backdrop-blur-2xl
                  transition-all duration-200
                  focus-within:border-foreground/25
                  focus-within:shadow-[0_14px_40px_rgba(0,0,0,0.14)]
                  dark:border-neutral-800/90 dark:bg-neutral-900/85
                  dark:shadow-[0_14px_44px_rgba(0,0,0,0.5)]
                  dark:focus-within:border-neutral-600
                "
              >
                <Search className="size-3.5 shrink-0 text-muted-foreground" />

                <input
                  ref={convoSearchInputRef}
                  type="text"
                  value={convoSearchQuery}
                  onChange={(e) => setConvoSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCycleMatch(e.shiftKey ? -1 : 1);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      if (convoSearchQuery) {
                        setConvoSearchQuery("");
                      } else {
                        setConvoSearchOpen(false);
                        setSearchDismissedForScroll(true);
                      }
                    }
                  }}
                  placeholder="Search prompts & replies..."
                  aria-label="Search in conversation"
                  className="
                    min-w-0 flex-1 bg-transparent text-[13px] text-foreground
                    outline-none placeholder:text-muted-foreground/70
                  "
                />

                {normalizedConvoQuery ? (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <span className="mr-1 rounded-full bg-muted/80 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                      {matchedMessageIds.length > 0
                        ? `${safeMatchIndex + 1}/${matchedMessageIds.length}`
                        : "0"}
                    </span>

                    <button
                      type="button"
                      aria-label="Previous match"
                      disabled={matchedMessageIds.length === 0}
                      onClick={() => handleCycleMatch(-1)}
                      className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
                    >
                      <ChevronUp className="size-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label="Next match"
                      disabled={matchedMessageIds.length === 0}
                      onClick={() => handleCycleMatch(1)}
                      className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
                    >
                      <ChevronDown className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <kbd className="hidden rounded-md border border-border/70 bg-muted/60 px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground sm:inline-block">
                    ⌘F
                  </kbd>
                )}

                <button
                  type="button"
                  aria-label={
                    convoSearchQuery ? "Clear search" : "Close search"
                  }
                  onClick={() => {
                    if (convoSearchQuery) {
                      setConvoSearchQuery("");
                      convoSearchInputRef.current?.focus();
                    } else {
                      setConvoSearchOpen(false);
                      setSearchDismissedForScroll(true);
                    }
                  }}
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {hasMessages && (
          <div
            ref={convoScrollRef}
            onScroll={handleConvoScroll}
            className="relative min-h-0 w-full flex-1 overflow-y-auto px-5 pb-4"
          >
            <div className="mx-auto w-full max-w-[680px] space-y-6">
            {(sessionTitle || incognito) && (
              <div className="flex items-center justify-between border-b border-border/50 pb-3">
                <h1 className="truncate text-[13px] font-medium text-muted-foreground">
                  {incognito ? "Incognito session" : sessionTitle}
                </h1>
                {incognito && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-neutral-400 px-2 py-0.5 text-[11px] text-muted-foreground dark:border-neutral-600">
                    <IncognitoIcon className="size-3" />
                    Not saved
                  </span>
                )}
              </div>
            )}

            <Conversation className="gap-7">
              {messages.map((msg) => {
                const isActiveMatch = activeMatchedMessageId === msg.id;
                const isAnyMatch =
                  normalizedConvoQuery !== "" &&
                  matchedMessageIds.includes(msg.id);

                return (
                <motion.div
                  key={msg.id}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el;
                  }}
                  initial={
                    msg.role === "user" || msg.id === revealingId
                      ? { opacity: 0, y: 8, filter: "blur(4px)" }
                      : false
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 0.32, ease: SMOOTH_EASE }}
                  className={`flex rounded-2xl transition-all duration-300 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  } ${
                    isActiveMatch
                      ? "bg-accent/35 p-2 -m-2 ring-1 ring-foreground/20"
                      : isAnyMatch
                        ? "bg-accent/15 p-1.5 -m-1.5"
                        : ""
                  }`}
                >
                  {msg.role === "user" ? (
                    <ConversationBubble
                      align="end"
                      variant="secondary"
                      className="max-w-[80%]"
                    >
                      <ConversationContent className="rounded-2xl border border-border/50 bg-neutral-100 px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap text-neutral-900 dark:border-neutral-800 dark:bg-neutral-800/75 dark:text-neutral-100">
                        {renderConvoHighlight(msg.content)}
                      </ConversationContent>
                    </ConversationBubble>
                  ) : (
                    <div className="w-full space-y-3.5">
                      {msg.tasks && msg.tasks.length > 0 && (
                        <ReasoningSteps
                          steps={msg.tasks}
                          defaultExpanded={false}
                        />
                      )}

                      <ChatMarkdown
                        content={msg.content}
                        animate={msg.id === revealingId}
                        onSelectFollowUp={(text) => handleSuggestion(text)}
                        onSubmitFollowUp={(text) => void handleSubmit(text)}
                      />

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.sources.map((source) => (
                            <a
                              key={source.url}
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-[220px] items-center gap-1 rounded-full border border-border/60 bg-muted/30 px-2.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                            >
                              <span className="truncate">{source.title}</span>
                              <ArrowUpRight className="size-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard
                              ?.writeText(msg.content)
                              .then(() => {
                                setCopiedId(msg.id);
                                toast({
                                  message: "Response copied",
                                  state: "success",
                                });
                                window.setTimeout(
                                  () => setCopiedId(null),
                                  1800
                                );
                              });
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] text-muted-foreground/70 transition-colors hover:bg-muted/50 hover:text-foreground"
                        >
                          {copiedId === msg.id ? (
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
                    </div>
                  )}
                </motion.div>
                );
              })}

              {saving && (
                <div className="w-full space-y-2.5">
                  {liveTasks.length > 0 && (
                    <ReasoningSteps steps={liveTasks} defaultExpanded={true} />
                  )}

                  <ConversationBubble variant="ghost" align="start">
                    {research && liveTasks.length > 0 ? (
                      <ConversationTool
                        icon={<Globe2 className="size-3.5 text-muted-foreground" />}
                        pending={true}
                        className="px-0 py-1 text-[13px] text-muted-foreground"
                      >
                        Searching the web
                      </ConversationTool>
                    ) : (
                      <ConversationContent
                        animated
                        className="flex items-center gap-2.5 px-0 py-1 text-muted-foreground"
                      >
                        <BrandMark className="size-4 shrink-0 text-muted-foreground/80" />
                        <ConversationThinking />
                      </ConversationContent>
                    )}
                  </ConversationBubble>
                </div>
              )}

              <div ref={messagesEndRef} />
            </Conversation>
            </div>
          </div>
        )}

        <motion.div
          layout
          transition={{ duration: 0.3, ease: SMOOTH_EASE }}
          className={`w-full max-w-[680px] shrink-0 ${
            hasMessages ? "px-5 pt-2 sm:px-0" : "-translate-y-6"
          }`}
        >
          {/* Introduction */}
          {!hasMessages && !loadingSession && (
            <div className="mb-9 flex min-h-[84px] flex-col items-center justify-end text-center">
              <AnimatePresence mode="wait" initial={false}>
                {incognito ? (
                  <motion.div
                    key="incognito-hero"
                    initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                    transition={{ duration: 0.28, ease: SMOOTH_EASE }}
                    className="flex flex-col items-center"
                  >
                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.28, ease: SMOOTH_EASE }}
                      className="mb-3 flex size-10 items-center justify-center rounded-full border border-dashed border-neutral-300 text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
                    >
                      <IncognitoIcon className="size-5" />
                    </motion.div>

                    <h1 className="text-[30px] font-medium leading-[1.15] tracking-[-0.045em] text-neutral-900 sm:text-[40px] dark:text-neutral-100">
                      You&apos;re incognito
                    </h1>
                  </motion.div>
                ) : (
                  <motion.div
                    key="normal-hero"
                    initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                    transition={{ duration: 0.28, ease: SMOOTH_EASE }}
                    className="flex flex-col items-center"
                  >
                    <h1 className="text-[30px] font-medium leading-[1.15] tracking-[-0.045em] text-neutral-900 sm:text-[40px] dark:text-neutral-100">
                      What&apos;s your next move?
                    </h1>

                    <p className="mt-3 text-[14px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                      A little guidance goes a long way.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Prompt composer */}
          <motion.div
            layout
            transition={{ duration: 0.3, ease: SMOOTH_EASE }}
          >
            <Card
            className={`
              gap-0 rounded-[24px]
              bg-white p-3
              shadow-[0_2px_8px_rgba(0,0,0,0.025),0_8px_24px_rgba(0,0,0,0.025)]
              transition-all duration-300
              focus-within:shadow-[0_4px_24px_rgba(0,0,0,0.05)]
              sm:p-4
              dark:bg-neutral-900
              ${
                incognito
                  ? "border-dashed border-neutral-300 focus-within:border-neutral-500 dark:border-neutral-700 dark:focus-within:border-neutral-500"
                  : "border-neutral-200 focus-within:border-neutral-400 dark:border-neutral-800 dark:focus-within:border-neutral-600"
              }
            `}
          >
            {/* Attached files */}
            {files.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2 px-1">
                {files.map((file, index) => (
                  <Badge
                    key={`${file.name}-${index}`}
                    variant="secondary"
                    className="h-9 gap-2 rounded-lg border border-border bg-muted/50 px-2.5 font-normal"
                  >
                    <FileText className="size-3.5 text-muted-foreground" />

                    <span className="max-w-[130px] truncate text-xs">
                      {file.name}
                    </span>

                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${file.name}`}
                      className="size-5 rounded-md"
                      onClick={() =>
                        setFiles((previous) =>
                          previous.filter((_, i) => i !== index)
                        )
                      }
                    >
                      <X className="size-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            )}

            {/* Prompt input */}
            <Textarea
              ref={inputRef}
              value={prompt}
              rows={hasMessages ? 2 : 3}
              aria-label="Your prompt"
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Ask anything or tell us what you're working on..."
              className="
                min-h-[84px] max-h-[240px]
                resize-none rounded-none
                border-0 bg-transparent
                px-1.5 py-1.5
                text-base leading-relaxed
                shadow-none
                placeholder:text-neutral-400
                focus-visible:border-transparent
                focus-visible:ring-0
                focus-visible:ring-offset-0
                md:text-[14px]
                dark:bg-transparent
                dark:placeholder:text-neutral-500
              "
            />

            {/* Composer toolbar */}
            <div className="mt-3 flex items-center justify-between gap-2">
              {/* Left controls */}
              <div className="flex items-center gap-1.5">
                <Input
                  ref={fileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const selected = Array.from(e.target.files || []);

                    setFiles((previous) => [...previous, ...selected]);

                    e.target.value = "";
                  }}
                />

                {/* Attach button */}
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Attach files"
                        onClick={() => fileRef.current?.click()}
                        className="size-9 rounded-xl text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-white"
                      />
                    }
                  >
                    <Plus className="size-[19px] stroke-[1.7]" />
                  </TooltipTrigger>

                  <TooltipContent side="bottom" sideOffset={8}>
                    Attach files
                  </TooltipContent>
                </Tooltip>

                {/* Research toggle */}
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Toggle
                        variant="default"
                        pressed={research}
                        onPressedChange={setResearch}
                        aria-label="Toggle web research"
                        className="
                          h-8 gap-1.5 rounded-lg
                          border border-transparent
                          px-2.5 text-xs font-medium
                          text-neutral-500
                          transition-all duration-200
                          hover:bg-neutral-100
                          data-[state=on]:border-neutral-200
                          data-[state=on]:bg-neutral-100
                          data-[state=on]:text-neutral-800
                          data-[pressed]:border-neutral-200
                          data-[pressed]:bg-neutral-100
                          data-[pressed]:text-neutral-800
                          dark:hover:bg-neutral-800
                          dark:data-[state=on]:border-neutral-700
                          dark:data-[state=on]:bg-neutral-800
                          dark:data-[state=on]:text-neutral-200
                          dark:data-[pressed]:border-neutral-700
                          dark:data-[pressed]:bg-neutral-800
                          dark:data-[pressed]:text-neutral-200
                        "
                      />
                    }
                  >
                    <Globe2 className="size-[15px] stroke-[1.7]" />
                    <span>Research</span>
                  </TooltipTrigger>

                  <TooltipContent side="bottom" sideOffset={8}>
                    {research
                      ? "Disable web research"
                      : "Enable web research"}
                  </TooltipContent>
                </Tooltip>
              </div>

              {/* Right controls */}
              <div className="flex items-center gap-2">
                {/* Model selector */}
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-500 hover:text-foreground"
                      />
                    }
                  >
                    {model}
                    <ChevronDown className="size-3 opacity-60" />
                  </DropdownMenuTrigger>

                  <DropdownMenuContent
                    align="end"
                    side="bottom"
                    sideOffset={12}
                    className="w-[240px] rounded-xl p-1.5 shadow-lg"
                  >
                    <p className="px-3 pb-2 pt-2 text-[11px] font-medium text-muted-foreground">
                      Select model
                    </p>

                    {models.map((item) => (
                      <DropdownMenuItem
                        key={item.name}
                        onClick={() => setModel(item.name)}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2.5"
                      >
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium">
                            {item.name}
                          </span>

                          <span className="text-[11px] text-muted-foreground">
                            {item.description}
                          </span>
                        </div>

                        {model === item.name && (
                          <Check className="size-3.5 shrink-0" />
                        )}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Submit button */}
                <Tooltip>
                  <TooltipTrigger render={<span className="inline-flex" />}>
                    <Button
                      size="icon"
                      onClick={() => void handleSubmit()}
                      disabled={!prompt.trim() || saving}
                      aria-label="Send message"
                      className="
                        size-9 rounded-xl
                        bg-neutral-900 text-white
                        shadow-none
                        transition-all duration-200
                        hover:bg-neutral-700
                        active:scale-95
                        disabled:bg-neutral-100
                        disabled:text-neutral-400
                        disabled:opacity-100
                        dark:bg-white
                        dark:text-neutral-900
                        dark:hover:bg-neutral-200
                        dark:disabled:bg-neutral-800
                        dark:disabled:text-neutral-500
                      "
                    >
                      {saving ? (
                        <Loader2 className="size-[18px] animate-spin" />
                      ) : (
                        <ArrowUp className="size-[19px] stroke-[1.8]" />
                      )}
                    </Button>
                  </TooltipTrigger>

                  <TooltipContent side="bottom" sideOffset={8}>
                    {prompt.trim() ? "Send message" : "Enter a prompt"}
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </Card>
          </motion.div>

          {/* Suggested tasks or incognito notice */}
          {!hasMessages && (
            <div className="mt-5 min-h-[36px]">
              <AnimatePresence mode="wait" initial={false}>
                {incognito ? (
                  <motion.p
                    key="incognito-notice"
                    initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                    transition={{ duration: 0.25, ease: SMOOTH_EASE }}
                    className="pt-1 text-center text-[13px] text-neutral-500 dark:text-neutral-400"
                  >
                    Sessions you create won&apos;t save to your history and expire after 24 hours
                  </motion.p>
                ) : (
                  <motion.div
                    key="normal-suggestions"
                    initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                    transition={{ duration: 0.25, ease: SMOOTH_EASE }}
                    className="flex flex-wrap items-center justify-center gap-2"
                  >
                    {suggestions.map((item) => (
                      <Button
                        key={item.label}
                        variant="outline"
                        onClick={() => handleSuggestion(item.prompt)}
                        className="
                          group h-9 gap-2 rounded-full
                          border-neutral-200/80
                          bg-transparent px-3
                          text-[11px] font-normal
                          text-neutral-600 shadow-none
                          transition-all duration-200
                          hover:border-neutral-300
                          hover:bg-neutral-50
                          hover:text-neutral-900
                          dark:border-neutral-800
                          dark:text-neutral-400
                          dark:hover:bg-neutral-900
                          dark:hover:text-neutral-100
                        "
                      >
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${item.domain}&sz=64`}
                          alt=""
                          className="size-3.5 rounded-sm object-contain"
                        />

                        {item.label}

                        <ArrowUpRight className="size-3 text-neutral-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </Button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </motion.div>

        {/* Minimal bottom branding */}
        {!hasMessages && (
          <div className="absolute inset-x-0 bottom-6 text-center">
            <p className="text-[11px] tracking-wide text-neutral-400 dark:text-neutral-600">
              A smarter way to figure things out.
            </p>
          </div>
        )}
      </main>
    </TooltipProvider>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeInner />
    </Suspense>
  );
}
