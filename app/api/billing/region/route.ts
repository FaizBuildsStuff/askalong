import { NextResponse } from "next/server";

import { detectCurrencyFromHeaders, PLUS_PRICING } from "@/lib/billing";

export async function GET(request: Request) {
  const currency = detectCurrencyFromHeaders(request.headers);
  return NextResponse.json({
    currency,
    pricing: PLUS_PRICING[currency],
  });
}
