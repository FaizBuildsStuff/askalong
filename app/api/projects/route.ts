import { NextResponse } from "next/server";

import {
  getOrCreateGuestId,
  getWorkspaceOwner,
  setGuestCookie,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function GET() {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({ projects: [] });
    }

    const projects = owner.userId
      ? await sql`
          SELECT id, name, created_at, updated_at
          FROM projects
          WHERE user_id = ${owner.userId}
          ORDER BY updated_at DESC, created_at DESC
        `
      : await sql`
          SELECT id, name, created_at, updated_at
          FROM projects
          WHERE guest_id = ${owner.guestId} AND user_id IS NULL
          ORDER BY updated_at DESC, created_at DESC
        `;

    return NextResponse.json({ projects });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json(
      { error: "Failed to load projects" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = (await request.json()) as { name?: string };
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!name) {
      return NextResponse.json(
        { error: "Project name is required." },
        { status: 400 }
      );
    }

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

    const rows = owner.userId
      ? await sql`
          INSERT INTO projects (user_id, name)
          VALUES (${owner.userId}, ${name.slice(0, 80)})
          RETURNING id, name, created_at, updated_at
        `
      : await sql`
          INSERT INTO projects (guest_id, name)
          VALUES (${effectiveGuestId}, ${name.slice(0, 80)})
          RETURNING id, name, created_at, updated_at
        `;

    const response = NextResponse.json(
      { project: rows[0] },
      { status: 201 }
    );

    if (guestIdToSet) {
      setGuestCookie(response, guestIdToSet);
    }

    return response;
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 }
    );
  }
}
