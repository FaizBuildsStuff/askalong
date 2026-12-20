import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

import { PLUS_PRICING } from "@/lib/billing";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

interface WhopWebhookPayload {
  id?: string;
  action?: string;
  type?: string;
  event?: string;
  data?: {
    id?: string;
    email?: string;
    customer_email?: string;
    user?: {
      id?: string;
      email?: string;
      username?: string;
    };
    membership?: {
      id?: string;
      user?: {
        email?: string;
      };
    };
    metadata?: {
      userId?: string;
      user_id?: string;
      orderId?: string;
    };
  };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function verifyWhopSignature(rawBody: string, headers: Headers): boolean {
  const secret = (process.env.WHOP_WEBHOOK_SECRET || "").trim();
  if (!secret) return false;

  const strippedSecret = secret.replace(/^(whsec_|ws_)/, "");
  const candidateKeys: Array<string | Buffer> = [secret, strippedSecret];
  try {
    const decoded = Buffer.from(strippedSecret, "base64");
    if (decoded.length > 0) {
      candidateKeys.push(decoded);
    }
  } catch {
    // ignore non-base64 secret
  }

  // 1) Standard Webhooks headers (used by Whop v2/v5)
  const webhookId = headers.get("webhook-id");
  const webhookTimestamp = headers.get("webhook-timestamp");
  const webhookSignature = headers.get("webhook-signature");

  if (webhookId && webhookTimestamp && webhookSignature) {
    const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
    const signatures = webhookSignature
      .split(/\s+/)
      .map((part) => part.replace(/^v1,/, "").trim())
      .filter(Boolean);

    for (const key of candidateKeys) {
      const expectedBase64 = createHmac("sha256", key)
        .update(signedContent)
        .digest("base64");
      const expectedHex = createHmac("sha256", key)
        .update(signedContent)
        .digest("hex");

      for (const sig of signatures) {
        if (safeEqual(expectedBase64, sig) || safeEqual(expectedHex, sig)) {
          return true;
        }
      }
    }
    return false;
  }

  // 2) Legacy x-whop-signature header (hex HMAC-SHA256 of rawBody)
  const legacySig = headers.get("x-whop-signature");
  if (legacySig) {
    const normalized = legacySig.replace(/^sha256=/i, "").trim();
    for (const key of candidateKeys) {
      const expectedHex = createHmac("sha256", key)
        .update(rawBody)
        .digest("hex");
      if (safeEqual(expectedHex, normalized)) {
        return true;
      }
    }
  }

  return false;
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const rawBody = await request.text();

    if (!verifyWhopSignature(rawBody, request.headers)) {
      return NextResponse.json(
        { error: "Invalid Whop webhook signature" },
        { status: 400 }
      );
    }

    let payload: WhopWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as WhopWebhookPayload;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const eventType = String(
      payload.action || payload.type || payload.event || ""
    )
      .trim()
      .toLowerCase();

    const eventId =
      request.headers.get("webhook-id") ||
      payload.id ||
      (payload.data?.id ? `whop_${eventType}_${payload.data.id}` : null);

    if (eventId) {
      const existing = await sql`
        SELECT event_id FROM webhook_events WHERE event_id = ${eventId} LIMIT 1
      `;
      if (existing.length > 0) {
        return NextResponse.json({ received: true, duplicate: true });
      }

      await sql`
        INSERT INTO webhook_events (event_id, provider, event_type, payload)
        VALUES (${eventId}, 'whop', ${eventType || null}, ${JSON.stringify(payload)}::jsonb)
        ON CONFLICT (event_id) DO NOTHING
      `;
    }

    const metaUserId =
      payload.data?.metadata?.userId || payload.data?.metadata?.user_id || null;
    const email =
      payload.data?.user?.email ||
      payload.data?.email ||
      payload.data?.customer_email ||
      payload.data?.membership?.user?.email ||
      null;

    let userId: string | null = null;
    if (metaUserId) {
      const rows = await sql`
        SELECT id FROM users WHERE id = ${metaUserId} LIMIT 1
      `;
      if (rows[0]?.id) userId = String(rows[0].id);
    }
    if (!userId && email) {
      const rows = await sql`
        SELECT id FROM users WHERE LOWER(email) = LOWER(${email.trim()}) LIMIT 1
      `;
      if (rows[0]?.id) userId = String(rows[0].id);
    }

    if (!userId) {
      return NextResponse.json({ received: true, unmatched: true });
    }

    const isActivationEvent =
      eventType === "payment.succeeded" ||
      eventType === "membership.went_valid" ||
      eventType === "membership.activated" ||
      eventType === "membership_activated" ||
      eventType === "invoice.paid";

    const isDeactivationEvent =
      eventType === "membership.went_invalid" ||
      eventType === "membership.deactivated" ||
      eventType === "membership_deactivated" ||
      eventType === "payment.refunded";

    if (isActivationEvent) {
      await sql`
        UPDATE users
        SET
          plan = 'plus',
          plan_status = 'active',
          plan_currency = 'USD',
          plan_started_at = NOW(),
          plan_expires_at = NOW() + INTERVAL '30 days',
          prompts_used_cycle = 0,
          cycle_started_at = NOW()
        WHERE id = ${userId}
      `;

      const pendingRows = await sql`
        SELECT id FROM payments
        WHERE user_id = ${userId} AND provider = 'whop' AND status = 'pending'
        ORDER BY created_at DESC
        LIMIT 1
      `;

      const whopRef = payload.data?.id || eventId || `whop_${Date.now()}`;
      if (pendingRows[0]?.id) {
        await sql`
          UPDATE payments
          SET
            status = 'paid',
            safepay_ref = ${whopRef},
            paid_at = NOW(),
            updated_at = NOW()
          WHERE id = ${pendingRows[0].id}
        `;
      } else {
        await sql`
          INSERT INTO payments (
            user_id,
            order_id,
            tracker,
            provider,
            plan,
            amount,
            currency,
            status,
            safepay_ref,
            paid_at
          )
          VALUES (
            ${userId},
            ${`whop_${Date.now()}`},
            ${whopRef},
            'whop',
            'plus',
            ${PLUS_PRICING.USD.amountMinor},
            'USD',
            'paid',
            ${whopRef},
            NOW()
          )
        `;
      }
    } else if (isDeactivationEvent) {
      await sql`
        UPDATE users
        SET plan = 'free', plan_status = 'expired'
        WHERE id = ${userId}
      `;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("POST /api/webhooks/whop error:", error);
    return NextResponse.json(
      { error: "Whop webhook processing failed" },
      { status: 500 }
    );
  }
}
