import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

interface StoredMessage {
  role?: string;
  content?: string;
  createdAt?: string;
}

export async function GET() {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    const now = new Date();
    const cycleStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const cycleEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );

    const isGuest = !owner.userId;
    const plan = isGuest ? "guest" : "free";
    const monthlyPromptLimit = isGuest ? 25 : 100;

    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({
        usage: {
          plan,
          isGuest,
          promptsTotal: 0,
          promptsThisMonth: 0,
          monthlyPromptLimit,
          sessionsCount: 0,
          researchSessionsCount: 0,
          projectsCount: 0,
          memoriesCount: 0,
          billingCycleStart: cycleStart.toISOString(),
          billingCycleEnd: cycleEnd.toISOString(),
        },
      });
    }

    const [sessionRows, projectCountRows, memoryCountRows] = await Promise.all([
      owner.userId
        ? sql`
            SELECT messages, research, created_at
            FROM chat_sessions
            WHERE user_id = ${owner.userId}
          `
        : sql`
            SELECT messages, research, created_at
            FROM chat_sessions
            WHERE guest_id = ${owner.guestId} AND user_id IS NULL
          `,
      owner.userId
        ? sql`
            SELECT COUNT(*)::int AS count
            FROM projects
            WHERE user_id = ${owner.userId}
          `
        : sql`
            SELECT COUNT(*)::int AS count
            FROM projects
            WHERE guest_id = ${owner.guestId} AND user_id IS NULL
          `,
      owner.userId
        ? sql`
            SELECT COUNT(*)::int AS count
            FROM user_memories
            WHERE user_id = ${owner.userId}
          `
        : sql`
            SELECT COUNT(*)::int AS count
            FROM user_memories
            WHERE guest_id = ${owner.guestId} AND user_id IS NULL
          `,
    ]);

    let promptsTotal = 0;
    let promptsThisMonth = 0;
    let researchSessionsCount = 0;

    for (const row of sessionRows) {
      if (row.research) {
        researchSessionsCount += 1;
      }

      const msgs = Array.isArray(row.messages)
        ? (row.messages as StoredMessage[])
        : [];
      const sessionCreatedAt = row.created_at
        ? new Date(String(row.created_at))
        : null;

      for (const msg of msgs) {
        if (msg?.role !== "user") continue;
        promptsTotal += 1;

        const msgDate = msg.createdAt
          ? new Date(msg.createdAt)
          : sessionCreatedAt;
        if (msgDate && !Number.isNaN(msgDate.getTime())) {
          if (msgDate >= cycleStart && msgDate < cycleEnd) {
            promptsThisMonth += 1;
          }
        }
      }
    }

    const projectsCount = Number(projectCountRows[0]?.count ?? 0);
    const memoriesCount = Number(memoryCountRows[0]?.count ?? 0);

    return NextResponse.json({
      usage: {
        plan,
        isGuest,
        promptsTotal,
        promptsThisMonth,
        monthlyPromptLimit,
        sessionsCount: sessionRows.length,
        researchSessionsCount,
        projectsCount,
        memoriesCount,
        billingCycleStart: cycleStart.toISOString(),
        billingCycleEnd: cycleEnd.toISOString(),
      },
    });
  } catch (error) {
    console.error("GET /api/usage error:", error);
    return NextResponse.json(
      { error: "Failed to load usage" },
      { status: 500 },
    );
  }
}
