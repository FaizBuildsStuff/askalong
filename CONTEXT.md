# CONTEXT.md — AskAlong Codebase Context

This document provides architectural context, conventions, data flows, and key invariants for working in the AskAlong codebase.

## 1. Architecture Overview

AskAlong is a Next.js 16.5.0 App Router application using React 19, Tailwind CSS v4, Base UI primitives, Framer Motion, and Neon Serverless Postgres (`@neondatabase/serverless`).

- **Server vs. Client**:
  - `app/layout.tsx` is a Server Component that renders `<SidebarProvider>`, `<AppSidebar />`, `<SidebarInset>{children}</SidebarInset>`, and `<Toasts />`.
  - Interactive components (`app/page.tsx`, `components/app-sidebar.tsx`, `components/settings-dialog.tsx`, `components/ui/toast.tsx`, etc.) use `"use client"`.
- **Database**:
  - `lib/db.ts` exports `sql = neon(process.env.DATABASE_URL)`.
  - `lib/schema.ts` exports `ensureSchema()`, which caches a singleton promise on `globalThis.__askalongSchemaPromiseV2` and runs `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` for `users`, `auth_sessions`, `projects`, and `chat_sessions`.

## 2. Authentication & Workspace Ownership (`lib/auth.ts`)

- **Cookies**:
  - `askalong_session`: `httpOnly` cookie storing a 32-byte random hex token; its SHA-256 hash (`hashToken`) is stored in `auth_sessions.token_hash` with a 30-day TTL.
  - `askalong_guest`: `httpOnly` cookie storing a UUID for unauthenticated visitors (1-year TTL).
- **Password Hashing**: `scryptSync` with a 16-byte random salt (`salt:derivedHex`), verified with `timingSafeEqual`.
- **Guest-to-User Merge**: `mergeGuestWorkspaceToUser(guestId, userId)` reassigns guest `projects` and `chat_sessions` to the signed-in user.
- **Cascading Deletes**: `auth_sessions`, `projects`, and `chat_sessions` reference `users(id) ON DELETE CASCADE`, so deleting a user in `DELETE /api/auth/me` cleans up all owned records.

## 3. Client-Side State & Custom Events

Components coordinate across the sidebar, main workspace, and settings dialog using `window` custom events and web storage:

- **Storage Keys**:
  - `localStorage`:
    - `askalong_theme`: `"dark" | "light" | "system"`
    - `askalong_default_model`: `"Auto" | "Gemini Flash"`
    - `askalong_default_research`: `"true" | "false"`
  - `sessionStorage`:
    - `askalong_incognito_session`: JSON `{ messages, expiresAt }` with a 24-hour TTL.
- **Custom Events**:
  - `kobra:toast` / `kobra:toast-dismiss`: Dispatched by `toast()` / `dismissToast()` in `components/ui/toast.tsx`.
  - `askalong:new-chat`: Resets the composer and clears incognito storage in `app/page.tsx`.
  - `askalong:preferences-changed`: Notifies `app/page.tsx` to re-read `askalong_default_model` and `askalong_default_research` when no existing session is loaded.
  - `askalong:incognito-cleared`: Notifies `app/page.tsx` to clear in-memory incognito messages when cleared from Settings.

## 4. UI & Styling Conventions

- **Tailwind CSS v4**: Configured in `app/globals.css` with `@theme inline` CSS custom properties (`--background`, `--foreground`, `--popover`, `--error`, `--warning`, `--success`, `--info`, etc.) and `.dark` theme overrides.
- **UI Primitives (`components/ui/`)**:
  - Built on `@base-ui/react` and `class-variance-authority`.
  - `components/ui/toast.tsx` uses `framer-motion` (adapted from `motion/react`), `@base-ui/react/direction-provider`, `components/ui/alert.tsx` (`ALERT_MARKS`, `AlertTone`), `components/ui/spinner.tsx` (`StatusBadge`), `lib/joined-script.ts` (`joinsLetters`), and `lib/smoky-dissolve.ts` (`dissolve`).
- **Next.js 16 Notes**:
  - Follow `AGENTS.md`: check `node_modules/next/dist/docs/` before modifying Next.js-specific APIs or conventions.
  - On Windows environments where PowerShell script execution policy blocks `npx.ps1`, run Node/Next CLI commands via `cmd /c "..."`.
