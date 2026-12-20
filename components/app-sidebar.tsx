"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

import {
  Plus,
  Search,
  PanelLeft,
  CircleUserRound,
  FolderPlus,
  Folder,
  FolderOpen,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Trash2,
  LogOut,
  ChevronRight,
  FolderInput,
  Loader2,
  Settings,
  X,
  CornerDownRight,
  Sparkles,
  ArrowUpCircle,
  Moon,
  Sun,
  Monitor,
  HelpCircle,
  Download,
  Check,
  Keyboard,
  Shield,
  Mail,
} from "lucide-react";
import { PricingDialog } from "@/components/pricing-dialog";
import { SettingsDialog, type SettingsTab } from "@/components/settings-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  AuthDialog,
  type EmailAuthPayload,
  type EmailAuthResult,
} from "@/components/auth-dialog";
import { BrandLogo } from "@/components/brand-logo";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  auth_provider: string;
}

interface ProjectItem {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

interface SessionItem {
  id: string;
  project_id: string | null;
  title: string;
  model: string;
  research: boolean;
  prompts?: string[];
  created_at: string;
  updated_at: string;
}

function getPromptMatchSnippet(prompt: string, query: string): string {
  const clean = prompt.replace(/\s+/g, " ").trim();
  if (clean.length <= 72) return clean;

  const idx = clean.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return `${clean.slice(0, 69)}...`;

  const start = Math.max(0, idx - 22);
  const end = Math.min(clean.length, start + 72);
  const prefix = start > 0 ? "..." : "";
  const suffix = end < clean.length ? "..." : "";
  return `${prefix}${clean.slice(start, end)}${suffix}`;
}

function renderHighlightedText(text: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return text;

  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + trimmed.length);
  const after = text.slice(idx + trimmed.length);

  return (
    <>
      {before}
      <mark className="rounded-[3px] bg-foreground/12 px-0.5 font-medium text-foreground">
        {match}
      </mark>
      {after}
    </>
  );
}

const collapsedButtonClass = `
  mx-auto flex size-9! shrink-0
  items-center justify-center
  gap-0 rounded-lg p-0!
  text-muted-foreground
  transition-colors duration-150
  hover:bg-sidebar-accent
  hover:text-sidebar-foreground
  [&>svg]:size-[18px]!
  [&>svg]:shrink-0
`;

type ThemeOption = "dark" | "light" | "system";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function IncognitoIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 11h18" />
      <path d="M5 11l2-5.5A1.5 1.5 0 0 1 8.4 4.5h7.2A1.5 1.5 0 0 1 17 5.5L19 11" />
      <circle cx="8" cy="16" r="2.75" />
      <circle cx="16" cy="16" r="2.75" />
      <path d="M10.75 16h2.5" />
    </svg>
  );
}

function applySidebarTheme(nextTheme: ThemeOption) {
  const root = document.documentElement;
  if (nextTheme === "system") {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.classList.toggle("dark", prefersDark);
    return;
  }
  root.classList.toggle("dark", nextTheme === "dark");
}

