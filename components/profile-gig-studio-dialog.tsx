"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Award,
  Check,
  Copy,
  Globe2,
  Loader2,
  Sparkles,
  Tag,
  Wrench,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";

interface AuditCategory {
  name: string;
  score: number;
  maxScore: number;
  feedback: string;
}

interface ProfileAuditResult {
  overallScore: number;
  grade: string;
  platform: string;
  summary: string;
  categories: AuditCategory[];
  strengths: string[];
  improvements: string[];
  rewrittenBio: string;
  sourceMode: "live" | "search" | "pasted";
  url?: string;
}

interface GigPackage {
  name: string;
  description: string;
  deliveryDays: number;
  revisions: number;
  price: number;
}

interface FiverrGigResult {
  title: string;
  category: string;
  subcategory: string;
  tags: string[];
  packages: {
    basic: GigPackage;
    standard: GigPackage;
    premium: GigPackage;
  };
  description: string;
  faqs: Array<{ question: string; answer: string }>;
  requirements: string[];
}

interface ProfileGigStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "audit" | "gig";
  onSendToChat?: (promptText: string) => void;
}

export function ProfileGigStudioDialog({
  open,
  onOpenChange,
  defaultTab = "audit",
  onSendToChat,
}: ProfileGigStudioDialogProps) {
  const [tab, setTab] = useState<"audit" | "gig">(defaultTab);

  // Profile Audit state
  const [profileUrl, setProfileUrl] = useState("");
  const [pastedBio, setPastedBio] = useState("");
  const [showBioInput, setShowBioInput] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<ProfileAuditResult | null>(
    null,
  );

  // Fiverr Gig Studio state
  const [gigPrompt, setGigPrompt] = useState("");
  const [sellerLevel, setSellerLevel] = useState("Intermediate");
  const [buildingGig, setBuildingGig] = useState(false);
  const [gigResult, setGigResult] = useState<FiverrGigResult | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  function copyText(key: string, text: string, label: string) {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      toast({ message: `${label} copied`, state: "success" });
      window.setTimeout(() => setCopiedKey(null), 1600);
    });
  }

  async function handleRunAudit(e: React.FormEvent) {
    e.preventDefault();
    if ((!profileUrl.trim() && !pastedBio.trim()) || auditing) return;

    setAuditing(true);
    try {
      const res = await fetch("/api/analyze-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: profileUrl.trim(),
          pastedText: pastedBio.trim(),
        }),
      });
      const data = (await res.json()) as {
        audit?: ProfileAuditResult;
        error?: string;
      };
      if (!res.ok || !data.audit) {
        throw new Error(data.error || "Unable to analyze profile");
      }
      setAuditResult(data.audit);
    } catch (err) {
      toast({
        message:
          err instanceof Error ? err.message : "Unable to analyze profile",
        state: "error",
      });
    } finally {
      setAuditing(false);
    }
  }

  async function handleBuildGig(e: React.FormEvent) {
    e.preventDefault();
    if (!gigPrompt.trim() || buildingGig) return;

    setBuildingGig(true);
    try {
      const res = await fetch("/api/gig-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: gigPrompt.trim(),
          experienceLevel: sellerLevel,
        }),
      });
      const data = (await res.json()) as {
        gig?: FiverrGigResult;
        error?: string;
      };
      if (!res.ok || !data.gig) {
        throw new Error(data.error || "Unable to generate gig blueprint");
      }
      setGigResult(data.gig);
    } catch (err) {
      toast({
        message:
          err instanceof Error
            ? err.message
            : "Unable to generate gig blueprint",
        state: "error",
      });
    } finally {
      setBuildingGig(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="
          flex h-[min(780px,90dvh)] w-[calc(100%-24px)] max-w-[920px]!
          flex-col gap-0 overflow-hidden rounded-2xl border border-border
          bg-background p-0 text-foreground shadow-[0_24px_100px_rgba(0,0,0,0.4)]
        "
      >
        <DialogTitle className="sr-only">Profile &amp; Gig Studio</DialogTitle>
        <DialogDescription className="sr-only">
          Audit and rate any freelance or portfolio link, or generate a
          Fiverr-ready gig blueprint.
        </DialogDescription>

        {/* Top header + tabs */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/80 px-5 py-4 pr-12">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-xl border border-border bg-accent/50">
              <Sparkles className="size-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em]">
                Profile &amp; Gig Studio
              </h2>
              <p className="text-[11.5px] text-muted-foreground">
                Rate any profile link or build a Fiverr-ready gig in seconds
              </p>
            </div>
          </div>

          <div className="flex items-center rounded-xl border border-border/80 bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setTab("audit")}
              className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                tab === "audit"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Award className="size-3.5" />
              Profile Rater
            </button>
            <button
              type="button"
              onClick={() => setTab("gig")}
              className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                tab === "gig"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Wrench className="size-3.5" />
              Fiverr Gig Studio
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {tab === "audit" ? (
            <div className="mx-auto max-w-[780px] space-y-6">
              <form onSubmit={handleRunAudit} className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Globe2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={profileUrl}
                      onChange={(e) => setProfileUrl(e.target.value)}
                      placeholder="Paste profile URL (Fiverr, Upwork, GitHub, Portfolio...)"
                      aria-label="Profile URL"
                      className="h-10 rounded-xl pl-9 text-xs"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={
                      auditing || (!profileUrl.trim() && !pastedBio.trim())
                    }
                    className="h-10 shrink-0 gap-1.5 rounded-xl px-5 text-xs font-medium"
                  >
                    {auditing ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-3.5" />
                        Rate Profile
                      </>
                    )}
                  </Button>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowBioInput((v) => !v)}
                    className="text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showBioInput
                      ? "Hide bio / gig text"
                      : "+ Optional: paste bio or gig text for deeper audit"}
                  </button>

                  {showBioInput && (
                    <Textarea
                      value={pastedBio}
                      onChange={(e) => setPastedBio(e.target.value)}
                      rows={3}
                      placeholder="Paste your profile bio, headline, or gig description here..."
                      className="mt-2 rounded-xl text-xs"
                    />
                  )}
                </div>
              </form>

              {auditResult && (
                <div className="space-y-5">
                  {/* Overall Score Card */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card p-5">
                    <div className="flex items-center gap-4">
                      <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-border bg-background">
                        <span className="text-xl font-bold tabular-nums leading-none">
                          {auditResult.overallScore}
                        </span>
                        <span className="mt-1 text-[10px] font-medium text-muted-foreground">
                          / 100
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-foreground px-2.5 py-0.5 text-[11px] font-semibold text-background">
                            Grade {auditResult.grade}
                          </span>
                          <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] text-muted-foreground">
                            {auditResult.platform}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {auditResult.sourceMode === "live"
                              ? "Analyzed live page"
                              : auditResult.sourceMode === "pasted"
                                ? "Analyzed provided text"
                                : "Analyzed via web search"}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {auditResult.summary}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Category Breakdown */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {auditResult.categories.map((cat) => {
                      const pct = Math.min(
                        100,
                        Math.round(
                          (cat.score / Math.max(1, cat.maxScore)) * 100,
                        ),
                      );
                      return (
                        <div
                          key={cat.name}
                          className="rounded-xl border border-border/75 bg-card/60 p-3.5"
                        >
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span>{cat.name}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {cat.score}/{cat.maxScore}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-foreground transition-all duration-500"
                            />
                          </div>
                          <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">
                            {cat.feedback}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Strengths & Fixes */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border/75 bg-card/50 p-4">
                      <p className="mb-2 text-xs font-semibold text-emerald-500">
                        What&apos;s working
                      </p>
                      <ul className="space-y-1.5 text-xs text-muted-foreground">
                        {auditResult.strengths.map((s, i) => (
                          <li key={i} className="leading-relaxed">
                            • {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-border/75 bg-card/50 p-4">
                      <p className="mb-2 text-xs font-semibold text-amber-500">
                        Priority improvements
                      </p>
                      <ul className="space-y-1.5 text-xs text-muted-foreground">
                        {auditResult.improvements.map((imp, i) => (
                          <li key={i} className="leading-relaxed">
                            • {imp}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Rewritten Bio */}
                  <div className="rounded-xl border border-border/80 bg-card p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold">
                        Rewritten Headline &amp; Bio
                      </p>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            copyText(
                              "bio",
                              auditResult.rewrittenBio,
                              "Rewritten bio",
                            )
                          }
                          className="h-7 gap-1 rounded-lg px-2.5 text-[11px]"
                        >
                          {copiedKey === "bio" ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                          Copy
                        </Button>
                        {onSendToChat && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              onOpenChange(false);
                              onSendToChat(
                                `Based on my ${auditResult.platform} profile audit (score ${auditResult.overallScore}/100), help me implement these improvements:\n${auditResult.improvements.map((x) => `- ${x}`).join("\n")}`,
                              );
                            }}
                            className="h-7 gap-1 rounded-lg px-2.5 text-[11px]"
                          >
                            Fix in Chat
                            <ArrowUpRight className="size-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                      {auditResult.rewrittenBio}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto max-w-[780px] space-y-6">
              <form onSubmit={handleBuildGig} className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={gigPrompt}
                    onChange={(e) => setGigPrompt(e.target.value)}
                    placeholder="What service do you want to sell? (e.g. Next.js SaaS landing page)"
                    aria-label="Service description"
                    className="h-10 flex-1 rounded-xl text-xs"
                  />
                  <select
                    aria-label="Seller experience level"
                    value={sellerLevel}
                    onChange={(e) => setSellerLevel(e.target.value)}
                    className="h-10 rounded-xl border border-border bg-card px-3 text-xs outline-none"
                  >
                    <option value="New Seller">New Seller</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Experienced Pro">Experienced Pro</option>
                  </select>
                  <Button
                    type="submit"
                    disabled={buildingGig || !gigPrompt.trim()}
                    className="h-10 shrink-0 gap-1.5 rounded-xl px-5 text-xs font-medium"
                  >
                    {buildingGig ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        Building...
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-3.5" />
                        Build Gig
                      </>
                    )}
                  </Button>
                </div>
              </form>

              {gigResult && (
                <div className="space-y-4">
                  {/* Title */}
                  <div className="rounded-xl border border-border/80 bg-card p-4">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">
                          SEO Gig Title
                        </span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            gigResult.title.length > 80
                              ? "text-destructive"
                              : "text-muted-foreground"
                          }`}
                        >
                          {gigResult.title.length}/80 chars
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          copyText("gig-title", gigResult.title, "Gig title")
                        }
                        className="h-7 gap-1 rounded-lg px-2.5 text-[11px]"
                      >
                        {copiedKey === "gig-title" ? (
                          <Check className="size-3 text-emerald-500" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        Copy
                      </Button>
                    </div>
                    <p className="text-sm font-medium">{gigResult.title}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {gigResult.category} &rarr; {gigResult.subcategory}
                    </p>
                  </div>

                  {/* Tags */}
                  <div className="rounded-xl border border-border/80 bg-card p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <Tag className="size-3.5" />
                        Search Tags ({gigResult.tags.length}/5)
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          copyText(
                            "gig-tags",
                            gigResult.tags.join(", "),
                            "Search tags",
                          )
                        }
                        className="h-7 gap-1 rounded-lg px-2.5 text-[11px]"
                      >
                        {copiedKey === "gig-tags" ? (
                          <Check className="size-3 text-emerald-500" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        Copy all
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {gigResult.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => copyText(`tag-${tag}`, tag, "Tag")}
                          className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs transition-colors hover:bg-accent"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3-Tier Packages */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(["basic", "standard", "premium"] as const).map((tier) => {
                      const pkg = gigResult.packages[tier];
                      return (
                        <div
                          key={tier}
                          className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                {tier}
                              </span>
                              <span className="text-sm font-bold tabular-nums">
                                ${pkg.price}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-semibold">
                              {pkg.name}
                            </p>
                            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
                              {pkg.description}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                            <span>{pkg.deliveryDays}d delivery</span>
                            <span>{pkg.revisions} revisions</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Description */}
                  <div className="rounded-xl border border-border/80 bg-card p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">
                          Gig Description
                        </span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            gigResult.description.length > 1200
                              ? "text-destructive"
                              : "text-muted-foreground"
                          }`}
                        >
                          {gigResult.description.length}/1200 chars
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          copyText(
                            "gig-desc",
                            gigResult.description,
                            "Gig description",
                          )
                        }
                        className="h-7 gap-1 rounded-lg px-2.5 text-[11px]"
                      >
                        {copiedKey === "gig-desc" ? (
                          <Check className="size-3 text-emerald-500" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        Copy
                      </Button>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                      {gigResult.description}
                    </p>
                  </div>

                  {/* Launch on Fiverr */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/30 px-4 py-3">
                    <p className="text-xs text-muted-foreground">
                      Ready to publish? Open Fiverr&apos;s gig creator and paste
                      each section.
                    </p>
                    <a
                      href="https://www.fiverr.com/users/manage_gigs/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
                    >
                      Open Fiverr Create Gig
                      <ArrowUpRight className="size-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
