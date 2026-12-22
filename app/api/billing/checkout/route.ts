import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

import { getWorkspaceOwner } from "@/lib/auth";
import { PLUS_PRICING } from "@/lib/billing";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const DEFAULT_WHOP_PLAN_ID = "plan_lWSZXXE19GAPl";

function resolveAppOrigin(request: Request): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  try {
    const reqOrigin = new URL(request.url).origin;
    if (reqOrigin) return reqOrigin;
  } catch {
    // ignore
  }
  return configured || "http://localhost:3000";
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const owner = await getWorkspaceOwner();

    if (!owner.userId) {
      return NextResponse.json(
        {
          error: "Please sign in to upgrade to AskAlong Plus.",
          code: "AUTH_REQUIRED",
        },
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

    const orderId = `whop_${Date.now()}_${randomUUID().slice(0, 8)}`;
    const plan = PLUS_PRICING.USD;
    const planId = (
      process.env.NEXT_PUBLIC_WHOP_PLAN_ID || DEFAULT_WHOP_PLAN_ID
    ).trim();
    const appOrigin = resolveAppOrigin(request);
    const redirectUrl = `${appOrigin}/billing/success?order_id=${encodeURIComponent(orderId)}`;

    let sessionId: string | null = null;
    let purchaseUrl = `https://whop.com/checkout/${planId}`;
    const whopApiKey = (process.env.WHOP_API_KEY || "").trim();

    if (whopApiKey) {
      const cfgRes = await fetch(
        "https://api.whop.com/api/v1/checkout_configurations",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${whopApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            variant_id: planId,
            redirect_url: redirectUrl,
            metadata: {
              userId: owner.userId,
              orderId,
            },
          }),
        }
      );

      if (cfgRes.ok) {
        const cfgData = (await cfgRes.json().catch(() => ({}))) as {
          id?: string;
          purchase_url?: string;
        };
        if (cfgData.id) {
          sessionId = cfgData.id;
        }
        if (cfgData.purchase_url) {
          purchaseUrl = cfgData.purchase_url;
        }
      } else {
        const errText = await cfgRes.text().catch(() => "");
        console.warn("Whop checkout_configurations error:", cfgRes.status, errText);
      }
    }

    const whopUrlObj = new URL(purchaseUrl);
    if (userEmail) {
      whopUrlObj.searchParams.set("email", userEmail);
    }

    const checkoutParams = new URLSearchParams({
      order_id: orderId,
      whop_url: whopUrlObj.toString(),
    });
    if (sessionId) {
      checkoutParams.set("session_id", sessionId);
    }
    if (userEmail) {
      checkoutParams.set("email", userEmail);
    }
    const checkoutUrl = `/billing/checkout?${checkoutParams.toString()}`;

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
        ${sessionId || orderId},
        'whop',
        'plus',
        ${plan.amountMinor},
        'USD',
        'pending'
      )
    `;

    return NextResponse.json({
      checkoutUrl,
      purchaseUrl: whopUrlObj.toString(),
      orderId,
      sessionId,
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
