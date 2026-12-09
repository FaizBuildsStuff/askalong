import { NextResponse } from "next/server";

import { getAuthUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureSchema();

    const [profileRows, projects, sessions, memories] = await Promise.all([
      sql`
        SELECT id, email, name, avatar_url, auth_provider, created_at
        FROM users
        WHERE id = ${user.id}
        LIMIT 1
      `,
      sql`
        SELECT id, name, created_at, updated_at
        FROM projects
        WHERE user_id = ${user.id}
        ORDER BY updated_at DESC
      `,
      sql`
        SELECT id, project_id, title, model, research, messages, created_at, updated_at
        FROM chat_sessions
        WHERE user_id = ${user.id}
        ORDER BY updated_at DESC
      `,
      sql`
        SELECT id, category, content, created_at, updated_at
        FROM user_memories
        WHERE user_id = ${user.id}
        ORDER BY updated_at DESC
      `,
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      user: profileRows[0] ?? user,
      projects,
      sessions,
      memories,
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="askalong-export-${dateStamp}.json"`,
      },
    });
  } catch (error) {
    console.error("GET /api/account/export error:", error);
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 }
    );
  }
}
