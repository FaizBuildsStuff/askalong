import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function GET() {
  try {
    await ensureSchema();
    const { userId, guestId } = await getWorkspaceOwner();

    if (!userId && !guestId) {
      return NextResponse.json({ memories: [] });
    }

    const memories = userId
      ? await sql`
          SELECT id, category, content, created_at, updated_at
          FROM user_memories
          WHERE user_id = ${userId}
          ORDER BY updated_at DESC
          LIMIT 30
        `
      : await sql`
          SELECT id, category, content, created_at, updated_at
          FROM user_memories
          WHERE guest_id = ${guestId} AND user_id IS NULL
          ORDER BY updated_at DESC
          LIMIT 30
        `;

    return NextResponse.json({ memories });
  } catch (error) {
    console.error("GET /api/memory error:", error);
    return NextResponse.json(
      { error: "Failed to load memories" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureSchema();
    const { userId, guestId } = await getWorkspaceOwner();

    if (!userId && !guestId) {
      return NextResponse.json({ ok: true });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (id) {
      if (userId) {
        await sql`
          DELETE FROM user_memories
          WHERE id = ${id} AND user_id = ${userId}
        `;
      } else {
        await sql`
          DELETE FROM user_memories
          WHERE id = ${id} AND guest_id = ${guestId} AND user_id IS NULL
        `;
      }
      return NextResponse.json({ ok: true });
    }

    if (userId) {
      await sql`
        DELETE FROM user_memories
        WHERE user_id = ${userId}
      `;
    } else {
      await sql`
        DELETE FROM user_memories
        WHERE guest_id = ${guestId} AND user_id IS NULL
      `;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/memory error:", error);
    return NextResponse.json(
      { error: "Failed to clear memories" },
      { status: 500 }
    );
  }
}
