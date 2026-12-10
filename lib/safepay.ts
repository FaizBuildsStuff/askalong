import { createHmac, timingSafeEqual } from "crypto";

export type SafepayEnvironment = "sandbox" | "production";

export interface SafepayConfig {
  environment: SafepayEnvironment;
  apiBaseUrl: string;
  checkoutBaseUrl: string;
  apiKey: string;
  v1Secret: string;
  webhookSecret: string;
  appUrl: string;
}

export function getSafepayConfig(): SafepayConfig {
  const envRaw = (process.env.SAFEPAY_ENV || "sandbox").trim().toLowerCase();
  const environment: SafepayEnvironment =
    envRaw === "production" ? "production" : "sandbox";

  const apiBaseUrl =
    environment === "production"
      ? "https://api.getsafepay.com"
      : "https://sandbox.api.getsafepay.com";

  const checkoutBaseUrl =
    environment === "production"
      ? "https://getsafepay.com/checkout/pay"
      : "https://sandbox.api.getsafepay.com/checkout/pay";

  const apiKey = (process.env.SAFEPAY_API_KEY || "").trim();
  const v1Secret = (process.env.SAFEPAY_V1_SECRET || "").trim();
  const webhookSecret = (process.env.SAFEPAY_WEBHOOK_SECRET || "").trim();
  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  )
    .trim()
    .replace(/\/+$/, "");

  return {
    environment,
    apiBaseUrl,
    checkoutBaseUrl,
    apiKey,
    v1Secret,
    webhookSecret,
    appUrl,
  };
}

export interface CreateCheckoutInput {
  amountMajor: number;
  currency: "PKR" | "USD";
  orderId: string;
  redirectUrl: string;
  cancelUrl: string;
}

export interface CreateCheckoutResult {
  tracker: string;
  checkoutUrl: string;
}

export async function createSafepayCheckout(
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  const config = getSafepayConfig();
  if (!config.apiKey) {
    throw new Error(
      "SAFEPAY_API_KEY is not configured in .env.local."
    );
  }

  const initRes = await fetch(`${config.apiBaseUrl}/order/v1/init`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client: config.apiKey,
      amount: input.amountMajor,
      currency: input.currency,
      environment: config.environment,
    }),
  });

  const initData = (await initRes.json().catch(() => ({}))) as {
    data?: { token?: string };
    status?: { errors?: string[]; message?: string };
    message?: string;
  };

  const tracker = initData?.data?.token?.trim();
  if (!initRes.ok || !tracker) {
    const errMsg =
      initData?.status?.errors?.join(", ") ||
      initData?.status?.message ||
      initData?.message ||
      `Safepay init failed (${initRes.status})`;
    throw new Error(errMsg);
  }

  const url = new URL(config.checkoutBaseUrl);
  url.searchParams.set("beacon", tracker);
  url.searchParams.set("cancel_url", input.cancelUrl);
  url.searchParams.set("env", config.environment);
  url.searchParams.set("order_id", input.orderId);
  url.searchParams.set("redirect_url", input.redirectUrl);
  url.searchParams.set("source", "custom");
  url.searchParams.set("webhooks", "true");

  return {
    tracker,
    checkoutUrl: url.toString(),
  };
}

export interface SafepayTrackerStatus {
  paid: boolean;
  state: string;
  ref: string | null;
}

/**
 * Verifies a Safepay tracker directly against Safepay's /order/v1/{tracker} API.
 */
export async function fetchSafepayTrackerStatus(
  tracker: string
): Promise<SafepayTrackerStatus> {
  const config = getSafepayConfig();
  if (!config.apiKey && !config.v1Secret) {
    throw new Error("Safepay API credentials are not configured.");
  }

  const res = await fetch(
    `${config.apiBaseUrl}/order/v1/${encodeURIComponent(tracker)}`,
    {
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    return { paid: false, state: `HTTP_${res.status}`, ref: null };
  }

  const payload = (await res.json().catch(() => ({}))) as {
    data?: {
      client?: string;
      state?: string;
      status?: string;
      reference?: string;
      transaction?: {
        token?: string;
        reference?: string;
        signature?: string;
      } | null;
    };
  };

  if (
    config.apiKey &&
    payload?.data?.client &&
    payload.data.client !== config.apiKey
  ) {
    return { paid: false, state: "CLIENT_MISMATCH", ref: null };
  }

  const state = String(
    payload?.data?.state || payload?.data?.status || ""
  ).toUpperCase();
  const hasTransaction = Boolean(payload?.data?.transaction?.token);
  const paid =
    hasTransaction &&
    (state === "TRACKER_ENDED" ||
      state === "TRACKER_PAID" ||
      state === "PAID" ||
      state === "COMPLETED");

  return {
    paid,
    state: state || "UNKNOWN",
    ref:
      payload?.data?.transaction?.reference ??
      payload?.data?.transaction?.token ??
      payload?.data?.reference ??
      null,
  };
}

function safeCompareHex(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || !cleanB || cleanA.length !== cleanB.length) return false;
  return timingSafeEqual(Buffer.from(cleanA, "utf8"), Buffer.from(cleanB, "utf8"));
}

/**
 * Verifies Safepay's X-SFPY-SIGNATURE header.
 * Supports:
 * 1. Safepay v1 Node SDK format: HMAC-SHA512 of JSON.stringify(payload.data)
 * 2. HMAC-SHA256 of rawBody
 * 3. HMAC-SHA256 of `${timestamp}.${rawBody}`
 */
export function verifySafepayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null
): boolean {
  const { webhookSecret } = getSafepayConfig();
  if (!webhookSecret || !signatureHeader) {
    return false;
  }

  const provided = signatureHeader.replace(/^sha256=|^sha512=/i, "").trim();

  // 1. Safepay Node SDK v1 format: HMAC-SHA512 of JSON.stringify(payload.data)
  try {
    const parsed = JSON.parse(rawBody) as { data?: unknown };
    if (parsed && parsed.data !== undefined) {
      const sha512DataDigest = createHmac("sha512", webhookSecret)
        .update(Buffer.from(JSON.stringify(parsed.data)))
        .digest("hex");
      if (safeCompareHex(sha512DataDigest, provided)) {
        return true;
      }
    }
  } catch {
    // Ignore JSON parse error here; caller validates JSON separately
  }

  // 2. Direct raw body HMAC-SHA256
  const rawDigest = createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");
  if (safeCompareHex(rawDigest, provided)) {
    return true;
  }

  // 3. Timestamp-prefixed HMAC-SHA256 (`X-SFPY-TIMESTAMP.rawBody`)
  if (timestampHeader) {
    const tsDigest = createHmac("sha256", webhookSecret)
      .update(`${timestampHeader}.${rawBody}`, "utf8")
      .digest("hex");
    if (safeCompareHex(tsDigest, provided)) {
      return true;
    }
  }

  return false;
}
