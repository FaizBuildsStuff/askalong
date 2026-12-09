import { NextResponse } from "next/server";

import {
  getOrCreateGuestId,
  getWorkspaceOwner,
  setGuestCookie,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export async function GET() {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ sessions: [] });
    }

    const rows = owner.userId
      ? await sql`
          SELECT id, project_id, title, model, research, messages, created_at, updated_at
          FROM chat_sessions
          WHERE user_id = ${owner.userId}
          ORDER BY updated_at DESC, created_at DESC
        `
      : await sql`
          SELECT id, project_id, title, model, research, messages, created_at, updated_at
          FROM chat_sessions
          WHERE guest_id = ${owner.guestId} AND user_id IS NULL
          ORDER BY updated_at DESC, created_at DESC
        `;

    const sessions = rows.map((row) => {
      const rawMessages = Array.isArray(row.messages)
        ? (row.messages as Array<{ role?: string; content?: string }>)
        : [];
      const prompts = rawMessages
        .filter((m) => m?.role === "user" && typeof m?.content === "string")
        .map((m) => m.content!.trim())
        .filter(Boolean);

      return {
        id: row.id,
        project_id: row.project_id,
        title: row.title,
        model: row.model,
        research: row.research,
        prompts,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("GET /api/sessions error:", error);
    return NextResponse.json(
      { error: "Failed to load sessions" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = (await request.json()) as {
      title?: string;
      projectId?: string | null;
      model?: string;
      research?: boolean;
      messages?: ChatMessage[];
    };

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : "New session";
    const model =
      typeof body.model === "string" && body.model.trim()
        ? body.model.trim()
        : "Auto";
    const research =
      typeof body.research === "boolean" ? body.research : true;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const projectId =
      typeof body.projectId === "string" && UUID_REGEX.test(body.projectId)
        ? body.projectId
        : null;

    const owner = await getWorkspaceOwner();
    let guestIdToSet: string | null = null;
    let effectiveGuestId = owner.guestId;

    if (!owner.userId && !effectiveGuestId) {
      const created = await getOrCreateGuestId();
      effectiveGuestId = created.guestId;
      if (created.isNew) {
        guestIdToSet = created.guestId;
      }
    }

    let validProjectId: string | null = null;
    if (projectId) {
      const projRows = owner.userId
        ? await sql`
            SELECT id FROM projects
            WHERE id = ${projectId} AND user_id = ${owner.userId}
            LIMIT 1
          `
        : await sql`
            SELECT id FROM projects
            WHERE id = ${projectId} AND guest_id = ${effectiveGuestId} AND user_id IS NULL
            LIMIT 1
          `;
      if (projRows.length > 0) {
        validProjectId = projRows[0].id as string;
      }
    }

    const messagesJson = JSON.stringify(messages);

    const rows = owner.userId
      ? await sql`
          INSERT INTO chat_sessions (user_id, project_id, title, model, research, messages)
          VALUES (${owner.userId}, ${validProjectId}, ${title}, ${model}, ${research}, ${messagesJson}::jsonb)
          RETURNING id, project_id, title, model, research, messages, created_at, updated_at
        `
      : await sql`
          INSERT INTO chat_sessions (guest_id, project_id, title, model, research, messages)
          VALUES (${effectiveGuestId}, ${validProjectId}, ${title}, ${model}, ${research}, ${messagesJson}::jsonb)
          RETURNING id, project_id, title, model, research, messages, created_at, updated_at
        `;

    const response = NextResponse.json(
      { session: rows[0] },
      { status: 201 }
    );

    if (guestIdToSet) {
      setGuestCookie(response, guestIdToSet);
    }

    return response;
  } catch (error) {
    console.error("POST /api/sessions error:", error);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}
