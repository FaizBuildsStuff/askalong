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

function resolveAppOrigin(request: Request): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost && !forwardedHost.startsWith("localhost") && !forwardedHost.startsWith("127.0.0.1")) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  try {
    const reqOrigin = new URL(request.url).origin;
    if (reqOrigin && !reqOrigin.includes("localhost") && !reqOrigin.includes("127.0.0.1")) {
      return reqOrigin;
    }
  } catch {
    // Ignore URL parse error
  }

  return configured || getSafepayConfig().appUrl;
}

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
    const appOrigin = resolveAppOrigin(request);

    // Safepay appends `?order_id=...&tracker=...` to redirect_url, so keep base paths clean.
    const redirectUrl = `${appOrigin}/billing/success`;
    const cancelUrl = `${appOrigin}/billing/cancel`;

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
