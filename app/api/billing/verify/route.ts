import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { activatePlusForOrder, formatMoney } from "@/lib/billing";
import { sql } from "@/lib/db";
import { fetchSafepayTrackerStatus } from "@/lib/safepay";
import { ensureSchema } from "@/lib/schema";

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      tracker?: string;
      orderId?: string;
    };

    const tracker = body.tracker?.trim() || null;
    const orderId = body.orderId?.trim() || null;

    if (!tracker && !orderId) {
      return NextResponse.json(
        { error: "Missing tracker or orderId" },
        { status: 400 }
      );
    }

    const rows = orderId
      ? await sql`
          SELECT id, user_id, order_id, tracker, amount, currency, status, paid_at
          FROM payments
          WHERE order_id = ${orderId} AND user_id = ${owner.userId}
          LIMIT 1
        `
      : await sql`
          SELECT id, user_id, order_id, tracker, amount, currency, status, paid_at
          FROM payments
          WHERE tracker = ${tracker} AND user_id = ${owner.userId}
          LIMIT 1
        `;

    const payment = rows[0];
    if (!payment) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    let status = String(payment.status);
    let paidAt = payment.paid_at ? String(payment.paid_at) : null;

    if (status !== "paid") {
      const resolvedTracker = tracker || (payment.tracker ? String(payment.tracker) : null);
      if (resolvedTracker) {
        const remote = await fetchSafepayTrackerStatus(resolvedTracker);
        if (remote.paid) {
          await activatePlusForOrder({
            orderId: String(payment.order_id),
            tracker: resolvedTracker,
            safepayRef: remote.ref,
          });
          status = "paid";
          paidAt = new Date().toISOString();
        }
      }
    }

    const userRows = await sql`
      SELECT plan, plan_expires_at
      FROM users
      WHERE id = ${owner.userId}
      LIMIT 1
    `;

    return NextResponse.json({
      verified: status === "paid",
      status,
      orderId: String(payment.order_id),
      amountFormatted: formatMoney(Number(payment.amount), String(payment.currency)),
      currency: String(payment.currency),
      paidAt,
      plan: userRows[0]?.plan === "plus" ? "plus" : "free",
      planExpiresAt: userRows[0]?.plan_expires_at
        ? String(userRows[0].plan_expires_at)
        : null,
    });
  } catch (error) {
    console.error("POST /api/billing/verify error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment status." },
      { status: 500 }
    );
  }
}
