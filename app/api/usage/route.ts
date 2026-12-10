import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { formatMoney, getUserBillingState } from "@/lib/billing";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

interface StoredMessage {
  role?: string;
}

export async function GET() {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();
    const billing = await getUserBillingState(owner.userId, owner.guestId);
    const isGuest = !owner.userId;

    if (!owner.userId && !owner.guestId) {
      return NextResponse.json({
        usage: {
          plan: billing.plan,
          planStatus: billing.planStatus,
          planCurrency: billing.planCurrency,
          planExpiresAt: billing.planExpiresAt,
          isGuest,
          promptsTotal: 0,
          promptsThisMonth: 0,
          monthlyPromptLimit: billing.promptLimit,
          sessionsCount: 0,
          researchSessionsCount: 0,
          projectsCount: 0,
          memoriesCount: 0,
          billingCycleStart: billing.billingCycleStart,
          billingCycleEnd: billing.billingCycleEnd,
          invoices: [],
        },
      });
    }

    const [sessionRows, projectCountRows, memoryCountRows, paymentRows] =
      await Promise.all([
        owner.userId
          ? sql`
              SELECT messages, research
              FROM chat_sessions
              WHERE user_id = ${owner.userId}
            `
          : sql`
              SELECT messages, research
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
        owner.userId
          ? sql`
              SELECT order_id, plan, amount, currency, status, paid_at, created_at
              FROM payments
              WHERE user_id = ${owner.userId}
              ORDER BY created_at DESC
              LIMIT 10
            `
          : Promise.resolve([]),
      ]);

    let promptsTotal = 0;
    let researchSessionsCount = 0;

    for (const row of sessionRows) {
      if (row.research) {
        researchSessionsCount += 1;
      }
      const msgs = Array.isArray(row.messages)
        ? (row.messages as StoredMessage[])
        : [];
      for (const msg of msgs) {
        if (msg?.role === "user") {
          promptsTotal += 1;
        }
      }
    }

    const projectsCount = Number(projectCountRows[0]?.count ?? 0);
    const memoriesCount = Number(memoryCountRows[0]?.count ?? 0);

    const invoices = paymentRows.map((p) => ({
      orderId: String(p.order_id),
      plan: String(p.plan),
      amountFormatted: formatMoney(Number(p.amount), String(p.currency)),
      currency: String(p.currency),
      status: String(p.status),
      paidAt: p.paid_at ? String(p.paid_at) : null,
      createdAt: String(p.created_at),
    }));

    return NextResponse.json({
      usage: {
        plan: billing.plan,
        planStatus: billing.planStatus,
        planCurrency: billing.planCurrency,
        planExpiresAt: billing.planExpiresAt,
        isGuest,
        promptsTotal: Math.max(promptsTotal, billing.promptsUsed),
        promptsThisMonth: billing.promptsUsed,
        monthlyPromptLimit: billing.promptLimit,
        sessionsCount: sessionRows.length,
        researchSessionsCount,
        projectsCount,
        memoriesCount,
        billingCycleStart: billing.billingCycleStart,
        billingCycleEnd: billing.billingCycleEnd,
        invoices,
      },
    });
  } catch (error) {
    console.error("GET /api/usage error:", error);
    return NextResponse.json(
      { error: "Failed to load usage" },
      { status: 500 }
    );
  }
}
