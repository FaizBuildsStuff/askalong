import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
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
          UPDATE chat_sessions
          SET is_public = TRUE, updated_at = NOW()
          WHERE id = ${id} AND user_id = ${owner.userId}
          RETURNING id, is_public
        `
      : await sql`
          UPDATE chat_sessions
          SET is_public = TRUE, updated_at = NOW()
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
          RETURNING id, is_public
        `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({
      isPublic: true,
      sharePath: `/share/${id}`,
    });
  } catch (error) {
    console.error("POST /api/sessions/[id]/share error:", error);
    return NextResponse.json(
      { error: "Failed to share session" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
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

    await (owner.userId
      ? sql`
          UPDATE chat_sessions
          SET is_public = FALSE, updated_at = NOW()
          WHERE id = ${id} AND user_id = ${owner.userId}
        `
      : sql`
          UPDATE chat_sessions
          SET is_public = FALSE, updated_at = NOW()
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
        `);

    return NextResponse.json({ isPublic: false });
  } catch (error) {
    console.error("DELETE /api/sessions/[id]/share error:", error);
    return NextResponse.json(
      { error: "Failed to unshare session" },
      { status: 500 },
    );
  }
}
