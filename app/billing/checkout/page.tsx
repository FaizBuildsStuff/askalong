"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { BrandMark } from "@/components/brand-logo";

const FALLBACK_PLAN_ID =
  process.env.NEXT_PUBLIC_WHOP_PLAN_ID || "plan_lWSZXXE19GAPl";

function StripeStyleCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryOrderId = searchParams.get("order_id") || "";
  const queryWhopUrl = searchParams.get("whop_url") || "";
  const queryEmail = searchParams.get("email") || "";

  const [userEmail, setUserEmail] = useState(queryEmail);
  const [whopUrl, setWhopUrl] = useState(queryWhopUrl);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (!queryEmail) {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { user?: { email?: string } | null } | null) => {
          if (data?.user?.email) {
            setUserEmail(data.user.email);
          }
        })
        .catch(() => {
          // ignore
        });
    }
  }, [queryEmail]);

  async function handleProceedToPayment() {
    if (redirecting) return;
    setRedirecting(true);

    try {
      if (whopUrl) {
        window.location.href = whopUrl;
        return;
      }

      const res = await fetch("/api/billing/checkout", { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { purchaseUrl?: string };
        if (data.purchaseUrl) {
          window.location.href = data.purchaseUrl;
          return;
        }
      }
    } catch {
      // fallback below
    }

    const fallback = new URL(`https://whop.com/checkout/${FALLBACK_PLAN_ID}`);
    if (userEmail) {
      fallback.searchParams.set("email", userEmail);
    }
    window.location.href = fallback.toString();
  }

  return (
    <div className="grid min-h-dvh w-full grid-cols-1 bg-white text-[#0a2540] antialiased lg:grid-cols-2">
      {/* Left half — Stripe-style Order Summary */}
      <aside className="flex flex-col bg-[#f7f9fc] px-6 py-8 sm:px-12 lg:items-end lg:border-r lg:border-[#e6ebf1] lg:py-14 lg:pr-16">
        <div className="flex w-full max-w-[400px] flex-1 flex-col justify-between">
          <div>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="group inline-flex items-center gap-2 text-sm font-medium text-[#425466] transition-colors hover:text-[#0a2540]"
            >
              <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
              <span className="inline-flex items-center gap-1.5 font-semibold tracking-tight text-[#0a2540]">
                <BrandMark
                  className="size-4 text-[#0a2540]"
                  accentClassName="text-[#2563eb]"
                />
                askalong
              </span>
            </button>

            <div className="mt-10">
              <p className="text-[14px] font-medium text-[#425466]">
                Subscribe to AskAlong Plus
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-[40px] font-semibold leading-none tracking-[-0.03em] text-[#0a2540] tabular-nums">
                  $9.99
                </span>
                <span className="text-[13px] leading-tight text-[#697386]">
                  per
                  <br />
                  month
                </span>
              </div>
            </div>

            {/* Line item */}
            <div className="mt-8 space-y-4 border-t border-[#e6ebf1] pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#e6ebf1] bg-white shadow-2xs">
                    <BrandMark
                      className="size-5 text-[#0a2540]"
                      accentClassName="text-[#2563eb]"
                    />
                  </div>
                  <div>
                    <p className="text-[14px] font-medium text-[#0a2540]">
                      AskAlong Plus
                    </p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-[#697386]">
                      400 monthly AI prompts, web research &amp; Live Inbox Copilot
                    </p>
                  </div>
                </div>
                <span className="text-[14px] font-medium text-[#0a2540] tabular-nums">
                  $9.99
                </span>
              </div>

              <ul className="space-y-1.5 pl-[52px] text-[12px] text-[#425466]">
                <li className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-[#2563eb]" />
                  <span>400 monthly prompts (resets every 30 days)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-[#2563eb]" />
                  <span>Fiverr &amp; Upwork SEO + competitor research</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="size-3.5 shrink-0 text-[#2563eb]" />
                  <span>Cancel anytime from Settings</span>
                </li>
              </ul>
            </div>

            {/* Totals breakdown */}
            <div className="mt-8 space-y-3 border-t border-[#e6ebf1] pt-5 text-[13px]">
              <div className="flex items-center justify-between text-[#425466]">
                <span>Subtotal</span>
                <span className="font-medium text-[#0a2540] tabular-nums">
                  $9.99
                </span>
              </div>
              <div className="flex items-center justify-between text-[#697386]">
                <span>Tax</span>
                <span className="tabular-nums">$0.00</span>
              </div>
              <div className="flex items-center justify-between border-t border-[#e6ebf1] pt-3 text-[15px] font-semibold text-[#0a2540]">
                <span>Total due today</span>
                <span className="tabular-nums">$9.99</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#8792a2]">
            <span className="inline-flex items-center gap-1">
              <Lock className="size-3" />
              Powered by{" "}
              <strong className="font-medium text-[#697386]">Whop</strong>
            </span>
            <span>·</span>
            <span>Terms</span>
            <span>·</span>
            <span>Privacy</span>
          </div>
        </div>
      </aside>

      {/* Right half — Stripe-style Payment Confirmation */}
      <main className="flex flex-col justify-center bg-white px-6 py-8 sm:px-12 lg:items-start lg:py-14 lg:pl-16 lg:shadow-[-8px_0_32px_rgba(10,37,64,0.03)]">
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-[18px] font-semibold tracking-tight text-[#0a2540]">
              Complete your subscription
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#f7f9fc] px-2.5 py-1 text-[11px] font-medium text-[#425466] ring-1 ring-[#e6ebf1]">
              <ShieldCheck className="size-3 text-[#2563eb]" />
              256-bit SSL
            </span>
          </div>

          <div className="space-y-5 rounded-xl border border-[#e6ebf1] bg-white p-6 shadow-[0_2px_12px_rgba(10,37,64,0.05)]">
            {/* Account email */}
            <div>
              <label className="block text-[12px] font-medium text-[#425466]">
                Account email
              </label>
              <div className="mt-1.5 flex h-10 items-center gap-2.5 rounded-lg border border-[#e6ebf1] bg-[#f7f9fc] px-3 text-[13.5px] text-[#0a2540]">
                <Mail className="size-4 shrink-0 text-[#697386]" />
                <span className="truncate font-medium">
                  {userEmail || "Your signed-in account"}
                </span>
              </div>
              <p className="mt-1.5 text-[11.5px] text-[#697386]">
                Your AskAlong Plus plan activates automatically for this account.
              </p>
            </div>

            {/* Accepted payment methods */}
            <div>
              <label className="block text-[12px] font-medium text-[#425466]">
                Payment methods
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#e6ebf1] bg-white px-3 py-2.5">
                <CreditCard className="size-4 shrink-0 text-[#425466]" />
                <span className="text-[13px] font-medium text-[#0a2540]">
                  Card, Apple Pay, Google Pay &amp; Link
                </span>
                <div className="ml-auto flex items-center gap-1 text-[10px] font-semibold text-[#697386]">
                  <span className="rounded border border-[#e6ebf1] bg-[#f7f9fc] px-1.5 py-0.5">
                    VISA
                  </span>
                  <span className="rounded border border-[#e6ebf1] bg-[#f7f9fc] px-1.5 py-0.5">
                    MC
                  </span>
                </div>
              </div>
            </div>

            {/* Reference */}
            {queryOrderId && (
              <div className="flex items-center justify-between rounded-lg bg-[#f7f9fc] px-3 py-2 text-[11.5px] text-[#697386]">
                <span>Order reference</span>
                <span className="font-mono text-[#425466]">{queryOrderId}</span>
              </div>
            )}

            {/* Primary Stripe-style CTA */}
            <button
              type="button"
              disabled={redirecting}
              onClick={() => void handleProceedToPayment()}
              className="group flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0a2540] px-4 text-[14px] font-medium text-white shadow-xs transition-all hover:bg-[#133454] active:scale-[0.99] disabled:opacity-60"
            >
              {redirecting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Opening secure checkout...</span>
                </>
              ) : (
                <>
                  <Lock className="size-3.5 opacity-80" />
                  <span>Pay $9.99 &amp; Subscribe</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </div>

          <p className="mt-4 text-center text-[11.5px] leading-relaxed text-[#8792a2]">
            You&apos;ll complete payment on Whop&apos;s encrypted checkout and return
            automatically to AskAlong. Cancel anytime in Settings.
          </p>
        </div>
      </main>
    </div>
  );
}

export default function BillingCheckoutPage() {
  return (
    <Suspense fallback={null}>
      <StripeStyleCheckoutContent />
    </Suspense>
  );
}
