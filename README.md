# AskAlong

AskAlong is an AI workspace built with Next.js, React, Tailwind CSS, Base UI, and Neon Postgres. It supports guest and authenticated workspaces, project organization, persistent chat sessions, incognito mode, and customizable user preferences.

## Tech Stack

- **Framework**: Next.js 16.5.0 (App Router, Turbopack)
- **UI**: React 19, Tailwind CSS v4 (`@tailwindcss/turbopack`), Base UI (`@base-ui/react`), shadcn/ui (`base-nova`), Lucide icons
- **Animations**: Framer Motion (`framer-motion`), `tw-animate-css`
- **Database**: Neon Serverless Postgres (`@neondatabase/serverless`)

## Getting Started

### Prerequisites

- Node.js 20+
- A Neon Postgres database connection string

### Environment Variables

Create a `.env.local` file in the project root:

```env
DATABASE_URL=postgresql://...
```

Database tables (`users`, `auth_sessions`, `projects`, `chat_sessions`) are created automatically on first request via `ensureSchema()` in `lib/schema.ts`.

### Installation & Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build & Production

```bash
npm run build
npm run start
```

## Features

- **Guest & Authenticated Workspaces**: Start immediately as a guest (tracked via `askalong_guest` cookie) and merge workspace data upon email sign-in (`askalong_session` cookie).
- **Projects & Chat Sessions**: Create, rename, organize, and delete projects and chat sessions via REST API routes.
- **Incognito Mode**: Ephemeral client-side sessions stored in `sessionStorage` (`askalong_incognito_session`) with a 24-hour TTL.
- **Settings Dialog**:
  - **Account**: Edit display name (`PATCH /api/auth/me`), view subscription plans, sign out, sign out of all sessions (`POST /api/auth/logout-all`), export personal data as JSON (`GET /api/account/export`), and permanently delete account (`DELETE /api/auth/me`).
  - **Preferences**: Configure default model (`Auto` / `Gemini Flash`) and default web research toggle, persisted in `localStorage` and synced to new sessions.
  - **Appearance**: Switch between Dark, Light, and System color themes.
  - **Privacy**: Clear local incognito session data.
- **Toast Notifications**: Stacked, animated toast notifications (`components/ui/toast.tsx`) with promise support, actions, and drag-to-dissolve gestures.

## Project Structure

```text
app/
  api/
    account/export/route.ts    # JSON data export for signed-in users
    auth/email/route.ts        # Email sign-in / registration
    auth/logout/route.ts       # Sign out current session
    auth/logout-all/route.ts   # Sign out all sessions for user
    auth/me/route.ts           # Get, update, or delete current user
    projects/route.ts          # List & create projects
    projects/[id]/route.ts     # Update & delete project
    sessions/route.ts          # List & create chat sessions
    sessions/[id]/route.ts     # Get, update, or delete chat session
  globals.css                  # Tailwind v4 theme tokens and toast styles
  layout.tsx                   # Root layout with SidebarProvider and <Toasts />
  page.tsx                     # Main chat workspace and composer
components/
  app-sidebar.tsx              # Sidebar navigation, workspace state, dialogs
  auth-dialog.tsx              # Email authentication modal
  brand-logo.tsx               # AskAlong brand mark
  pricing-dialog.tsx           # Plans & pricing modal
  settings-dialog.tsx          # Account, Preferences, Appearance, Privacy settings
  ui/                          # Reusable UI primitives (button, dialog, toast, etc.)
lib/
  auth.ts                      # Password hashing, session cookies, workspace ownership
  db.ts                        # Neon SQL client
  joined-script.ts             # Joined-script Unicode detection for text reveal
  schema.ts                    # Idempotent Postgres schema initialization
  smoky-dissolve.ts            # Canvas-based dissolve animation for dismissed toasts
  utils.ts                     # Class name helper (`cn`)
```
# askalong
