import { NextResponse } from "next/server";

import { activatePlusForOrder } from "@/lib/billing";
import { sql } from "@/lib/db";
import { verifySafepayWebhookSignature } from "@/lib/safepay";
import { ensureSchema } from "@/lib/schema";

interface SafepayWebhookPayload {
  event?: string;
  eventType?: string;
  type?: string;
  data?: {
    tracker?: string;
    token?: string;
    order_id?: string;
    orderId?: string;
    reference?: string;
    state?: string;
    metadata?: {
      orderId?: string;
      order_id?: string;
    };
  };
  tracker?: string;
  orderId?: string;
  order_id?: string;
}

export async function POST(request: Request) {
  try {
    await ensureSchema();

    const rawBody = await request.text();
    const signature = request.headers.get("x-sfpy-signature");
    const timestamp = request.headers.get("x-sfpy-timestamp");
    const eventId = request.headers.get("x-sfpy-event-id");
    const headerEventType = request.headers.get("x-sfpy-event-type");

    if (!verifySafepayWebhookSignature(rawBody, signature, timestamp)) {
      return NextResponse.json(
        { error: "Invalid Safepay webhook signature" },
        { status: 400 }
      );
    }

    let payload: SafepayWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as SafepayWebhookPayload;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const eventType = String(
      headerEventType || payload.eventType || payload.event || payload.type || ""
    ).toLowerCase();

    if (eventId) {
      const existing = await sql`
        SELECT event_id FROM webhook_events WHERE event_id = ${eventId} LIMIT 1
      `;
      if (existing.length > 0) {
        return NextResponse.json({ received: true, duplicate: true });
      }

      await sql`
        INSERT INTO webhook_events (event_id, provider, event_type, payload)
        VALUES (${eventId}, 'safepay', ${eventType || null}, ${JSON.stringify(payload)}::jsonb)
        ON CONFLICT (event_id) DO NOTHING
      `;
    }

    const tracker =
      payload.data?.tracker ||
      payload.data?.token ||
      payload.tracker ||
      null;
    const orderId =
      payload.data?.metadata?.orderId ||
      payload.data?.metadata?.order_id ||
      payload.data?.orderId ||
      payload.data?.order_id ||
      payload.orderId ||
      payload.order_id ||
      null;
    const safepayRef = payload.data?.reference || null;
    const state = String(payload.data?.state || "").toUpperCase();

    const isPaidEvent =
      eventType === "payment.completed" ||
      eventType === "order:completed" ||
      eventType === "payment.succeeded" ||
      state === "TRACKER_PAID" ||
      state === "PAID" ||
      (state === "TRACKER_ENDED" && Boolean(safepayRef || payload.data?.token));

    const isFailedEvent =
      eventType === "payment.failed" ||
      eventType === "order:failed" ||
      state === "FAILED";

    if (isPaidEvent) {
      await activatePlusForOrder({ orderId, tracker, safepayRef });
    } else if (isFailedEvent && (orderId || tracker)) {
      if (orderId) {
        await sql`
          UPDATE payments
          SET status = 'failed', updated_at = NOW()
          WHERE order_id = ${orderId} AND status = 'pending'
        `;
      } else if (tracker) {
        await sql`
          UPDATE payments
          SET status = 'failed', updated_at = NOW()
          WHERE tracker = ${tracker} AND status = 'pending'
        `;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("POST /api/webhooks/safepay error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
