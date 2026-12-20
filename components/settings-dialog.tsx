"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import {
  Moon,
  Sun,
  Monitor,
  User,
  CircleUserRound,
  SlidersHorizontal,
  Palette,
  Shield,
  Search,
  LogOut,
  Loader2,
  Trash2,
  Check,
  ChevronDown,
  CreditCard,
  Brain,
  X,
  BarChart3,
  Receipt,
  ArrowUpRight,
  Sparkles,
  Upload,
} from "lucide-react";

import { BrandMark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

type ThemeOption = "dark" | "light" | "system";

export type SettingsTab = "account" | "usage" | "preferences" | "appearance" | "privacy";

interface InvoiceItem {
  orderId: string;
  plan: string;
  amountFormatted: string;
  currency: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

interface UsageStats {
  plan: "guest" | "free" | "plus";
  planStatus?: string;
  planCurrency?: "PKR" | "USD";
  planExpiresAt?: string | null;
  isGuest: boolean;
  promptsTotal: number;
  promptsThisMonth: number;
  monthlyPromptLimit: number;
  sessionsCount: number;
  researchSessionsCount: number;
  projectsCount: number;
  memoriesCount: number;
  billingCycleStart: string;
  billingCycleEnd: string;
  invoices?: InvoiceItem[];
}

function formatShortDate(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar_url?: string | null;
}

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: SettingsTab;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => Promise<void>;
  onOpenPlans?: () => void;

  // Account management
  onUpdateProfile?: (updates: {
    name?: string;
    avatarUrl?: string | null;
  }) => Promise<void>;
  onSignOutAll?: () => Promise<void>;
  onExportData?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
}

const navigation = [
  {
    label: "Account",
    items: [
      {
        id: "account",
        label: "Account",
        icon: CircleUserRound,
        keywords: "profile name email subscription sign out",
      },
      {
        id: "usage",
        label: "Usage & Billing",
        icon: BarChart3,
        keywords:
          "usage billing plan credits limits quota invoices payment reset renew subscription",
      },
      {
        id: "preferences",
        label: "Preferences",
        icon: SlidersHorizontal,
        keywords: "model gemini auto research memory personalization workspace",
      },
      {
        id: "appearance",
        label: "Appearance",
        icon: Palette,
        keywords: "theme dark light system display",
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      {
        id: "privacy",
        label: "Privacy",
        icon: Shield,
        keywords: "data incognito clear history",
      },
    ],
  },
] as const;

const tabTitles: Record<SettingsTab, string> = {
  account: "Account",
  usage: "Usage & Billing",
  preferences: "Preferences",
  appearance: "Appearance",
  privacy: "Privacy",
};

function applyTheme(theme: ThemeOption) {
  const root = document.documentElement;

  if (theme === "system") {
    root.classList.toggle(
      "dark",
      window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
    return;
  }

  root.classList.toggle("dark", theme === "dark");
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable.
  }
}

/* -------------------------------- */
/* Reusable settings components     */
/* -------------------------------- */

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="px-3 text-[15px] font-medium tracking-[-0.015em]">
        {title}
      </h3>

      <div
        className="
          divide-y divide-border/70
          overflow-hidden rounded-xl
          border border-border/80
          bg-card
        "
      >
        {children}
      </div>
    </section>
  );
}

function SettingsRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className="
        flex min-h-[60px] flex-wrap
        items-center justify-between
        gap-x-5 gap-y-3
        px-3.5 py-3.5
        sm:flex-nowrap
      "
    >
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium leading-relaxed">{title}</p>

        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      {children && (
        <div className="flex min-w-0 max-w-full items-center">{children}</div>
      )}
    </div>
  );
}

function SettingsSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={onChange}
      className={`
        relative inline-flex h-[22px] w-[40px]
        shrink-0 items-center rounded-full
        transition-colors duration-200
        focus-visible:outline-2
        focus-visible:outline-offset-4
        focus-visible:outline-ring
        ${checked ? "bg-foreground" : "bg-muted-foreground/25"}
      `}
    >
      <span
        className={`
          absolute left-[3px] size-4
          rounded-full shadow-sm
          transition-transform duration-200
          ${
            checked
              ? "translate-x-[18px] bg-background"
              : "translate-x-0 bg-muted-foreground"
          }
        `}
      />
    </button>
  );
}

/* -------------------------------- */
/* Settings dialog                  */
/* -------------------------------- */

