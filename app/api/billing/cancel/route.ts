import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function POST() {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await sql`
      UPDATE users
      SET
        plan = 'free',
        plan_status = 'cancelled',
        plan_expires_at = NULL
      WHERE id = ${owner.userId}
    `;

    return NextResponse.json({
      ok: true,
      plan: "free",
      planStatus: "cancelled",
    });
  } catch (error) {
    console.error("POST /api/billing/cancel error:", error);
    return NextResponse.json(
      { error: "Failed to cancel plan." },
      { status: 500 }
    );
  }
}
