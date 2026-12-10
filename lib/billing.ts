import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export type PlanTier = "guest" | "free" | "plus";
export type BillingCurrency = "PKR" | "USD";

export const FREE_PROMPT_LIMIT = 5;
export const PLUS_MONTHLY_PROMPT_LIMIT = 500;

export const PLUS_PRICING: Record<
  BillingCurrency,
  {
    currency: BillingCurrency;
    /** Amount in minor units (paisa for PKR, cents for USD) */
    amountMinor: number;
    /** Amount in major units for Safepay /order/v1/init */
    amountMajor: number;
    displayPrice: string;
    periodLabel: string;
    regionLabel: string;
  }
> = {
  PKR: {
    currency: "PKR",
    amountMinor: 280000,
    amountMajor: 2800,
    displayPrice: "Rs 2,800",
    periodLabel: "/month",
    regionLabel: "Pakistan (PKR)",
  },
  USD: {
    currency: "USD",
    amountMinor: 999,
    amountMajor: 9.99,
    displayPrice: "$9.99",
    periodLabel: "/month",
    regionLabel: "International (USD)",
  },
};

export function detectCurrencyFromHeaders(headers: Headers): BillingCurrency {
  const country = (
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    ""
  )
    .trim()
    .toUpperCase();

  if (country === "PK") {
    return "PKR";
  }

  const acceptLang = (headers.get("accept-language") || "").toLowerCase();
  if (acceptLang.includes("-pk") || acceptLang.includes("ur-pk")) {
    return "PKR";
  }

  return "USD";
}

export function formatMoney(amountMinor: number, currency: string): string {
  const upper = currency.toUpperCase();
  const major = amountMinor / 100;
  if (upper === "PKR") {
    return `Rs ${Math.round(major).toLocaleString("en-PK")}`;
  }
  return `$${major.toFixed(2)}`;
}

export interface UserBillingState {
  plan: PlanTier;
  planStatus: string;
  planCurrency: BillingCurrency;
  planStartedAt: string | null;
  planExpiresAt: string | null;
  promptsUsed: number;
  promptLimit: number;
  billingCycleStart: string;
  billingCycleEnd: string;
}

/**
 * Loads the user's current plan & quota state, automatically resetting
 * the 30-day cycle if a Plus user's cycle has rolled over or downgrading
 * an expired Plus plan.
 */
