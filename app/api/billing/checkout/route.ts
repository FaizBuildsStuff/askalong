import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import {
  type BillingCurrency,
  detectCurrencyFromHeaders,
  PLUS_PRICING,
} from "@/lib/billing";
import { sql } from "@/lib/db";
import { createSafepayCheckout, getSafepayConfig } from "@/lib/safepay";
import { ensureSchema } from "@/lib/schema";

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId) {
      return NextResponse.json(
        { error: "Please sign in to upgrade to AskAlong Plus.", code: "AUTH_REQUIRED" },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      currency?: string;
    };

    const requested = body.currency?.trim().toUpperCase();
    const currency: BillingCurrency =
      requested === "PKR" || requested === "USD"
        ? requested
        : detectCurrencyFromHeaders(request.headers);

    const plan = PLUS_PRICING[currency];
    const orderId = `ask_${Date.now()}_${randomUUID().slice(0, 8)}`;
    const { appUrl } = getSafepayConfig();

    const redirectUrl = `${appUrl}/billing/success?order_id=${encodeURIComponent(orderId)}`;
    const cancelUrl = `${appUrl}/billing/cancel?order_id=${encodeURIComponent(orderId)}`;

    const { tracker, checkoutUrl } = await createSafepayCheckout({
      amountMajor: plan.amountMajor,
      currency,
      orderId,
      redirectUrl,
      cancelUrl,
    });

    await sql`
      INSERT INTO payments (
        user_id,
        order_id,
        tracker,
        provider,
        plan,
        amount,
        currency,
        status
      )
      VALUES (
        ${owner.userId},
        ${orderId},
        ${tracker},
        'safepay',
        'plus',
        ${plan.amountMinor},
        ${currency},
        'pending'
      )
    `;

    return NextResponse.json({
      checkoutUrl,
      tracker,
      orderId,
      amount: plan.amountMinor,
      currency,
    });
  } catch (error) {
    console.error("POST /api/billing/checkout error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to initialize Safepay checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