export function SettingsDialog({
  open,
  onOpenChange,
  initialTab,
  user,
  onOpenAuth,
  onLogout,
  onOpenPlans,
  onUpdateProfile,
  onSignOutAll,
  onExportData,
  onDeleteAccount,
}: SettingsDialogProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [signOutAllDialogOpen, setSignOutAllDialogOpen] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [cancelPlanDialogOpen, setCancelPlanDialogOpen] = useState(false);
  const [cancellingPlan, setCancellingPlan] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [fullName, setFullName] = useState(user?.name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFullName(user?.name ?? "");
  }, [user?.name, open]);

  async function resizeAvatarToDataUrl(file: File): Promise<string> {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Invalid image"));
        el.src = objectUrl;
      });

      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas unavailable");
      }

      const minDim = Math.min(img.width, img.height);
      const sx = (img.width - minDim) / 2;
      const sy = (img.height - minDim) / 2;
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

      const webp = canvas.toDataURL("image/webp", 0.85);
      if (webp.startsWith("data:image/webp")) {
        return webp;
      }
      return canvas.toDataURL("image/jpeg", 0.85);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async function handleAvatarFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user || !onUpdateProfile || savingAvatar) return;

    if (!file.type.startsWith("image/")) {
      toast({ message: "Please select an image file", state: "error" });
      return;
    }

    setSavingAvatar(true);
    setFeedback("");
    try {
      const dataUrl = await resizeAvatarToDataUrl(file);
      await onUpdateProfile({ avatarUrl: dataUrl });
      toast({ message: "Profile picture updated", state: "success" });
    } catch {
      setFeedback("Unable to update your profile picture. Please try again.");
      toast({ message: "Failed to update profile picture", state: "error" });
    } finally {
      setSavingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (!user || !onUpdateProfile || savingAvatar) return;
    setSavingAvatar(true);
    setFeedback("");
    try {
      await onUpdateProfile({ avatarUrl: null });
      toast({ message: "Profile picture removed", state: "success" });
    } catch {
      setFeedback("Unable to remove your profile picture. Please try again.");
      toast({ message: "Failed to remove profile picture", state: "error" });
    } finally {
      setSavingAvatar(false);
    }
  }

  async function handleSaveProfile() {
    if (!user || !onUpdateProfile || savingProfile) return;
    const trimmed = fullName.trim();
    if (trimmed === (user.name ?? "")) return;

    setSavingProfile(true);
    setFeedback("");
    try {
      await onUpdateProfile({ name: trimmed });
      toast({ message: "Profile updated", state: "success" });
    } catch {
      setFeedback("Unable to update your profile. Please try again.");
      toast({ message: "Failed to update profile", state: "error" });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCancelPlan() {
    if (!user || cancellingPlan) return;
    setCancellingPlan(true);
    setFeedback("");
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      if (!res.ok) {
        throw new Error("Failed to cancel plan");
      }
      const usageRes = await fetch("/api/usage", { cache: "no-store" });
      if (usageRes.ok) {
        const data = (await usageRes.json()) as { usage?: UsageStats };
        if (data.usage) setUsage(data.usage);
      }
      setCancelPlanDialogOpen(false);
      window.dispatchEvent(new Event("askalong:sessions-updated"));
      toast({ message: "Plan cancelled", state: "success" });
    } catch {
      setFeedback("Unable to cancel your plan. Please try again.");
      toast({ message: "Failed to cancel plan", state: "error" });
    } finally {
      setCancellingPlan(false);
    }
  }

  async function handleSignOutAllConfirm() {
    if (!onSignOutAll || signingOutAll) return;

    setSigningOutAll(true);
    setFeedback("");
    try {
      await onSignOutAll();
      setSignOutAllDialogOpen(false);
      onOpenChange(false);
      toast({ message: "Signed out of all sessions", state: "success" });
    } catch {
      setFeedback("Unable to sign out of all sessions. Please try again.");
      toast({ message: "Failed to sign out of all sessions", state: "error" });
    } finally {
      setSigningOutAll(false);
    }
  }

  async function handleExportDataClick() {
    if (!onExportData || exportingData) return;

    setExportingData(true);
    setFeedback("");
    try {
      await onExportData();
      toast({ message: "Data export downloaded", state: "success" });
    } catch {
      setFeedback("Unable to export your data. Please try again.");
      toast({ message: "Failed to export data", state: "error" });
    } finally {
      setExportingData(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmation !== "DELETE" || !onDeleteAccount || deletingAccount)
      return;

    setDeletingAccount(true);
    setDeleteError("");

    try {
      await onDeleteAccount();

      setDeleteDialogOpen(false);
      setDeleteConfirmation("");
      onOpenChange(false);
      toast({ message: "Account deleted", state: "success" });
    } catch {
      setDeleteError("Unable to delete your account. Please try again.");
    } finally {
      setDeletingAccount(false);
    }
  }
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab ?? "account");

  useEffect(() => {
    if (open && initialTab) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  const [search, setSearch] = useState("");

  const [theme, setTheme] = useState<ThemeOption>("dark");

  const [defaultModel, setDefaultModel] = useState("Auto");

  const [defaultResearch, setDefaultResearch] = useState(true);

  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [memories, setMemories] = useState<
    Array<{ id: string; category: string; content: string }>
  >([]);
  const [loadingMemories, setLoadingMemories] = useState(false);

  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(false);

  const [loggingOut, setLoggingOut] = useState(false);

  const [clearedIncognito, setClearedIncognito] = useState(false);

  const [feedback, setFeedback] = useState("");

  /* Load saved preferences */

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("askalong_theme");

      if (
        savedTheme === "dark" ||
        savedTheme === "light" ||
        savedTheme === "system"
      ) {
        setTheme(savedTheme);
        applyTheme(savedTheme);
      }

      const savedModel = localStorage.getItem("askalong_default_model");

      if (savedModel === "Auto" || savedModel === "Gemini Flash") {
        setDefaultModel(savedModel);
      }

      const savedResearch = localStorage.getItem("askalong_default_research");

      if (savedResearch === "true" || savedResearch === "false") {
        setDefaultResearch(savedResearch === "true");
      }

      const savedMemory = localStorage.getItem("askalong_memory_enabled");

      if (savedMemory === "true" || savedMemory === "false") {
        setMemoryEnabled(savedMemory === "true");
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadMemories() {
      setLoadingMemories(true);
      try {
        const res = await fetch("/api/memory", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          memories?: Array<{ id: string; category: string; content: string }>;
        };
        if (!cancelled) {
          setMemories(Array.isArray(data.memories) ? data.memories : []);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoadingMemories(false);
      }
    }

    void loadMemories();
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadUsage() {
      setLoadingUsage(true);
      try {
        const res = await fetch("/api/usage", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { usage?: UsageStats };
        if (!cancelled && data.usage) {
          setUsage(data.usage);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoadingUsage(false);
      }
    }

    void loadUsage();
    return () => {
      cancelled = true;
    };
  }, [open, user?.id]);

  /* Sync theme changes from external menus (e.g. sidebar account menu) */
  useEffect(() => {
    function handleExternalThemeChange() {
      try {
        const savedTheme = localStorage.getItem("askalong_theme");
        if (
          savedTheme === "dark" ||
          savedTheme === "light" ||
          savedTheme === "system"
        ) {
          setTheme(savedTheme);
          applyTheme(savedTheme);
        }
      } catch {
        // Ignore storage errors.
      }
    }
    window.addEventListener("askalong:theme-changed", handleExternalThemeChange);
    return () => {
      window.removeEventListener(
        "askalong:theme-changed",
        handleExternalThemeChange
      );
    };
  }, []);

  /* Follow system appearance changes */

  useEffect(() => {
    if (theme !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const handleChange = () => applyTheme("system");

    media.addEventListener("change", handleChange);

    return () => {
      media.removeEventListener("change", handleChange);
    };
  }, [theme]);

  /* Reset temporary feedback */

  useEffect(() => {
    if (!clearedIncognito) return;

    const timeout = window.setTimeout(() => {
      setClearedIncognito(false);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [clearedIncognito]);

  function handleThemeChange(nextTheme: ThemeOption) {
    setTheme(nextTheme);
    applyTheme(nextTheme);
    savePreference("askalong_theme", nextTheme);
    window.dispatchEvent(new Event("askalong:theme-changed"));
    toast({
      message: `Theme set to ${nextTheme.charAt(0).toUpperCase() + nextTheme.slice(1)}`,
      state: "success",
    });
  }

  function handleModelChange(nextModel: string) {
    setDefaultModel(nextModel);

    savePreference("askalong_default_model", nextModel);
    window.dispatchEvent(new Event("askalong:preferences-changed"));
    toast({ message: `Default model set to ${nextModel}`, state: "success" });
  }

  function handleResearchToggle() {
    const next = !defaultResearch;

    setDefaultResearch(next);

    savePreference("askalong_default_research", String(next));
    window.dispatchEvent(new Event("askalong:preferences-changed"));
    toast({
      message: next ? "Web research enabled by default" : "Web research disabled by default",
      state: "success",
    });
  }

  function handleMemoryToggle() {
    const next = !memoryEnabled;

    setMemoryEnabled(next);
    savePreference("askalong_memory_enabled", String(next));
    window.dispatchEvent(new Event("askalong:preferences-changed"));
    toast({
      message: next
        ? "Personalization memory enabled"
        : "Personalization memory paused",
      state: "success",
    });
  }

  async function handleDeleteMemory(id: string) {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    try {
      await fetch(`/api/memory?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      toast({ message: "Memory removed", state: "success" });
    } catch {
      toast({ message: "Unable to remove memory", state: "error" });
    }
  }

  async function handleClearAllMemories() {
    try {
      const res = await fetch("/api/memory", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      setMemories([]);
      toast({ message: "All memories cleared", state: "success" });
    } catch {
      toast({ message: "Unable to clear memories", state: "error" });
    }
  }

  function handleClearIncognito() {
    setFeedback("");

    try {
      sessionStorage.removeItem("askalong_incognito_session");
      window.dispatchEvent(new Event("askalong:incognito-cleared"));

      setClearedIncognito(true);
      toast({ message: "Incognito session cleared", state: "success" });
    } catch {
      setFeedback("Unable to clear local session data.");
      toast({ message: "Unable to clear local session data", state: "error" });
    }
  }

  async function handleSignOut() {
    if (loggingOut) return;

    setLoggingOut(true);
    setFeedback("");

    try {
      await onLogout();
      onOpenChange(false);
      toast({ message: "Signed out", state: "info" });
    } catch {
      setFeedback("Unable to sign out. Please try again.");
      toast({ message: "Unable to sign out", state: "error" });
    } finally {
      setLoggingOut(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSearch("");
      setFeedback("");
      setActiveTab("account");
    }

    onOpenChange(nextOpen);
  }

  function handleTabChange(tab: SettingsTab) {
    setActiveTab(tab);
    setFeedback("");
  }

  const filteredNavigation = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        `${item.label} ${item.keywords}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const actionButtonClass = `
    h-8 shrink-0 rounded-lg
    border-border bg-transparent
    px-3 text-xs font-medium
    shadow-none transition-colors
    hover:bg-accent
    dark:bg-transparent
    dark:hover:bg-accent
  `;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="
          flex h-[min(760px,90dvh)]
          w-[calc(100%-24px)]
          max-w-[1000px]!
          flex-col gap-0
          overflow-hidden rounded-2xl
          border border-border
          bg-background p-0
          text-foreground
          shadow-[0_24px_100px_rgba(0,0,0,0.35)]
          sm:flex-row
          [&>button]:right-4
          [&>button]:top-4
          [&>button]:z-30
          [&>button]:size-8
          [&>button]:rounded-full
          [&>button]:border
          [&>button]:border-border
          [&>button]:text-muted-foreground
          [&>button]:hover:bg-accent
          [&>button]:hover:text-foreground
        "
      >
        <DialogTitle className="sr-only">Settings</DialogTitle>

        <DialogDescription className="sr-only">
          Manage your AskAlong account, workspace, appearance and privacy
          preferences.
        </DialogDescription>

        {/* ============================ */}
        {/* Left settings navigation     */}
        {/* ============================ */}

        <aside
          className="
            flex w-full shrink-0 flex-col
            border-b border-border
            bg-sidebar
            sm:h-full sm:w-[240px]
            sm:border-b-0 sm:border-r
          "
        >
          {/* Search settings */}

          <div className="p-3">
            <div className="relative">
              <Search
                className="
                  pointer-events-none absolute
                  left-3 top-1/2 size-3.5
                  -translate-y-1/2
                  text-muted-foreground
                "
              />

              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search settings"
                placeholder="Search settings"
                className="
                  h-9 rounded-lg
                  border-border bg-card
                  pl-9 pr-3 text-xs
                  shadow-none
                  placeholder:text-muted-foreground
                  focus-visible:ring-1
                  dark:bg-card
                "
              />
            </div>
          </div>

          {/* Navigation groups */}

          <nav
            aria-label="Settings navigation"
            className="
              flex gap-2 overflow-x-auto
              px-2 pb-3
              sm:block sm:flex-1
              sm:space-y-6 sm:overflow-y-auto
              sm:pt-4
            "
          >
            {filteredNavigation.map((group) => (
              <div key={group.label} className="shrink-0 space-y-1">
                <p
                  className="
                    hidden px-2.5 pb-1
                    text-[11px] font-medium
                    text-muted-foreground
                    sm:block
                  "
                >
                  {group.label}
                </p>

                <div className="flex gap-1 sm:block sm:space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;

                    const active = activeTab === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => handleTabChange(item.id)}
                        className={`
                          flex h-9 w-full
                          shrink-0 items-center
                          gap-2.5 whitespace-nowrap
                          rounded-lg px-2.5
                          text-left text-[13px]
                          transition-colors duration-150
                          ${
                            active
                              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                          }
                        `}
                      >
                        <Icon className="size-4 shrink-0 stroke-[1.7]" />

                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {filteredNavigation.length === 0 && (
              <p className="px-3 py-4 text-xs text-muted-foreground">
                No matching settings.
              </p>
            )}
          </nav>

          {/* Sidebar footer */}

          <div className="hidden border-t border-border/60 p-4 sm:block">
            <div className="flex items-center gap-2">
              <BrandMark className="size-4 text-muted-foreground" />

              <span className="text-xs font-medium text-muted-foreground">
                AskAlong
              </span>
            </div>
          </div>
        </aside>

        {/* ============================ */}
        {/* Main settings content        */}
        {/* ============================ */}

        <main
          className="
            flex min-h-0 min-w-0
            flex-1 flex-col
            bg-background
          "
        >
          {/* Page heading */}

          <header className="shrink-0 px-5 pb-5 pt-6 sm:px-8 sm:pt-7">
            <h2 className="pr-10 text-[18px] font-semibold tracking-[-0.025em]">
              {tabTitles[activeTab]}
            </h2>
          </header>

          {/* Scrollable content */}

          <div
            key={activeTab}
            className="
              min-h-0 flex-1
              overflow-y-auto
              px-4 pb-8
              sm:px-7
            "
          >
            <div className="mx-auto max-w-[760px] space-y-8">
              {/* ======================== */}
              {/* Account                  */}
              {/* ======================== */}

              {activeTab === "account" && (
                <>
                  <SettingsSection title="Details">
                    <SettingsRow
                      title="Profile picture"
                      description={user ? "PNG, JPG, or WebP. Automatically cropped to square." : undefined}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="
                            flex size-9 shrink-0
                            items-center justify-center overflow-hidden
                            rounded-full border
                            border-border bg-accent
                            text-sm font-medium uppercase
                          "
                        >
                          {user?.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={user.avatar_url}
                              alt={user.name || user.email}
                              className="size-full object-cover"
                            />
                          ) : user ? (
                            (user.name || user.email).charAt(0)
                          ) : (
                            <User className="size-4 text-muted-foreground" />
                          )}
                        </div>

                        {user && onUpdateProfile && (
                          <>
                            <input
                              ref={avatarInputRef}
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              className="hidden"
                              onChange={(e) => void handleAvatarFileChange(e)}
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={savingAvatar}
                              onClick={() => avatarInputRef.current?.click()}
                              className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
                            >
                              {savingAvatar ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Upload className="size-3.5" />
                              )}
                              {user.avatar_url ? "Change" : "Upload"}
                            </Button>
                            {user.avatar_url && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={savingAvatar}
                                onClick={() => void handleRemoveAvatar()}
                                className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                              >
                                Remove
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </SettingsRow>

                    <SettingsRow title="Full name">
                      <div className="flex items-center gap-2">
                        <Input
                          aria-label="Full name"
                          value={fullName}
                          placeholder={user ? "Add your name" : "Not provided"}
                          readOnly={!user || !onUpdateProfile}
                          disabled={savingProfile}
                          onChange={(e) => setFullName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleSaveProfile();
                            }
                          }}
                          className="
                            h-8 w-[200px] max-w-full
                            rounded-lg border-border
                            bg-transparent text-xs
                            shadow-none
                            dark:bg-transparent
                          "
                        />
                        {user &&
                          onUpdateProfile &&
                          fullName.trim() !== (user.name ?? "") && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={savingProfile}
                              onClick={() => void handleSaveProfile()}
                              className="h-8 rounded-lg px-3 text-xs"
                            >
                              {savingProfile ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                "Save"
                              )}
                            </Button>
                          )}
                      </div>
                    </SettingsRow>

                    <SettingsRow title="Email">
                      <span
                        title={user?.email}
                        className="
                          max-w-[280px] break-all
                          text-right text-[13px]
                          text-muted-foreground
                        "
                      >
                        {user?.email || "Not signed in"}
                      </span>
                    </SettingsRow>

                    <SettingsRow title="Account status">
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span
                          className={`size-1.5 rounded-full ${
                            user ? "bg-emerald-500" : "bg-muted-foreground"
                          }`}
                        />

                        {user ? "Signed in" : "Guest"}
                      </span>
                    </SettingsRow>
                  </SettingsSection>

                  {/* Subscription */}

                  <SettingsSection title="Your subscription">
                    <SettingsRow
                      title="AskAlong plans"
                      description="Explore available plans and additional features."
                    >
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleTabChange("usage")}
                          className={actionButtonClass}
                        >
                          <BarChart3 className="size-3.5" />
                          Usage &amp; Billing
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!onOpenPlans}
                          onClick={() => {
                            if (!onOpenPlans) return;

                            onOpenChange(false);
                            onOpenPlans();
                          }}
                          className={actionButtonClass}
                        >
                          <CreditCard className="size-3.5" />
                          View plans
                        </Button>
                      </div>
                    </SettingsRow>
                  </SettingsSection>

                  {/* Security */}
                  <SettingsSection title="Security">
                    <SettingsRow
                      title={user ? "Sign out" : "Sign in"}
                      description={
                        user
                          ? `You are signed in as ${user.name || user.email}`
                          : "Sign in to access your account."
                      }
                    >
                      {user ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={loggingOut}
                          onClick={() => void handleSignOut()}
                          className={actionButtonClass}
                        >
                          {loggingOut && (
                            <Loader2 className="size-3.5 animate-spin" />
                          )}
                          {loggingOut ? "Signing out..." : "Sign out"}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            onOpenChange(false);
                            onOpenAuth();
                          }}
                          className="h-8 rounded-lg px-4 text-xs"
                        >
                          Sign in
                        </Button>
                      )}
                    </SettingsRow>

                    {user && (
                      <SettingsRow
                        title="Sign out of all sessions"
                        description="Devices or browsers where you are signed in"
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!onSignOutAll || loggingOut || signingOutAll}
                          onClick={() => setSignOutAllDialogOpen(true)}
                          className={actionButtonClass}
                        >
                          {signingOutAll && (
                            <Loader2 className="size-3.5 animate-spin" />
                          )}
                          Sign out all
                        </Button>
                      </SettingsRow>
                    )}
                  </SettingsSection>

                  {/* Data controls */}
                  {user && (
                    <SettingsSection title="Data controls">
                      <SettingsRow
                        title="Data export"
                        description="Request a copy of your personal data"
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!onExportData || exportingData}
                          onClick={() => void handleExportDataClick()}
                          className={actionButtonClass}
                        >
                          {exportingData && (
                            <Loader2 className="size-3.5 animate-spin" />
                          )}
                          {exportingData ? "Exporting..." : "Export"}
                        </Button>
                      </SettingsRow>

                      <SettingsRow
                        title="Delete account"
                        description="Permanently delete your account and data"
                      >
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={!onDeleteAccount}
                          onClick={() => setDeleteDialogOpen(true)}
                          className="
          h-8 shrink-0 rounded-lg
          bg-[#dc2626] px-3
          text-xs font-medium text-white
          transition-colors
          hover:bg-[#b91c1c]
          dark:bg-[#dc2626]
          dark:hover:bg-[#b91c1c]
        "
                        >
                          Delete
                        </Button>
                      </SettingsRow>
                    </SettingsSection>
                  )}
                </>
              )}

              {/* ======================== */}
              {/* Usage & Billing          */}
              {/* ======================== */}

              {activeTab === "usage" && (() => {
                const isPlus = usage?.plan === "plus";
                const promptsThisMonth = usage?.promptsThisMonth ?? 0;
                const monthlyLimit = usage?.monthlyPromptLimit ?? 5;
                const usagePercent = Math.min(
                  100,
                  Math.round((promptsThisMonth / Math.max(1, monthlyLimit)) * 100),
                );
                const remainingPrompts = Math.max(
                  0,
                  monthlyLimit - promptsThisMonth,
                );
                const planLabel = isPlus
                  ? "AskAlong Plus"
                  : user
                    ? "Free Plan"
                    : "Guest";
                const planPriceLabel = isPlus
                  ? usage?.planCurrency === "PKR"
                    ? "Rs 2,800 / month"
                    : "$9.99 / month"
                  : "$0 / month";
                const resetDate = usage?.planExpiresAt || usage?.billingCycleEnd;
                const invoices = usage?.invoices ?? [];

                return (
                  <>
                    <SettingsSection title="Current plan">
                      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-semibold tracking-[-0.015em]">
                              {planLabel}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                isPlus
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                  : "border-border bg-accent/60 text-foreground"
                              }`}
                            >
                              {isPlus ? "Active" : "Starter"}
                            </span>
                            <span className="text-xs font-medium text-muted-foreground">
                              {planPriceLabel}
                            </span>
                          </div>

                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {isPlus
                              ? `400 monthly prompts active. Quota resets on ${formatShortDate(resetDate)}.`
                              : user
                                ? "Includes 5 free starter prompts. Upgrade to Plus for 400 monthly prompts."
                                : "Includes 5 free guest prompts. Sign in and upgrade to Plus for 400 monthly prompts."}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {!user && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                onOpenChange(false);
                                onOpenAuth();
                              }}
                              className={actionButtonClass}
                            >
                              Sign in
                            </Button>
                          )}

                          {isPlus ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={cancellingPlan}
                              onClick={() => setCancelPlanDialogOpen(true)}
                              className="h-8 shrink-0 rounded-lg border-border/80 px-3 text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                            >
                              Cancel plan
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              disabled={!onOpenPlans}
                              onClick={() => {
                                if (!onOpenPlans) return;
                                onOpenChange(false);
                                onOpenPlans();
                              }}
                              className="h-8 shrink-0 gap-1.5 rounded-lg px-3 text-xs font-medium"
                            >
                              <Sparkles className="size-3.5" />
                              Upgrade to Plus
                              <ArrowUpRight className="size-3 opacity-80" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </SettingsSection>

                    <SettingsSection title="Usage">
                      <div className="px-4 py-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <p className="text-[13px] font-medium">
                              {isPlus ? "Monthly prompts" : "Free starter prompts"}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {loadingUsage
                                ? "Calculating usage..."
                                : isPlus
                                  ? `${remainingPrompts} prompts remaining this cycle`
                                  : `${remainingPrompts} of ${monthlyLimit} free prompts remaining`}
                            </p>
                          </div>

                          <div className="text-right tabular-nums">
                            <span className="text-[13px] font-semibold">
                              {promptsThisMonth}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {" "}
                              / {monthlyLimit}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            style={{ width: `${usagePercent}%` }}
                            className={`h-full rounded-full transition-all duration-500 ease-out ${
                              usagePercent >= 95
                                ? "bg-destructive"
                                : usagePercent >= 80
                                  ? "bg-amber-500"
                                  : "bg-foreground"
                            }`}
                          />
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {[
                            {
                              label: "Total prompts",
                              value: usage?.promptsTotal ?? 0,
                            },
                            {
                              label: "Conversations",
                              value: usage?.sessionsCount ?? 0,
                            },
                            {
                              label: "Web research",
                              value: usage?.researchSessionsCount ?? 0,
                            },
                            {
                              label: "Projects",
                              value: usage?.projectsCount ?? 0,
                            },
                          ].map((stat) => (
                            <div
                              key={stat.label}
                              className="rounded-lg border border-border/70 bg-background/50 px-3 py-2.5"
                            >
                              <p className="text-[11px] text-muted-foreground">
                                {stat.label}
                              </p>
                              <p className="mt-1 text-base font-semibold tabular-nums tracking-[-0.02em]">
                                {loadingUsage ? "—" : stat.value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <SettingsRow
                        title="Saved memories"
                        description="Personalization facts and preferences stored for your workspace."
                      >
                        <span className="text-xs font-medium tabular-nums text-muted-foreground">
                          {loadingUsage
                            ? "—"
                            : `${usage?.memoriesCount ?? memories.length} saved`}
                        </span>
                      </SettingsRow>
                    </SettingsSection>

                    <SettingsSection title="Billing">
                      <SettingsRow
                        title="Quota reset"
                        description={
                          isPlus && resetDate
                            ? `Your 400-prompt cycle resets on ${formatShortDate(resetDate)}.`
                            : "Upgrade to Plus for a 400-prompt monthly cycle."
                        }
                      >
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {isPlus && usage
                            ? `${formatShortDate(usage.billingCycleStart)} – ${formatShortDate(resetDate)}`
                            : "5 free prompts total"}
                        </span>
                      </SettingsRow>

                      <SettingsRow
                        title="Billing email"
                        description="Receipts and subscription updates are sent here."
                      >
                        <span className="max-w-[240px] truncate text-xs text-muted-foreground">
                          {user?.email || "Not signed in"}
                        </span>
                      </SettingsRow>

                      <SettingsRow
                        title="Payment method"
                        description={
                          isPlus
                            ? "Paid via Safepay (PKR / USD)."
                            : "No card required while on the Free plan."
                        }
                      >
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!onOpenPlans}
                          onClick={() => {
                            if (!onOpenPlans) return;
                            onOpenChange(false);
                            onOpenPlans();
                          }}
                          className={actionButtonClass}
                        >
                          <CreditCard className="size-3.5" />
                          {isPlus ? "Manage plan" : "View plans"}
                        </Button>
                      </SettingsRow>

                      <div className="px-4 py-3.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[13px] font-medium">Invoices</p>
                            <p className="text-xs text-muted-foreground">
                              Your Safepay billing statements and receipts.
                            </p>
                          </div>
                          {invoices.length === 0 && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Receipt className="size-3.5 opacity-70" />
                              No invoices yet
                            </span>
                          )}
                        </div>

                        {invoices.length > 0 && (
                          <div className="mt-3 divide-y divide-border/70 rounded-lg border border-border/70 bg-background/50">
                            {invoices.map((inv) => (
                              <div
                                key={inv.orderId}
                                className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium">
                                    AskAlong Plus · {inv.orderId}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {formatShortDate(inv.paidAt || inv.createdAt)}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2.5">
                                  <span className="font-medium tabular-nums">
                                    {inv.amountFormatted}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                                      inv.status === "paid"
                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                        : inv.status === "failed"
                                          ? "bg-destructive/15 text-destructive"
                                          : "bg-muted text-muted-foreground"
                                    }`}
                                  >
                                    {inv.status}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </SettingsSection>
                  </>
                );
              })()}

              {/* ======================== */}
              {/* Preferences              */}
              {/* ======================== */}

              {activeTab === "preferences" && (
                <>
                  <SettingsSection title="General">
                    <SettingsRow
                      title="Default model"
                      description="Choose the model used when starting a new session."
                    >
                      <div className="relative">
                        <select
                          aria-label="Default model"
                          value={defaultModel}
                          onChange={(e) => handleModelChange(e.target.value)}
                          className="
                            h-8 w-[150px]
                            cursor-pointer
                            appearance-none
                            rounded-lg border
                            border-border
                            bg-card pl-3 pr-8
                            text-xs text-foreground
                            outline-none
                            transition-colors
                            hover:bg-accent
                            focus-visible:ring-1
                            focus-visible:ring-ring
                          "
                        >
                          <option value="Auto">Auto</option>

                          <option value="Gemini Flash">Gemini Flash</option>
                        </select>

                        <ChevronDown
                          className="
                            pointer-events-none
                            absolute right-2.5 top-1/2
                            size-3.5 -translate-y-1/2
                            text-muted-foreground
                          "
                        />
                      </div>
                    </SettingsRow>
                  </SettingsSection>

                  <SettingsSection title="Research">
                    <SettingsRow
                      title="Web research"
                      description="Enable real-time web research by default in new sessions."
                    >
                      <SettingsSwitch
                        label="Default web research"
                        checked={defaultResearch}
                        onChange={handleResearchToggle}
                      />
                    </SettingsRow>
                  </SettingsSection>

                  <SettingsSection title="Personalization & memory">
                    <SettingsRow
                      title="Remember my details & style"
                      description="Save your skills, preferences, and how you like to communicate across chats."
                    >
                      <SettingsSwitch
                        label="Personalization memory"
                        checked={memoryEnabled}
                        onChange={handleMemoryToggle}
                      />
                    </SettingsRow>

                    <div className="px-3.5 py-3.5">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <Brain className="size-3.5" />
                          <span>Saved memories ({memories.length})</span>
                        </div>

                        {memories.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleClearAllMemories()}
                            className="text-[11px] text-muted-foreground transition-colors hover:text-destructive"
                          >
                            Clear all
                          </button>
                        )}
                      </div>

                      {loadingMemories ? (
                        <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Loading memories...</span>
                        </div>
                      ) : memories.length === 0 ? (
                        <p className="text-xs leading-relaxed text-muted-foreground/75">
                          No memories saved yet. As you chat, AskAlong learns your
                          niche, goals, and preferred style.
                        </p>
                      ) : (
                        <div className="flex max-h-[180px] flex-col gap-1.5 overflow-y-auto pr-1">
                          {memories.map((item) => (
                            <div
                              key={item.id}
                              className="group flex items-start justify-between gap-2 rounded-lg border border-border/60 bg-background/50 px-2.5 py-2 text-xs"
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <span className="inline-block rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                  {item.category}
                                </span>
                                <p className="leading-relaxed text-foreground/90">
                                  {item.content}
                                </p>
                              </div>

                              <button
                                type="button"
                                aria-label="Delete memory"
                                onClick={() => void handleDeleteMemory(item.id)}
                                className="mt-0.5 shrink-0 rounded-md p-1 text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </SettingsSection>
                </>
              )}

              {/* ======================== */}
              {/* Appearance               */}
              {/* ======================== */}

              {activeTab === "appearance" && (
                <>
                  <SettingsSection title="Theme">
                    <div className="px-4 py-4">
                      <p className="text-[13px] font-medium">Color theme</p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Choose how AskAlong looks on your device.
                      </p>

                      <div className="mt-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
                        {(
                          [
                            {
                              id: "dark",
                              label: "Dark",
                              icon: Moon,
                            },
                            {
                              id: "light",
                              label: "Light",
                              icon: Sun,
                            },
                            {
                              id: "system",
                              label: "System",
                              icon: Monitor,
                            },
                          ] as const
                        ).map(({ id, label, icon: Icon }) => {
                          const active = theme === id;

                          return (
                            <button
                              key={id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleThemeChange(id)}
                              className={`
                                  overflow-hidden
                                  rounded-xl border
                                  text-left
                                  transition-colors
                                  ${
                                    active
                                      ? "border-foreground/60"
                                      : "border-border hover:border-muted-foreground/60"
                                  }
                                `}
                            >
                              {/* Theme miniature */}

                              <div
                                className={`
                                    relative h-[90px]
                                    overflow-hidden
                                    border-b border-border
                                    p-3
                                    ${
                                      id === "light"
                                        ? "bg-[#f5f5f5]"
                                        : id === "system"
                                          ? "bg-linear-to-r from-[#141414] from-50% to-[#f5f5f5] to-50%"
                                          : "bg-[#141414]"
                                    }
                                  `}
                              >
                                <div
                                  className={`
                                      flex h-[85px]
                                      overflow-hidden
                                      rounded-md border
                                      ${
                                        id === "light"
                                          ? "border-black/10 bg-white"
                                          : "border-white/10 bg-[#202020]"
                                      }
                                    `}
                                >
                                  <div
                                    className={`
                                        w-[28%] shrink-0
                                        space-y-2 border-r
                                        p-2
                                        ${
                                          id === "light"
                                            ? "border-black/10 bg-[#eeeeee]"
                                            : "border-white/10 bg-[#171717]"
                                        }
                                      `}
                                  >
                                    <div
                                      className={`h-1 rounded-full ${
                                        id === "light"
                                          ? "bg-black/20"
                                          : "bg-white/20"
                                      }`}
                                    />

                                    <div
                                      className={`h-1 w-3/4 rounded-full ${
                                        id === "light"
                                          ? "bg-black/10"
                                          : "bg-white/10"
                                      }`}
                                    />
                                  </div>

                                  <div className="flex-1 space-y-2 p-2">
                                    <div
                                      className={`h-1.5 w-3/4 rounded-full ${
                                        id === "light"
                                          ? "bg-black/20"
                                          : "bg-white/20"
                                      }`}
                                    />

                                    <div
                                      className={`h-8 rounded-md border ${
                                        id === "light"
                                          ? "border-black/10 bg-[#f5f5f5]"
                                          : "border-white/10 bg-[#292929]"
                                      }`}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div
                                className={`
                                    flex items-center
                                    justify-between
                                    gap-2 px-3 py-3
                                    ${active ? "bg-accent" : "bg-card"}
                                  `}
                              >
                                <div className="flex items-center gap-2">
                                  <Icon className="size-3.5 text-muted-foreground" />

                                  <span className="text-xs font-medium">
                                    {label}
                                  </span>
                                </div>

                                {active && <Check className="size-3.5" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </SettingsSection>
                </>
              )}

              {/* ======================== */}
              {/* Privacy                  */}
              {/* ======================== */}

              {activeTab === "privacy" && (
                <>
                  <SettingsSection title="Data controls">
                    <SettingsRow
                      title="Incognito session"
                      description="Clear temporary incognito session data stored on this device."
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleClearIncognito}
                        className={actionButtonClass}
                      >
                        {clearedIncognito ? (
                          <>
                            <Check className="size-3.5 text-emerald-500" />
                            Cleared
                          </>
                        ) : (
                          <>
                            <Trash2 className="size-3.5" />
                            Clear
                          </>
                        )}
                      </Button>
                    </SettingsRow>
                  </SettingsSection>
                </>
              )}

              {feedback && (
                <p
                  role="alert"
                  className="
                    rounded-lg border
                    border-destructive/20
                    bg-destructive/5
                    px-4 py-3 text-xs
                    text-destructive
                  "
                >
                  {feedback}
                </p>
              )}
            </div>
          </div>
        </main>

        <Dialog
          open={cancelPlanDialogOpen}
          onOpenChange={(nextOpen) => {
            if (cancellingPlan) return;
            setCancelPlanDialogOpen(nextOpen);
          }}
        >
          <DialogContent
            className="
              max-w-[400px]!
              gap-0 rounded-2xl
              border-border bg-background p-6
            "
          >
            <div
              className="
                mb-4 flex size-11 items-center
                justify-center rounded-xl
                border border-destructive/25
                bg-destructive/10 text-destructive
              "
            >
              <CreditCard className="size-5" />
            </div>

            <DialogTitle className="text-lg font-semibold">
              Cancel AskAlong Plus?
            </DialogTitle>

            <DialogDescription className="mt-2 text-[13px] leading-relaxed">
              Your account will return to the Free plan (5 lifetime prompts) and
              your 400 monthly prompts will be deactivated. You can re-subscribe
              anytime.
            </DialogDescription>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={cancellingPlan}
                onClick={() => setCancelPlanDialogOpen(false)}
                className="rounded-lg"
              >
                Keep Plus
              </Button>

              <Button
                variant="destructive"
                disabled={cancellingPlan}
                onClick={() => void handleCancelPlan()}
                className="gap-2 rounded-lg"
              >
                {cancellingPlan && <Loader2 className="size-4 animate-spin" />}
                {cancellingPlan ? "Cancelling..." : "Cancel plan"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={signOutAllDialogOpen}
          onOpenChange={(nextOpen) => {
            if (signingOutAll) return;
            setSignOutAllDialogOpen(nextOpen);
          }}
        >
          <DialogContent
            className="
              max-w-[400px]!
              gap-0 rounded-2xl
              border-border bg-background p-6
            "
          >
            <div
              className="
                mb-4 flex size-11 items-center
                justify-center rounded-xl
                border border-border
                bg-accent text-foreground
              "
            >
              <LogOut className="size-5" />
            </div>

            <DialogTitle className="text-lg font-semibold">
              Sign out of all sessions?
            </DialogTitle>

            <DialogDescription className="mt-2 text-[13px] leading-relaxed">
              This will end your active sessions across all devices and browsers,
              including this one.
            </DialogDescription>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={signingOutAll}
                onClick={() => setSignOutAllDialogOpen(false)}
                className="rounded-lg"
              >
                Cancel
              </Button>

              <Button
                disabled={signingOutAll || !onSignOutAll}
                onClick={() => void handleSignOutAllConfirm()}
                className="gap-2 rounded-lg"
              >
                {signingOutAll && <Loader2 className="size-4 animate-spin" />}
                {signingOutAll ? "Signing out..." : "Sign out all"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={deleteDialogOpen}
          onOpenChange={(nextOpen) => {
            if (deletingAccount) return;

            setDeleteDialogOpen(nextOpen);

            if (!nextOpen) {
              setDeleteConfirmation("");
              setDeleteError("");
            }
          }}
        >
          <DialogContent
            className="
      max-w-[420px]!
      gap-0 rounded-2xl
      border-border bg-background p-6
    "
          >
            <div
              className="
        mb-4 flex size-11 items-center
        justify-center rounded-xl
        border border-red-500/15
        bg-red-500/10 text-red-400
      "
            >
              <Trash2 className="size-5" />
            </div>

            <DialogTitle className="text-lg font-semibold">
              Delete your account?
            </DialogTitle>

            <DialogDescription className="mt-2 text-[13px] leading-relaxed">
              This will permanently delete your account, conversations, projects
              and associated data. This action cannot be undone.
            </DialogDescription>

            <div className="mt-5 space-y-2">
              <p className="text-xs text-muted-foreground">
                Type <strong className="text-foreground">DELETE</strong> to
                confirm.
              </p>

              <Input
                aria-label="Type DELETE to confirm"
                placeholder="DELETE"
                value={deleteConfirmation}
                disabled={deletingAccount}
                onChange={(e) => {
                  setDeleteConfirmation(e.target.value);
                  setDeleteError("");
                }}
                className="h-10 rounded-lg"
              />
            </div>

            {deleteError && (
              <p role="alert" className="mt-3 text-xs text-red-400">
                {deleteError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={deletingAccount}
                onClick={() => setDeleteDialogOpen(false)}
                className="rounded-lg"
              >
                Cancel
              </Button>

              <Button
                variant="destructive"
                disabled={
                  deleteConfirmation !== "DELETE" ||
                  deletingAccount ||
                  !onDeleteAccount
                }
                onClick={() => void handleDeleteAccount()}
                className="gap-2 rounded-lg"
              >
                {deletingAccount && <Loader2 className="size-4 animate-spin" />}

                {deletingAccount ? "Deleting..." : "Delete account"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
