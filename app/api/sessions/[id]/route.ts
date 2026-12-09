import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";
import type { ChatMessage } from "@/app/api/sessions/route";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    const owner = await getWorkspaceOwner();
    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const rows = owner.userId
      ? await sql`
          SELECT id, project_id, title, model, research, messages, created_at, updated_at
          FROM chat_sessions
          WHERE id = ${id} AND user_id = ${owner.userId}
          LIMIT 1
        `
      : await sql`
          SELECT id, project_id, title, model, research, messages, created_at, updated_at
          FROM chat_sessions
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
          LIMIT 1
        `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({ session: rows[0] });
  } catch (error) {
    console.error("GET /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load session" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    const owner = await getWorkspaceOwner();
    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existingRows = owner.userId
      ? await sql`
          SELECT id, project_id, title, model, research, messages
          FROM chat_sessions
          WHERE id = ${id} AND user_id = ${owner.userId}
          LIMIT 1
        `
      : await sql`
          SELECT id, project_id, title, model, research, messages
          FROM chat_sessions
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
          LIMIT 1
        `;

    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const existing = existingRows[0];
    const body = (await request.json()) as {
      title?: string;
      projectId?: string | null;
      model?: string;
      research?: boolean;
      messages?: ChatMessage[];
    };

    const nextTitle =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : (existing.title as string);

    const nextModel =
      typeof body.model === "string" && body.model.trim()
        ? body.model.trim()
        : (existing.model as string);

    const nextResearch =
      typeof body.research === "boolean"
        ? body.research
        : (existing.research as boolean);

    const nextMessages = Array.isArray(body.messages)
      ? JSON.stringify(body.messages)
      : JSON.stringify(existing.messages ?? []);

    let nextProjectId: string | null = existing.project_id as string | null;
    if (body.projectId === null) {
      nextProjectId = null;
    } else if (
      typeof body.projectId === "string" &&
      UUID_REGEX.test(body.projectId)
    ) {
      const projRows = owner.userId
        ? await sql`
            SELECT id FROM projects
            WHERE id = ${body.projectId} AND user_id = ${owner.userId}
            LIMIT 1
          `
        : await sql`
            SELECT id FROM projects
            WHERE id = ${body.projectId} AND guest_id = ${owner.guestId} AND user_id IS NULL
            LIMIT 1
          `;
      if (projRows.length > 0) {
        nextProjectId = projRows[0].id as string;
      }
    }

    const updated = await sql`
      UPDATE chat_sessions
      SET
        title = ${nextTitle},
        project_id = ${nextProjectId},
        model = ${nextModel},
        research = ${nextResearch},
        messages = ${nextMessages}::jsonb,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING id, project_id, title, model, research, messages, created_at, updated_at
    `;

    return NextResponse.json({ session: updated[0] });
  } catch (error) {
    console.error("PATCH /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update session" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });
    }

    const owner = await getWorkspaceOwner();
    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = owner.userId
      ? await sql`
          DELETE FROM chat_sessions
          WHERE id = ${id} AND user_id = ${owner.userId}
          RETURNING id
        `
      : await sql`
          DELETE FROM chat_sessions
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
          RETURNING id
        `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete session" },
      { status: 500 }
    );
  }
}