function AppSidebarInner() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("account");
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeSessionId = searchParams.get("session");
  const incognito = searchParams.get("incognito") === "1";

  const [pricingOpen, setPricingOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [theme, setTheme] = useState<ThemeOption>("dark");
  const [systemIsDark, setSystemIsDark] = useState(true);

  const { toggleSidebar, state, isMobile, setOpenMobile } = useSidebar();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [creatingProjectPending, setCreatingProjectPending] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState<
    Record<string, boolean>
  >({});

  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");

  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(
    null,
  );
  const [renameProjectValue, setRenameProjectValue] = useState("");

  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(
    null,
  );
  const [renameSessionValue, setRenameSessionValue] = useState("");

  const collapsed = state === "collapsed" && !isMobile;

  const fetchWorkspace = useCallback(async () => {
    try {
      const [meRes, projRes, sessRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/sessions", { cache: "no-store" }),
      ]);

      if (meRes.ok) {
        const meData = (await meRes.json()) as { user: AuthUser | null };
        setUser(meData.user);
      }
      if (projRes.ok) {
        const projData = (await projRes.json()) as { projects: ProjectItem[] };
        setProjects(projData.projects ?? []);
      }
      if (sessRes.ok) {
        const sessData = (await sessRes.json()) as { sessions: SessionItem[] };
        setSessions(sessData.sessions ?? []);
      }
    } catch (error) {
      console.error("Failed to load workspace:", error);
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    void fetchWorkspace();

    function handleRefresh() {
      void fetchWorkspace();
    }

    window.addEventListener("askalong:sessions-updated", handleRefresh);
    return () => {
      window.removeEventListener("askalong:sessions-updated", handleRefresh);
    };
  }, [fetchWorkspace]);

  const handleToggleIncognito = useCallback(() => {
    try {
      sessionStorage.removeItem("askalong_incognito_session");
    } catch {
      // ignore
    }
    if (incognito) {
      router.replace("/");
    } else {
      router.replace("/?incognito=1");
    }
  }, [incognito, router]);

  useEffect(() => {
    function syncThemeFromStorage() {
      try {
        const savedTheme = localStorage.getItem("askalong_theme");
        if (
          savedTheme === "dark" ||
          savedTheme === "light" ||
          savedTheme === "system"
        ) {
          setTheme(savedTheme);
          applySidebarTheme(savedTheme);
        }
      } catch {
        // ignore
      }
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemIsDark(media.matches);
    syncThemeFromStorage();

    function handleSystemChange(e: MediaQueryListEvent) {
      setSystemIsDark(e.matches);
    }

    media.addEventListener("change", handleSystemChange);
    window.addEventListener("askalong:theme-changed", syncThemeFromStorage);
    return () => {
      media.removeEventListener("change", handleSystemChange);
      window.removeEventListener("askalong:theme-changed", syncThemeFromStorage);
    };
  }, []);

  useEffect(() => {
    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  useEffect(() => {
    function handleGlobalShortcuts(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === ",") {
        e.preventDefault();
        setSettingsTab("account");
        setSettingsOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === "i") {
        e.preventDefault();
        handleToggleIncognito();
      }
    }
    window.addEventListener("keydown", handleGlobalShortcuts);
    return () => window.removeEventListener("keydown", handleGlobalShortcuts);
  }, [handleToggleIncognito]);

  function handleThemeSelect(nextTheme: ThemeOption) {
    setTheme(nextTheme);
    applySidebarTheme(nextTheme);
    try {
      localStorage.setItem("askalong_theme", nextTheme);
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event("askalong:theme-changed"));
  }

  async function handleInstallApp() {
    if (deferredInstallPrompt) {
      try {
        await deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        setDeferredInstallPrompt(null);
        return;
      } catch {
        // fallback to guide dialog
      }
    }
    setInstallOpen(true);
  }

  useEffect(() => {
    function openSettings() {
      setSettingsOpen(true);
    }
    function openPlans() {
      setPricingOpen(true);
    }
    function openAuth() {
      setAuthOpen(true);
    }

    window.addEventListener("askalong:open-settings", openSettings);
    window.addEventListener("askalong:open-plans", openPlans);
    window.addEventListener("askalong:open-auth", openAuth);
    return () => {
      window.removeEventListener("askalong:open-settings", openSettings);
      window.removeEventListener("askalong:open-plans", openPlans);
      window.removeEventListener("askalong:open-auth", openAuth);
    };
  }, []);

  function handleNewSession(projectId?: string | null) {
    if (projectId) {
      router.push(`/?project=${projectId}`);
    } else {
      router.push("/");
    }

    window.dispatchEvent(new Event("askalong:new-chat"));

    setSearchOpen(false);
    setSearchQuery("");

    if (isMobile) {
      setOpenMobile(false);
    }
  }

  function handleSelectSession(sessionId: string) {
    router.push(`/?session=${sessionId}`);
    if (isMobile) {
      setOpenMobile(false);
    }
  }

  function handleSearch() {
    if (collapsed) {
      toggleSidebar();
      setSearchOpen(true);
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return;
    }

    setSearchOpen((previous) => {
      const next = !previous;
      if (!next) {
        setSearchQuery("");
      } else {
        window.setTimeout(() => {
          searchInputRef.current?.focus();
        }, 60);
      }
      return next;
    });
  }

  async function handleEmailSignIn(
    payload: EmailAuthPayload,
  ): Promise<EmailAuthResult> {
    const res = await fetch("/api/auth/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as {
      user?: AuthUser;
      needsSignup?: boolean;
      needsPassword?: boolean;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(data.error || "Unable to sign in.");
    }

    if (data.needsSignup) {
      return { needsSignup: true };
    }

    if (data.needsPassword) {
      return { needsPassword: true };
    }

    if (!data.user) {
      throw new Error("Unable to sign in.");
    }

    setUser(data.user);
    await fetchWorkspace();
    return { signedIn: true };
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      await fetchWorkspace();
      router.push("/");
      window.dispatchEvent(new Event("askalong:new-chat"));
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleUpdateProfile(updates: {
    name?: string;
    avatarUrl?: string | null;
  }) {
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!res.ok) {
      throw new Error("Failed to update profile");
    }
    const data = (await res.json()) as { user: AuthUser };
    setUser(data.user);
  }

  async function handleSignOutAll() {
    const res = await fetch("/api/auth/logout-all", { method: "POST" });
    if (!res.ok) {
      throw new Error("Failed to sign out of all sessions");
    }
    setUser(null);
    await fetchWorkspace();
    router.push("/");
    window.dispatchEvent(new Event("askalong:new-chat"));
  }

  async function handleExportData() {
    const res = await fetch("/api/account/export", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Failed to export data");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `askalong-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAccount() {
    const res = await fetch("/api/auth/me", { method: "DELETE" });
    if (!res.ok) {
      throw new Error("Failed to delete account");
    }
    setUser(null);
    await fetchWorkspace();
    router.push("/");
    window.dispatchEvent(new Event("askalong:new-chat"));
  }

  async function handleCreateProject() {
    const name = newProjectName.trim();
    if (!name || creatingProjectPending) {
      setCreatingProject(false);
      setNewProjectName("");
      return;
    }

    setCreatingProjectPending(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (res.ok) {
        const data = (await res.json()) as { project: ProjectItem };
        setExpandedProjects((prev) => ({ ...prev, [data.project.id]: true }));
        await fetchWorkspace();
      }
    } finally {
      setCreatingProjectPending(false);
      setCreatingProject(false);
      setNewProjectName("");
    }
  }

  async function handleRenameProject(id: string) {
    const name = renameProjectValue.trim();
    setRenamingProjectId(null);
    setRenameProjectValue("");
    if (!name) return;

    setBusyProjectId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (res.ok) {
        await fetchWorkspace();
      }
    } finally {
      setBusyProjectId(null);
    }
  }

  async function handleDeleteProject(id: string) {
    setBusyProjectId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        await fetchWorkspace();
      }
    } finally {
      setBusyProjectId(null);
    }
  }

  async function handleRenameSession(id: string) {
    const title = renameSessionValue.trim();
    setRenamingSessionId(null);
    setRenameSessionValue("");
    if (!title) return;

    setBusySessionId(id);
    try {
      const res = await fetch(`/api/sessions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });

      if (res.ok) {
        await fetchWorkspace();
      }
    } finally {
      setBusySessionId(null);
    }
  }

  async function handleMoveSession(
    sessionId: string,
    projectId: string | null,
  ) {
    setBusySessionId(sessionId);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });

      if (res.ok) {
        if (projectId) {
          setExpandedProjects((prev) => ({ ...prev, [projectId]: true }));
        }
        await fetchWorkspace();
      }
    } finally {
      setBusySessionId(null);
    }
  }

  async function handleDeleteSession(id: string) {
    setBusySessionId(id);
    try {
      const res = await fetch(`/api/sessions/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        if (activeSessionId === id) {
          router.push("/");
          window.dispatchEvent(new Event("askalong:new-chat"));
        }
        await fetchWorkspace();
      }
    } finally {
      setBusySessionId(null);
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleSessions = normalizedQuery
    ? sessions.filter((s) => {
        if (s.title.toLowerCase().includes(normalizedQuery)) return true;
        return (s.prompts ?? []).some((p) =>
          p.toLowerCase().includes(normalizedQuery),
        );
      })
    : sessions.filter((s) => s.project_id === null);

  const recentPromptItems = sessions
    .flatMap((s) =>
      (s.prompts ?? []).slice(-1).map((promptText) => ({
        sessionId: s.id,
        sessionTitle: s.title,
        prompt: promptText,
      })),
    )
    .slice(0, 4);

  function renderSessionRow(session: SessionItem, nested = false) {
    const isActive = activeSessionId === session.id;
    const isRenaming = renamingSessionId === session.id;
    const matchedPrompt = normalizedQuery
      ? (session.prompts ?? []).find((p) =>
          p.toLowerCase().includes(normalizedQuery),
        )
      : undefined;

    if (isRenaming) {
      return (
        <div
          key={session.id}
          className={`py-1 ${nested ? "pl-5 pr-1" : "px-1"}`}
        >
          <Input
            autoFocus
            value={renameSessionValue}
            onChange={(e) => setRenameSessionValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                void handleRenameSession(session.id);
              } else if (e.key === "Escape") {
                setRenamingSessionId(null);
                setRenameSessionValue("");
              }
            }}
            onBlur={() => void handleRenameSession(session.id)}
            className="h-7 rounded-md border-sidebar-border bg-sidebar-accent/40 px-2 text-xs shadow-none"
          />
        </div>
      );
    }

    const isBusy = busySessionId === session.id;

    return (
      <div
        key={session.id}
        className={`group/item relative flex items-center rounded-md transition-opacity duration-150 ${
          nested ? "pl-4" : ""
        } ${isBusy ? "pointer-events-none opacity-60" : ""}`}
      >
        <button
          type="button"
          onClick={() => handleSelectSession(session.id)}
          className={`
            flex min-w-0 flex-1 gap-2.5 rounded-lg px-2.5 pr-8
            text-left text-[13px] transition-all duration-150
            ${matchedPrompt ? "min-h-8 items-start py-1.5" : "h-8 items-center"}
            ${
              isActive
                ? "bg-sidebar-accent/90 font-medium text-sidebar-accent-foreground shadow-2xs"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/55 hover:text-sidebar-foreground"
            }
          `}
        >
          <MessageSquare
            className={`size-3.5 shrink-0 stroke-[1.6] ${
              matchedPrompt ? "mt-0.5" : ""
            } ${
              isActive ? "text-sidebar-foreground" : "text-muted-foreground/70"
            }`}
          />
          <div className="min-w-0 flex-1">
            <span className="block truncate">
              {normalizedQuery
                ? renderHighlightedText(session.title, normalizedQuery)
                : session.title}
            </span>
            {matchedPrompt && (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] font-normal leading-snug text-muted-foreground">
                <CornerDownRight className="size-2.5 shrink-0 opacity-70" />
                <span className="truncate">
                  {renderHighlightedText(
                    getPromptMatchSnippet(matchedPrompt, normalizedQuery),
                    normalizedQuery,
                  )}
                </span>
              </span>
            )}
          </div>
        </button>

        {isBusy ? (
          <div className="absolute right-2 flex size-5 items-center justify-center text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
          </div>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Session options"
                  className="
                  absolute right-1 size-6 rounded-md
                  text-muted-foreground opacity-0
                  transition-opacity
                  group-hover/item:opacity-100
                  data-popup-open:opacity-100
                  hover:bg-sidebar-accent hover:text-sidebar-foreground
                "
                />
              }
            >
              <MoreHorizontal className="size-3.5" />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => {
                  setRenamingSessionId(session.id);
                  setRenameSessionValue(session.title);
                }}
              >
                <Pencil className="size-3.5" />
                Rename
              </DropdownMenuItem>

              {(projects.length > 0 || session.project_id !== null) && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <FolderInput className="size-3.5" />
                    Move to project
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-40">
                    {session.project_id !== null && (
                      <DropdownMenuItem
                        onClick={() => void handleMoveSession(session.id, null)}
                      >
                        No project
                      </DropdownMenuItem>
                    )}
                    {projects.map((project) => (
                      <DropdownMenuItem
                        key={project.id}
                        disabled={session.project_id === project.id}
                        onClick={() =>
                          void handleMoveSession(session.id, project.id)
                        }
                      >
                        <Folder className="size-3.5" />
                        <span className="truncate">{project.name}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}

              <DropdownMenuSeparator />

              <DropdownMenuItem
                variant="destructive"
                onClick={() => void handleDeleteSession(session.id)}
              >
                <Trash2 className="size-3.5" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    );
  }

  return (
    <TooltipProvider>
      <Sidebar collapsible="icon" className="border-r border-sidebar-border">
        {/* Sidebar header */}
        <SidebarHeader
          className={`
            gap-0 pb-2.5 pt-3
            ${collapsed ? "items-center px-0" : "px-3.5"}
          `}
        >
          {/* Brand and controls */}
          <div
            className={`
              flex h-9 w-full items-center gap-2
              ${collapsed ? "justify-center" : "justify-between pl-1"}
            `}
          >
            {!collapsed ? (
              <>
                {/* Brand */}
                <button
                  onClick={() => handleNewSession()}
                  className="
                    flex items-center
                    text-sidebar-foreground
                    transition-opacity duration-200
                    hover:opacity-75
                  "
                >
                  <BrandLogo
                    markClassName="size-[22px]"
                    textClassName="text-[20px] tracking-[-0.06em]"
                  />
                </button>

                <div className="flex items-center gap-0.5">
                  {/* Search sessions */}
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={handleSearch}
                          aria-label="Search sessions"
                          aria-pressed={searchOpen}
                          className={`
                            size-8 rounded-lg transition-colors
                            ${
                              searchOpen
                                ? "bg-sidebar-accent text-sidebar-foreground"
                                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                            }
                          `}
                        />
                      }
                    >
                      <Search className="size-[15px] stroke-[1.6]" />
                    </TooltipTrigger>

                    <TooltipContent side="bottom">
                      Search sessions (⌘K)
                    </TooltipContent>
                  </Tooltip>

                  {/* Collapse sidebar */}
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={toggleSidebar}
                          aria-label="Collapse sidebar"
                          className="
                            size-8 rounded-md
                            text-muted-foreground
                            hover:bg-sidebar-accent
                            hover:text-sidebar-foreground
                          "
                        />
                      }
                    >
                      <PanelLeft className="size-[15px] stroke-[1.6]" />
                    </TooltipTrigger>

                    <TooltipContent side="bottom">
                      Collapse sidebar
                    </TooltipContent>
                  </Tooltip>
                </div>
              </>
            ) : (
              /* Expand sidebar */
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={toggleSidebar}
                      aria-label="Expand sidebar"
                      className={collapsedButtonClass}
                    />
                  }
                >
                  <PanelLeft className="size-[18px] stroke-[1.6]" />
                </TooltipTrigger>

                <TooltipContent side="right">Expand sidebar</TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Main navigation */}
          <SidebarMenu
            className={`
              w-full gap-1
              ${collapsed ? "mt-4 items-center" : "mt-5"}
            `}
          >
            {/* New session */}
            <SidebarMenuItem
              className={collapsed ? "flex w-full justify-center" : ""}
            >
              <SidebarMenuButton
                tooltip="New session"
                aria-label="New session"
                onClick={() => handleNewSession()}
                className={
                  collapsed
                    ? collapsedButtonClass
                    : `
                      h-9 gap-2.5 rounded-xl border border-sidebar-border/80
                      bg-background/60 px-3
                      text-[13px] font-medium
                      text-sidebar-foreground shadow-2xs
                      transition-all duration-150
                      hover:border-sidebar-border
                      hover:bg-sidebar-accent
                      hover:text-sidebar-accent-foreground
                    `
                }
              >
                <Plus
                  className={
                    collapsed
                      ? "size-[18px]! stroke-[1.6]"
                      : "size-[17px] stroke-[1.6]"
                  }
                />

                {!collapsed && <span>New session</span>}
              </SidebarMenuButton>
            </SidebarMenuItem>

            {/* Collapsed search */}
            {collapsed && (
              <SidebarMenuItem className="flex w-full justify-center">
                <SidebarMenuButton
                  tooltip="Search sessions"
                  aria-label="Search sessions"
                  onClick={handleSearch}
                  className={collapsedButtonClass}
                >
                  <Search className="size-[18px]! stroke-[1.6]" />
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
          </SidebarMenu>

          {/* Search field */}
          <AnimatePresence initial={false}>
            {searchOpen && !collapsed && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-3">
                  <div className="relative">
                    <Search
                      className="
                        pointer-events-none absolute
                        left-2.5 top-1/2 size-3.5
                        -translate-y-1/2
                        text-muted-foreground
                      "
                    />

                    <Input
                      ref={searchInputRef}
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setSearchOpen(false);
                          setSearchQuery("");
                        }
                      }}
                      placeholder="Search sessions & prompts..."
                      className="
                        h-9 rounded-xl
                        border-sidebar-border/90
                        bg-background/70 pl-8 pr-12
                        text-xs shadow-2xs
                        backdrop-blur-xs
                        transition-all duration-150
                        focus-visible:border-sidebar-ring
                        focus-visible:ring-1
                        focus-visible:ring-sidebar-ring
                      "
                    />

                    {searchQuery ? (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => {
                          setSearchQuery("");
                          searchInputRef.current?.focus();
                        }}
                        className="
                          absolute right-2 top-1/2 -translate-y-1/2
                          rounded-md p-1 text-muted-foreground
                          transition-colors hover:bg-sidebar-accent hover:text-foreground
                        "
                      >
                        <X className="size-3" />
                      </button>
                    ) : (
                      <kbd
                        className="
                          pointer-events-none absolute right-2 top-1/2 -translate-y-1/2
                          rounded-md border border-sidebar-border/80 bg-sidebar-accent/60
                          px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground
                        "
                      >
                        ESC
                      </kbd>
                    )}
                  </div>

                  {/* Recent prompts quick-jump when query is empty */}
                  <AnimatePresence initial={false}>
                    {!normalizedQuery && recentPromptItems.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 rounded-xl border border-sidebar-border/70 bg-background/45 p-1.5">
                          <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground/80">
                            <Sparkles className="size-2.5" />
                            <span>Recent prompts</span>
                          </div>
                          <div className="space-y-0.5">
                            {recentPromptItems.map((item, idx) => (
                              <button
                                key={`${item.sessionId}-${idx}`}
                                type="button"
                                onClick={() => {
                                  handleSelectSession(item.sessionId);
                                  setSearchOpen(false);
                                  setSearchQuery("");
                                }}
                                className="
                                  flex w-full items-center gap-2 rounded-lg px-2 py-1.5
                                  text-left text-[12px] text-sidebar-foreground/80
                                  transition-colors duration-150
                                  hover:bg-sidebar-accent/70 hover:text-sidebar-foreground
                                "
                              >
                                <CornerDownRight className="size-3 shrink-0 text-muted-foreground/70" />
                                <span className="truncate">{item.prompt}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </SidebarHeader>

        {/* Sidebar content */}
        <SidebarContent
          className={`
            gap-0 pb-3
            ${collapsed ? "items-center px-0" : "px-3.5"}
          `}
        >
          {!collapsed ? (
            <>
              {/* Projects */}
              <SidebarGroup className="mt-3 px-0 py-0">
                <div className="flex items-center justify-between px-0.5">
                  <SidebarGroupLabel
                    className="
                      h-7 px-0 text-[11px]
                      font-semibold uppercase tracking-[0.06em]
                      text-muted-foreground/70
                    "
                  >
                    Projects
                  </SidebarGroupLabel>

                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setCreatingProject(true);
                            setNewProjectName("");
                          }}
                          aria-label="Create project"
                          className="
                            size-6 rounded-md
                            text-muted-foreground
                            hover:bg-sidebar-accent
                            hover:text-sidebar-foreground
                          "
                        />
                      }
                    >
                      <Plus className="size-3.5 stroke-[1.6]" />
                    </TooltipTrigger>

                    <TooltipContent side="right">Create project</TooltipContent>
                  </Tooltip>
                </div>

                <SidebarGroupContent>
                  {creatingProject && (
                    <div className="relative py-1">
                      <Input
                        autoFocus
                        value={newProjectName}
                        disabled={creatingProjectPending}
                        placeholder="Project name..."
                        onChange={(e) => setNewProjectName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            void handleCreateProject();
                          } else if (
                            e.key === "Escape" &&
                            !creatingProjectPending
                          ) {
                            setCreatingProject(false);
                            setNewProjectName("");
                          }
                        }}
                        onBlur={() => void handleCreateProject()}
                        className="h-8 rounded-md border-sidebar-border bg-sidebar-accent/40 px-2.5 pr-7 text-xs shadow-none"
                      />
                      {creatingProjectPending && (
                        <Loader2 className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
                      )}
                    </div>
                  )}

                  {loadingWorkspace ? (
                    <div className="mt-1 space-y-1.5 py-1">
                      <Skeleton className="h-7 w-full rounded-md bg-sidebar-accent/50" />
                      <Skeleton className="h-7 w-4/5 rounded-md bg-sidebar-accent/40" />
                    </div>
                  ) : projects.length === 0 && !creatingProject ? (
                    <div className="px-0.5 py-1.5">
                      <p className="text-[12.5px] leading-relaxed text-muted-foreground/60">
                        No projects yet
                      </p>
                    </div>
                  ) : (
                    <div className="mt-1 space-y-0.5">
                      {projects.map((project) => {
                        const isExpanded = !!expandedProjects[project.id];
                        const projectSessions = sessions.filter(
                          (s) => s.project_id === project.id,
                        );
                        const isRenaming = renamingProjectId === project.id;
                        const isProjectBusy = busyProjectId === project.id;

                        return (
                          <div key={project.id}>
                            {isRenaming ? (
                              <div className="px-1 py-1">
                                <Input
                                  autoFocus
                                  value={renameProjectValue}
                                  onChange={(e) =>
                                    setRenameProjectValue(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      void handleRenameProject(project.id);
                                    } else if (e.key === "Escape") {
                                      setRenamingProjectId(null);
                                      setRenameProjectValue("");
                                    }
                                  }}
                                  onBlur={() =>
                                    void handleRenameProject(project.id)
                                  }
                                  className="h-7 rounded-md border-sidebar-border bg-sidebar-accent/40 px-2 text-xs shadow-none"
                                />
                              </div>
                            ) : (
                              <div
                                className={`group/project relative flex items-center rounded-md transition-opacity duration-150 ${
                                  isProjectBusy
                                    ? "pointer-events-none opacity-60"
                                    : ""
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedProjects((prev) => ({
                                      ...prev,
                                      [project.id]: !prev[project.id],
                                    }))
                                  }
                                  className="
                                    flex h-8 min-w-0 flex-1 items-center gap-2
                                    rounded-lg px-2.5 pr-7 text-left text-[13px]
                                    text-sidebar-foreground/85
                                    transition-colors duration-150
                                    hover:bg-sidebar-accent/60 hover:text-sidebar-foreground
                                  "
                                >
                                  <ChevronRight
                                    className={`size-3 shrink-0 text-muted-foreground transition-transform duration-150 ${
                                      isExpanded ? "rotate-90" : ""
                                    }`}
                                  />
                                  {isExpanded ? (
                                    <FolderOpen className="size-3.5 shrink-0 stroke-[1.6] text-muted-foreground" />
                                  ) : (
                                    <Folder className="size-3.5 shrink-0 stroke-[1.6] text-muted-foreground" />
                                  )}
                                  <span className="truncate">
                                    {project.name}
                                  </span>
                                  {projectSessions.length > 0 && (
                                    <span className="ml-auto rounded-full bg-sidebar-accent/70 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                                      {projectSessions.length}
                                    </span>
                                  )}
                                </button>

                                {isProjectBusy ? (
                                  <div className="absolute right-2 flex size-5 items-center justify-center text-muted-foreground">
                                    <Loader2 className="size-3.5 animate-spin" />
                                  </div>
                                ) : (
                                  <DropdownMenu>
                                    <DropdownMenuTrigger
                                      render={
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          aria-label="Project options"
                                          className="
                                          absolute right-1 size-6 rounded-md
                                          text-muted-foreground opacity-0
                                          transition-opacity
                                          group-hover/project:opacity-100
                                          data-popup-open:opacity-100
                                          hover:bg-sidebar-accent hover:text-sidebar-foreground
                                        "
                                        />
                                      }
                                    >
                                      <MoreHorizontal className="size-3.5" />
                                    </DropdownMenuTrigger>

                                    <DropdownMenuContent
                                      align="end"
                                      className="w-44"
                                    >
                                      <DropdownMenuItem
                                        onClick={() =>
                                          handleNewSession(project.id)
                                        }
                                      >
                                        <Plus className="size-3.5" />
                                        New session
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setRenamingProjectId(project.id);
                                          setRenameProjectValue(project.name);
                                        }}
                                      >
                                        <Pencil className="size-3.5" />
                                        Rename
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onClick={() =>
                                          void handleDeleteProject(project.id)
                                        }
                                      >
                                        <Trash2 className="size-3.5" />
                                        Delete
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                )}
                              </div>
                            )}

                            {isExpanded && (
                              <div className="mt-0.5 space-y-0.5">
                                {projectSessions.length === 0 ? (
                                  <p className="py-1 pl-8 text-[12px] text-muted-foreground/60">
                                    No sessions
                                  </p>
                                ) : (
                                  projectSessions.map((session) =>
                                    renderSessionRow(session, true),
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </SidebarGroupContent>
              </SidebarGroup>

              {/* Sessions */}
              <SidebarGroup className="mt-4 px-0 py-0">
                <div className="flex items-center justify-between px-0.5">
                  <SidebarGroupLabel
                    className="
                      h-7 px-0 text-[11px]
                      font-semibold uppercase tracking-[0.06em]
                      text-muted-foreground/70
                    "
                  >
                    {normalizedQuery ? "Search results" : "Sessions"}
                  </SidebarGroupLabel>

                  {normalizedQuery && (
                    <span className="rounded-full bg-sidebar-accent/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                      {visibleSessions.length}
                    </span>
                  )}
                </div>

                <SidebarGroupContent>
                  {loadingWorkspace ? (
                    <div className="mt-1 space-y-1.5 py-1">
                      <Skeleton className="h-7 w-full rounded-md bg-sidebar-accent/50" />
                      <Skeleton className="h-7 w-11/12 rounded-md bg-sidebar-accent/40" />
                      <Skeleton className="h-7 w-3/4 rounded-md bg-sidebar-accent/30" />
                    </div>
                  ) : visibleSessions.length === 0 ? (
                    <div className="px-0.5 py-1.5">
                      <p className="text-[12.5px] leading-relaxed text-muted-foreground/60">
                        {searchQuery.trim()
                          ? "No matching sessions"
                          : "No recent sessions"}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-1 space-y-0.5">
                      {visibleSessions.map((session) =>
                        renderSessionRow(session, false),
                      )}
                    </div>
                  )}
                </SidebarGroupContent>
              </SidebarGroup>
            </>
          ) : (
            /* Collapsed navigation */
            <SidebarGroup className="w-full items-center p-0 pt-2">
              <SidebarMenu className="w-full items-center gap-1">
                {/* Projects */}
                <SidebarMenuItem className="flex w-full justify-center">
                  <SidebarMenuButton
                    tooltip="Projects"
                    aria-label="Projects"
                    onClick={toggleSidebar}
                    className={collapsedButtonClass}
                  >
                    <FolderPlus className="size-[18px]! stroke-[1.6]" />
                  </SidebarMenuButton>
                </SidebarMenuItem>

                {/* Sessions */}
                <SidebarMenuItem className="flex w-full justify-center">
                  <SidebarMenuButton
                    tooltip="Sessions"
                    aria-label="Sessions"
                    onClick={toggleSidebar}
                    className={collapsedButtonClass}
                  >
                    <MessageSquare className="size-[18px]! stroke-[1.6]" />
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          )}
        </SidebarContent>

        {/* Bottom account section */}
        <SidebarFooter
          className={`
            gap-0 border-t border-sidebar-border/80 py-2.5
            ${collapsed ? "items-center px-0" : "px-3"}
          `}
        >
          <div
            className={`
              flex min-h-9 w-full items-center gap-2
              ${collapsed ? "justify-center" : "justify-between"}
            `}
          >
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      aria-label="Account menu"
                      className={
                        collapsed
                          ? collapsedButtonClass
                          : `
                            h-8 min-w-0 flex-1 justify-start gap-2.5 rounded-xl px-2
                            text-[13px] font-medium
                            text-sidebar-foreground
                            shadow-none
                            transition-colors duration-150
                            hover:bg-sidebar-accent/80
                            hover:text-sidebar-accent-foreground
                          `
                      }
                    />
                  }
                >
                  <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-600/90 text-[11px] font-semibold text-white uppercase ring-1 ring-white/10">
                    {user.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatar_url}
                        alt={user.name || user.email}
                        className="size-full object-cover"
                      />
                    ) : (
                      (user.name || user.email).charAt(0)
                    )}
                  </span>
                  {!collapsed && (
                    <span className="truncate">{user.name || user.email}</span>
                  )}
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="start"
                  side="top"
                  sideOffset={8}
                  className="w-[264px] rounded-2xl border border-border/80 bg-popover p-1.5 shadow-xl"
                >
                  {/* Profile header */}
                  <DropdownMenuItem
                    onClick={() => {
                      setSettingsTab("account");
                      setSettingsOpen(true);
                    }}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-xs font-semibold text-foreground uppercase ring-1 ring-border/70 overflow-hidden">
                      {user.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.avatar_url}
                          alt={user.name || user.email}
                          className="size-full object-cover"
                        />
                      ) : (
                        (user.name || user.email).charAt(0)
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold leading-tight text-foreground">
                        {user.name || user.email.split("@")[0]}
                      </p>
                      <p className="truncate text-[11.5px] leading-tight text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground/80" />
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1.5 bg-border/60" />

                  {/* All settings */}
                  <DropdownMenuItem
                    onClick={() => {
                      setSettingsTab("account");
                      setSettingsOpen(true);
                    }}
                    className="rounded-xl px-2.5 py-2 text-[13px]"
                  >
                    <Settings className="size-4 text-muted-foreground" />
                    <span>All settings</span>
                    <span className="ml-auto text-[11px] text-muted-foreground/75">
                      Shift+Ctrl+,
                    </span>
                  </DropdownMenuItem>

                  {/* Upgrade plan */}
                  <DropdownMenuItem
                    onClick={() => setPricingOpen(true)}
                    className="rounded-xl px-2.5 py-2 text-[13px]"
                  >
                    <ArrowUpCircle className="size-4 text-muted-foreground" />
                    <span>Upgrade plan</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1.5 bg-border/60" />

                  {/* Incognito */}
                  <DropdownMenuItem
                    closeOnClick={false}
                    onClick={() => handleToggleIncognito()}
                    className="rounded-xl px-2.5 py-2 text-[13px]"
                  >
                    <IncognitoIcon className="size-4 text-muted-foreground" />
                    <span>Incognito</span>
                    <span className="ml-auto flex items-center gap-2">
                      <span className="text-[11px] text-muted-foreground/75">
                        Ctrl+Alt+I
                      </span>
                      <span
                        role="switch"
                        aria-checked={incognito}
                        className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors ${
                          incognito
                            ? "bg-foreground"
                            : "bg-muted-foreground/30"
                        }`}
                      >
                        <span
                          className={`inline-block size-3.5 rounded-full bg-background shadow-xs transition-transform ${
                            incognito ? "translate-x-[15px]" : "translate-x-[2px]"
                          }`}
                        />
                      </span>
                    </span>
                  </DropdownMenuItem>

                  {/* Appearance */}
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger className="rounded-xl px-2.5 py-2 text-[13px]">
                      {theme === "light" ? (
                        <Sun className="size-4 text-muted-foreground" />
                      ) : theme === "dark" ? (
                        <Moon className="size-4 text-muted-foreground" />
                      ) : (
                        <Monitor className="size-4 text-muted-foreground" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium leading-tight">
                          Appearance
                        </p>
                        <p className="text-[11px] leading-tight text-muted-foreground">
                          {theme === "system"
                            ? `System (${systemIsDark ? "Dark" : "Light"})`
                            : theme === "dark"
                              ? "Dark"
                              : "Light"}
                        </p>
                      </div>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-40 rounded-xl border border-border/80 p-1 shadow-lg">
                      {(
                        [
                          { id: "system", label: "System", icon: Monitor },
                          { id: "dark", label: "Dark", icon: Moon },
                          { id: "light", label: "Light", icon: Sun },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => (
                        <DropdownMenuItem
                          key={id}
                          onClick={() => handleThemeSelect(id)}
                          className="rounded-lg px-2.5 py-1.5 text-[13px]"
                        >
                          <Icon className="size-3.5 text-muted-foreground" />
                          <span>{label}</span>
                          {theme === id && (
                            <Check className="ml-auto size-3.5 text-foreground" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>

                  <DropdownMenuSeparator className="my-1.5 bg-border/60" />

                  {/* Help */}
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger className="rounded-xl px-2.5 py-2 text-[13px]">
                      <HelpCircle className="size-4 text-muted-foreground" />
                      <span>Help</span>
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-48 rounded-xl border border-border/80 p-1 shadow-lg">
                      <DropdownMenuItem
                        onClick={() => setShortcutsOpen(true)}
                        className="rounded-lg px-2.5 py-1.5 text-[13px]"
                      >
                        <Keyboard className="size-3.5 text-muted-foreground" />
                        <span>Keyboard shortcuts</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setSettingsTab("privacy");
                          setSettingsOpen(true);
                        }}
                        className="rounded-lg px-2.5 py-1.5 text-[13px]"
                      >
                        <Shield className="size-3.5 text-muted-foreground" />
                        <span>Privacy &amp; data</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          window.open("mailto:support@askalong.com", "_blank");
                        }}
                        className="rounded-lg px-2.5 py-1.5 text-[13px]"
                      >
                        <Mail className="size-3.5 text-muted-foreground" />
                        <span>Contact support</span>
                      </DropdownMenuItem>
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>

                  {/* Install apps */}
                  <DropdownMenuItem
                    onClick={() => void handleInstallApp()}
                    className="rounded-xl px-2.5 py-2 text-[13px]"
                  >
                    <Download className="size-4 text-muted-foreground" />
                    <span>Install apps</span>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1.5 bg-border/60" />

                  {/* Sign out */}
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={loggingOut}
                    onClick={() => void handleLogout()}
                    className="rounded-xl px-2.5 py-2 text-[13px]"
                  >
                    {loggingOut ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LogOut className="size-4" />
                    )}
                    <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="ghost"
                aria-label="Sign in"
                onClick={() => {
                  if (isMobile) {
                    setOpenMobile(false);
                  }

                  setAuthOpen(true);
                }}
                className={
                  collapsed
                    ? collapsedButtonClass
                    : `
                      h-8 gap-2 rounded-md px-1.5
                      text-[13px] font-normal
                      text-sidebar-foreground
                      shadow-none
                      transition-colors duration-150
                      hover:bg-sidebar-accent
                      hover:text-sidebar-accent-foreground
                    `
                }
              >
                <CircleUserRound
                  className="
                    size-[18px]! shrink-0
                    stroke-[1.5] text-muted-foreground
                  "
                />

                {!collapsed && <span>Sign in</span>}
              </Button>
            )}

            {!collapsed && (
              <div className="flex shrink-0 items-center gap-1.5">
                {!user && (
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Settings"
                          onClick={() => {
                            if (isMobile) {
                              setOpenMobile(false);
                            }
                            setSettingsOpen(true);
                          }}
                          className="
                            size-7 rounded-full
                            text-muted-foreground
                            hover:bg-sidebar-accent
                            hover:text-sidebar-foreground
                          "
                        />
                      }
                    >
                      <Settings className="size-3.5 stroke-[1.7]" />
                    </TooltipTrigger>
                    <TooltipContent side="top">Settings</TooltipContent>
                  </Tooltip>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (isMobile) {
                      setOpenMobile(false);
                    }

                    setPricingOpen(true);
                  }}
                  className="
                    h-7 shrink-0 rounded-full
                    border-sidebar-border/80
                    bg-background/40 px-2.5
                    text-[11px] font-medium
                    text-sidebar-foreground/90
                    shadow-none
                    transition-colors duration-150
                    hover:bg-sidebar-accent
                    hover:text-sidebar-accent-foreground
                  "
                >
                  Upgrade
                </Button>
              </div>
            )}
          </div>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      <PricingDialog
        open={pricingOpen}
        onOpenChange={setPricingOpen}
        onRequireAuth={() => setAuthOpen(true)}
      />
      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        onEmailSignIn={handleEmailSignIn}
      />
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialTab={settingsTab}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        onOpenPlans={() => setPricingOpen(true)}
        onUpdateProfile={handleUpdateProfile}
        onSignOutAll={handleSignOutAll}
        onExportData={handleExportData}
        onDeleteAccount={handleDeleteAccount}
      />

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="max-w-sm rounded-2xl border-border/80 p-5">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-semibold">
              Keyboard shortcuts
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Quickly navigate and control AskAlong.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 divide-y divide-border/60 text-[13px]">
            {[
              { label: "All settings", keys: "Shift + Ctrl + ," },
              { label: "Toggle incognito", keys: "Ctrl + Alt + I" },
              { label: "Command palette", keys: "Ctrl + K" },
              { label: "Toggle sidebar", keys: "Ctrl + B" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between py-2.5"
              >
                <span className="text-foreground/90">{item.label}</span>
                <kbd className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={installOpen} onOpenChange={setInstallOpen}>
        <DialogContent className="max-w-sm rounded-2xl border-border/80 p-5">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-semibold">
              Install AskAlong
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              Run AskAlong as a standalone app on your desktop or mobile device.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
            <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
              <p className="font-medium text-foreground">Desktop (Chrome / Edge)</p>
              <p className="mt-0.5">
                Click the install icon in your browser address bar, or open browser
                menu &rarr; Save and share &rarr; Install AskAlong.
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
              <p className="font-medium text-foreground">Mobile (iOS / Android)</p>
              <p className="mt-0.5">
                Tap Share (iOS) or the browser menu (Android) and choose{" "}
                <span className="font-medium text-foreground">Add to Home Screen</span>.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}

export function AppSidebar() {
  return (
    <Suspense fallback={null}>
      <AppSidebarInner />
    </Suspense>
  );
}
