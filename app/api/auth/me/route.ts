import { NextResponse } from "next/server";
import { clearSessionCookie, getAuthUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function GET() {
  try {
    const user = await getAuthUser();
    return NextResponse.json({ user });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Failed to load auth session" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      name?: unknown;
    };
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const nextName = rawName.length > 0 ? rawName.slice(0, 100) : null;

    await ensureSchema();
    const rows = await sql`
      UPDATE users
      SET name = ${nextName}
      WHERE id = ${user.id}
      RETURNING id, email, name, avatar_url, auth_provider
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user: rows[0] });
  } catch (error) {
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureSchema();
    await sql`
      DELETE FROM users
      WHERE id = ${user.id}
    `;

    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    console.error("DELETE /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 }
    );
  }
}
