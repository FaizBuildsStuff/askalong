import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { PLUS_PRICING } from "@/lib/billing";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const DEFAULT_WHOP_CHECKOUT_URL = "https://whop.com/askalong/askalong-plus/";

export async function POST() {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId) {
      return NextResponse.json(
        { error: "Please sign in to upgrade to AskAlong Plus.", code: "AUTH_REQUIRED" },
        { status: 401 }
      );
    }

    const userRows = await sql`
      SELECT email
      FROM users
      WHERE id = ${owner.userId}
      LIMIT 1
    `;
    const userEmail = userRows[0]?.email ? String(userRows[0].email) : null;

    const baseCheckoutUrl = (
      process.env.NEXT_PUBLIC_WHOP_CHECKOUT_URL || DEFAULT_WHOP_CHECKOUT_URL
    ).trim();

    const checkoutUrlObj = new URL(baseCheckoutUrl);
    if (userEmail) {
      checkoutUrlObj.searchParams.set("email", userEmail);
    }
    const checkoutUrl = checkoutUrlObj.toString();

    const orderId = `whop_${Date.now()}_${randomUUID().slice(0, 8)}`;
    const plan = PLUS_PRICING.USD;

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
        ${orderId},
        'whop',
        'plus',
        ${plan.amountMinor},
        'USD',
        'pending'
      )
    `;

    return NextResponse.json({
      checkoutUrl,
      orderId,
      amount: plan.amountMinor,
      currency: "USD",
      provider: "whop",
    });
  } catch (error) {
    console.error("POST /api/billing/checkout error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to initialize Whop checkout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
