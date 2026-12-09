import { NextResponse } from "next/server";

import { clearSessionCookie, getAuthUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function POST() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await ensureSchema();
    await sql`
      DELETE FROM auth_sessions
      WHERE user_id = ${user.id}
    `;

    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    console.error("POST /api/auth/logout-all error:", error);
    return NextResponse.json(
      { error: "Failed to sign out of all sessions" },
      { status: 500 }
    );
  }
}
