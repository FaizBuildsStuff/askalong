"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  CornerDownRight,
  CreditCard,
  Folder,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Wrench,
} from "lucide-react";

interface PaletteSession {
  id: string;
  title: string;
  prompts?: string[];
}

interface PaletteProject {
  id: string;
  name: string;
}

interface PaletteItem {
  id: string;
  group: "Actions" | "Templates" | "Sessions" | "Projects";
  label: string;
  sublabel?: string;
  icon: typeof Plus;
  onSelect: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [sessions, setSessions] = useState<PaletteSession[]>([]);
  const [projects, setProjects] = useState<PaletteProject[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }

    function handleCustomOpen() {
      setOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("askalong:open-command-palette", handleCustomOpen);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(
        "askalong:open-command-palette",
        handleCustomOpen,
      );
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSelectedIndex(0);
      return;
    }

    window.setTimeout(() => inputRef.current?.focus(), 40);

    let cancelled = false;
    async function load() {
      try {
        const [sessRes, projRes] = await Promise.all([
          fetch("/api/sessions", { cache: "no-store" }),
          fetch("/api/projects", { cache: "no-store" }),
        ]);
        if (cancelled) return;
        if (sessRes.ok) {
          const data = (await sessRes.json()) as { sessions?: PaletteSession[] };
          setSessions(data.sessions ?? []);
        }
        if (projRes.ok) {
          const data = (await projRes.json()) as { projects?: PaletteProject[] };
          setProjects(data.projects ?? []);
        }
      } catch {
        // ignore
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const actions: PaletteItem[] = [
      {
        id: "action-new",
        group: "Actions",
        label: "New session",
        sublabel: "Start a fresh conversation",
        icon: Plus,
        onSelect: () => {
          router.push("/");
          window.dispatchEvent(new Event("askalong:new-chat"));
        },
      },
      {
        id: "action-incognito",
        group: "Actions",
        label: "Start incognito session",
        sublabel: "Temporary private chat",
        icon: Shield,
        onSelect: () => {
          router.push("/?incognito=1");
        },
      },
      {
        id: "action-audit",
        group: "Actions",
        label: "Rate & audit profile link",
        sublabel: "Score any Fiverr, Upwork, GitHub, or portfolio URL",
        icon: Award,
        onSelect: () => {
          window.dispatchEvent(
            new CustomEvent("askalong:open-profile-studio", { detail: "audit" }),
          );
        },
      },
      {
        id: "action-gig-studio",
        group: "Actions",
        label: "Open Fiverr Gig Studio",
        sublabel: "Generate SEO title, tags, pricing tiers & description",
        icon: Wrench,
        onSelect: () => {
          window.dispatchEvent(
            new CustomEvent("askalong:open-profile-studio", { detail: "gig" }),
          );
        },
      },
      {
        id: "action-settings",
        group: "Actions",
        label: "Open settings",
        sublabel: "Account, Usage & Billing, Preferences",
        icon: Settings,
        onSelect: () => {
          window.dispatchEvent(new Event("askalong:open-settings"));
        },
      },
      {
        id: "action-plans",
        group: "Actions",
        label: "View plans & pricing",
        sublabel: "Explore AskAlong Plus",
        icon: CreditCard,
        onSelect: () => {
          window.dispatchEvent(new Event("askalong:open-plans"));
        },
      },
    ];

    const templates: PaletteItem[] = [
      {
        id: "tpl-fiverr",
        group: "Templates",
        label: "Fiverr Gig SEO Pack",
        sublabel: "Title, tags, pricing tiers & description",
        icon: Sparkles,
        onSelect: () => {
          router.push("/");
          window.dispatchEvent(
            new CustomEvent("askalong:prefill-prompt", {
              detail:
                "Help me create a high-converting Fiverr gig (SEO title, tags, 3 pricing packages, and description) for: ",
            }),
          );
        },
      },
      {
        id: "tpl-upwork",
        group: "Templates",
        label: "Upwork Winning Proposal",
        sublabel: "Tailored hook, proof & CTA",
        icon: Sparkles,
        onSelect: () => {
          router.push("/");
          window.dispatchEvent(
            new CustomEvent("askalong:prefill-prompt", {
              detail:
                "Write a concise, persuasive Upwork proposal that stands out for this job post: ",
            }),
          );
        },
      },
      {
        id: "tpl-shopify",
        group: "Templates",
        label: "Shopify Launch Roadmap",
        sublabel: "Store setup, conversion & marketing plan",
        icon: Sparkles,
        onSelect: () => {
          router.push("/");
          window.dispatchEvent(
            new CustomEvent("askalong:prefill-prompt", {
              detail:
                "Build a step-by-step Shopify store launch plan with conversion checklist for: ",
            }),
          );
        },
      },
    ];

    const sessionItems: PaletteItem[] = sessions
      .map((s) => {
        const matchedPrompt = q
          ? (s.prompts ?? []).find((p) => p.toLowerCase().includes(q))
          : s.prompts?.[s.prompts.length - 1];
        const titleMatches = !q || s.title.toLowerCase().includes(q);
        const promptMatches = !q || Boolean(matchedPrompt);

        if (!titleMatches && !promptMatches) return null;

        return {
          id: `session-${s.id}`,
          group: "Sessions" as const,
          label: s.title,
          sublabel: matchedPrompt
            ? matchedPrompt.slice(0, 72)
            : undefined,
          icon: matchedPrompt && q ? CornerDownRight : MessageSquare,
          onSelect: () => {
            router.push(`/?session=${s.id}`);
          },
        };
      })
      .filter(Boolean) as PaletteItem[];

    const projectItems: PaletteItem[] = projects
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .map((p) => ({
        id: `project-${p.id}`,
        group: "Projects" as const,
        label: p.name,
        sublabel: "New session in project",
        icon: Folder,
        onSelect: () => {
          router.push(`/?project=${p.id}`);
          window.dispatchEvent(new Event("askalong:new-chat"));
        },
      }));

    const combined = [...actions, ...templates, ...sessionItems, ...projectItems];
    if (!q) {
      return [
        ...actions,
        ...templates.slice(0, 2),
        ...sessionItems.slice(0, 5),
        ...projectItems.slice(0, 3),
      ];
    }

    return combined.filter((item) => {
      if (item.group === "Sessions" || item.group === "Projects") return true;
      return `${item.label} ${item.sublabel ?? ""}`.toLowerCase().includes(q);
    });
  }, [query, sessions, projects, router]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, items.length]);

  function handleSelect(item: PaletteItem) {
    setOpen(false);
    item.onSelect();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-border bg-background shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
          >
            {/* Input */}
            <div className="flex items-center gap-2.5 border-b border-border/80 px-4 py-3">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setOpen(false);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedIndex((prev) =>
                      items.length ? (prev + 1) % items.length : 0,
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedIndex((prev) =>
                      items.length
                        ? (prev - 1 + items.length) % items.length
                        : 0,
                    );
                  } else if (e.key === "Enter" && items[selectedIndex]) {
                    e.preventDefault();
                    handleSelect(items[selectedIndex]);
                  }
                }}
                placeholder="Search sessions, prompts, templates, or actions..."
                aria-label="Global command palette"
                className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
              />
              <kbd className="rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[380px] overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                  No matching commands, sessions, or prompts.
                </p>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  const showGroupHeader =
                    idx === 0 || items[idx - 1].group !== item.group;

                  return (
                    <div key={item.id}>
                      {showGroupHeader && (
                        <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/75">
                          {item.group}
                        </p>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setSelectedIndex(idx)}
                        onClick={() => handleSelect(item)}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                          active
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground/85 hover:bg-accent/50"
                        }`}
                      >
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium">
                            {item.label}
                          </p>
                          {item.sublabel && (
                            <p className="truncate text-[11px] text-muted-foreground">
                              {item.sublabel}
                            </p>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
