import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const body = (await request.json()) as { name?: string };
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name) {
      return NextResponse.json(
        { error: "Project name is required." },
        { status: 400 }
      );
    }

    const owner = await getWorkspaceOwner();
    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = owner.userId
      ? await sql`
          UPDATE projects
          SET name = ${name.slice(0, 80)}, updated_at = NOW()
          WHERE id = ${id} AND user_id = ${owner.userId}
          RETURNING id, name, created_at, updated_at
        `
      : await sql`
          UPDATE projects
          SET name = ${name.slice(0, 80)}, updated_at = NOW()
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
          RETURNING id, name, created_at, updated_at
        `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json({ project: rows[0] });
  } catch (error) {
    console.error("PATCH /api/projects/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to rename project" },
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
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const owner = await getWorkspaceOwner();
    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = owner.userId
      ? await sql`
          DELETE FROM projects
          WHERE id = ${id} AND user_id = ${owner.userId}
          RETURNING id
        `
      : await sql`
          DELETE FROM projects
          WHERE id = ${id} AND guest_id = ${owner.guestId} AND user_id IS NULL
          RETURNING id
        `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/projects/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 }
    );
  }
}