export async function getUserBillingState(
  userId: string | null,
  guestId: string | null
): Promise<UserBillingState> {
  await ensureSchema();

  const now = new Date();
  const defaultCycleStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );
  const defaultCycleEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  );

  if (!userId) {
    let guestPrompts = 0;
    if (guestId) {
      const rows = await sql`
        SELECT messages
        FROM chat_sessions
        WHERE guest_id = ${guestId} AND user_id IS NULL
      `;
      for (const row of rows) {
        if (Array.isArray(row.messages)) {
          for (const m of row.messages as Array<{ role?: string }>) {
            if (m?.role === "user") guestPrompts += 1;
          }
        }
      }
    }

    return {
      plan: "guest",
      planStatus: "active",
      planCurrency: "USD",
      planStartedAt: null,
      planExpiresAt: null,
      promptsUsed: guestPrompts,
      promptLimit: FREE_PROMPT_LIMIT,
      billingCycleStart: defaultCycleStart.toISOString(),
      billingCycleEnd: defaultCycleEnd.toISOString(),
    };
  }

  const userRows = await sql`
    SELECT
      plan,
      plan_status,
      plan_currency,
      plan_started_at,
      plan_expires_at,
      prompts_used_lifetime,
      prompts_used_cycle,
      cycle_started_at
    FROM users
    WHERE id = ${userId}
    LIMIT 1
  `;

  const row = userRows[0];
  if (!row) {
    return {
      plan: "free",
      planStatus: "active",
      planCurrency: "USD",
      planStartedAt: null,
      planExpiresAt: null,
      promptsUsed: 0,
      promptLimit: FREE_PROMPT_LIMIT,
      billingCycleStart: defaultCycleStart.toISOString(),
      billingCycleEnd: defaultCycleEnd.toISOString(),
    };
  }

  let plan: PlanTier = row.plan === "plus" ? "plus" : "free";
  let planStatus = String(row.plan_status ?? "active");
  const planCurrency: BillingCurrency =
    row.plan_currency === "PKR" ? "PKR" : "USD";
  const planStartedAt = row.plan_started_at
    ? new Date(String(row.plan_started_at))
    : null;
  const planExpiresAt = row.plan_expires_at
    ? new Date(String(row.plan_expires_at))
    : null;

  // If Plus plan expired, downgrade to free
  if (plan === "plus" && planExpiresAt && planExpiresAt.getTime() < now.getTime()) {
    plan = "free";
    planStatus = "expired";
    await sql`
      UPDATE users
      SET plan = 'free', plan_status = 'expired'
      WHERE id = ${userId}
    `;
  }

  // Also count existing user messages in chat_sessions so legacy prompts before
  // counter tracking are still respected.
  const sessionRows = await sql`
    SELECT messages
    FROM chat_sessions
    WHERE user_id = ${userId}
  `;
  let sessionPromptCount = 0;
  for (const sRow of sessionRows) {
    if (Array.isArray(sRow.messages)) {
      for (const m of sRow.messages as Array<{ role?: string }>) {
        if (m?.role === "user") sessionPromptCount += 1;
      }
    }
  }

  if (plan === "plus") {
    const promptsUsedCycle = Number(row.prompts_used_cycle ?? 0);
    const cycleStart = row.cycle_started_at
      ? new Date(String(row.cycle_started_at))
      : planStartedAt ?? defaultCycleStart;
    const cycleEnd =
      planExpiresAt ??
      new Date(cycleStart.getTime() + 30 * 24 * 60 * 60 * 1000);

    return {
      plan: "plus",
      planStatus,
      planCurrency,
      planStartedAt: planStartedAt ? planStartedAt.toISOString() : null,
      planExpiresAt: planExpiresAt ? planExpiresAt.toISOString() : null,
      promptsUsed: promptsUsedCycle,
      promptLimit: PLUS_MONTHLY_PROMPT_LIMIT,
      billingCycleStart: cycleStart.toISOString(),
      billingCycleEnd: cycleEnd.toISOString(),
    };
  }

  // Free plan: 5 lifetime free prompts (cannot be bypassed by deleting chats)
  const lifetimeUsed = Math.max(
    Number(row.prompts_used_lifetime ?? 0),
    sessionPromptCount
  );

  return {
    plan: "free",
    planStatus,
    planCurrency,
    planStartedAt: planStartedAt ? planStartedAt.toISOString() : null,
    planExpiresAt: planExpiresAt ? planExpiresAt.toISOString() : null,
    promptsUsed: lifetimeUsed,
    promptLimit: FREE_PROMPT_LIMIT,
    billingCycleStart: defaultCycleStart.toISOString(),
    billingCycleEnd: defaultCycleEnd.toISOString(),
  };
}

export async function recordPromptUsage(userId: string | null): Promise<void> {
  if (!userId) return;
  await ensureSchema();
  await sql`
    UPDATE users
    SET
      prompts_used_lifetime = prompts_used_lifetime + 1,
      prompts_used_cycle = prompts_used_cycle + 1
    WHERE id = ${userId}
  `;
}

/**
 * Idempotently marks a payment as paid and activates AskAlong Plus for 30 days.
 */
export async function activatePlusForOrder(params: {
  orderId?: string | null;
  tracker?: string | null;
  safepayRef?: string | null;
}): Promise<{ activated: boolean; userId: string | null; orderId: string | null }> {
  await ensureSchema();

  const { orderId, tracker, safepayRef } = params;
  if (!orderId && !tracker) {
    return { activated: false, userId: null, orderId: null };
  }

  const paymentRows = orderId
    ? await sql`
        SELECT id, user_id, order_id, currency, status
        FROM payments
        WHERE order_id = ${orderId}
        LIMIT 1
      `
    : await sql`
        SELECT id, user_id, order_id, currency, status
        FROM payments
        WHERE tracker = ${tracker}
        LIMIT 1
      `;

  const payment = paymentRows[0];
  if (!payment) {
    return { activated: false, userId: null, orderId: null };
  }

  const userId = String(payment.user_id);
  const resolvedOrderId = String(payment.order_id);
  const currency = payment.currency === "PKR" ? "PKR" : "USD";

  if (payment.status === "paid") {
    return { activated: true, userId, orderId: resolvedOrderId };
  }

  await sql`
    UPDATE payments
    SET
      status = 'paid',
      safepay_ref = COALESCE(${safepayRef ?? null}, safepay_ref),
      paid_at = NOW(),
      updated_at = NOW()
    WHERE id = ${payment.id}
  `;

  await sql`
    UPDATE users
    SET
      plan = 'plus',
      plan_status = 'active',
      plan_currency = ${currency},
      plan_started_at = NOW(),
      plan_expires_at = NOW() + INTERVAL '30 days',
      prompts_used_cycle = 0,
      cycle_started_at = NOW()
    WHERE id = ${userId}
  `;

  return { activated: true, userId, orderId: resolvedOrderId };
}
