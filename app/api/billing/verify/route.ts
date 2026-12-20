import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { formatMoney, PLUS_PRICING } from "@/lib/billing";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      orderId?: string;
    };
    const orderId = body.orderId?.trim() || null;

    const userRows = await sql`
      SELECT plan, plan_expires_at
      FROM users
      WHERE id = ${owner.userId}
      LIMIT 1
    `;
    const isPlus = userRows[0]?.plan === "plus";
    const planExpiresAt = userRows[0]?.plan_expires_at
      ? String(userRows[0].plan_expires_at)
      : null;

    const paymentRows = orderId
      ? await sql`
          SELECT order_id, amount, currency, status, paid_at
          FROM payments
          WHERE order_id = ${orderId} AND user_id = ${owner.userId}
          LIMIT 1
        `
      : await sql`
          SELECT order_id, amount, currency, status, paid_at
          FROM payments
          WHERE user_id = ${owner.userId}
          ORDER BY created_at DESC
          LIMIT 1
        `;

    const payment = paymentRows[0];
    const amountMinor = payment ? Number(payment.amount) : PLUS_PRICING.USD.amountMinor;
    const currency = payment ? String(payment.currency) : "USD";
    const status = isPlus ? "paid" : payment ? String(payment.status) : "pending";

    return NextResponse.json({
      verified: isPlus,
      status,
      orderId: payment ? String(payment.order_id) : orderId ?? "whop_membership",
      amountFormatted: formatMoney(amountMinor, currency),
      currency,
      paidAt: payment?.paid_at ? String(payment.paid_at) : null,
      plan: isPlus ? "plus" : "free",
      planExpiresAt,
    });
  } catch (error) {
    console.error("POST /api/billing/verify error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment status." },
      { status: 500 }
    );
  }
}
