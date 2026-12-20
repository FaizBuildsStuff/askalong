"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Lock, ShieldCheck } from "lucide-react";
import { WhopCheckoutEmbed } from "@whop/checkout/react";

import { BrandMark } from "@/components/brand-logo";
import { Skeleton } from "@/components/ui/skeleton";

const PLAN_ID =
  process.env.NEXT_PUBLIC_WHOP_PLAN_ID || "plan_lWSZXXE19GAPl";

function StripeStyleCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get("order_id") || "";
  const initialSessionId = searchParams.get("session_id") || "";
  const queryEmail = searchParams.get("email") || "";

  const [orderId, setOrderId] = useState(initialOrderId);
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [userEmail, setUserEmail] = useState(queryEmail);
  const [redirectUrl, setRedirectUrl] = useState<string | undefined>(undefined);
  const [initializing, setInitializing] = useState(!initialSessionId);

  useEffect(() => {
    const origin = window.location.origin;
    setRedirectUrl(
      orderId
        ? `${origin}/billing/success?order_id=${encodeURIComponent(orderId)}`
        : `${origin}/billing/success`
    );
  }, [orderId]);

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

    if (initialSessionId) {
      setInitializing(false);
      return;
    }

    let cancelled = false;
    async function ensureSession() {
      try {
        const res = await fetch("/api/billing/checkout", { method: "POST" });
        if (res.ok) {
          const data = (await res.json()) as {
            sessionId?: string | null;
            orderId?: string;
          };
          if (!cancelled) {
            if (data.sessionId) setSessionId(data.sessionId);
            if (data.orderId) setOrderId(data.orderId);
          }
        }
      } catch {
        // Fallback to planId embed if session creation fails
      } finally {
        if (!cancelled) setInitializing(false);
      }
    }

    void ensureSession();
    return () => {
      cancelled = true;
    };
  }, [initialSessionId, queryEmail]);

  const embedCommonProps = {
    theme: "light" as const,
    hidePrice: true,
    skipRedirect: true,
    returnUrl: redirectUrl,
    prefill: userEmail ? { email: userEmail } : undefined,
    themeOptions: {
      accentColor: "#0a2540",
      backgroundColor: "#ffffff",
      borderRadius: 8,
      buttonText: "Subscribe",
    },
    onComplete: () => {
      const target = orderId
        ? `/billing/success?order_id=${encodeURIComponent(orderId)}`
        : "/billing/success";
      router.push(target);
    },
    fallback: (
      <div className="space-y-4 p-5">
        <Skeleton className="h-10 w-full rounded-lg bg-[#f1f5f9]" />
        <Skeleton className="h-10 w-full rounded-lg bg-[#f1f5f9]" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-10 w-full rounded-lg bg-[#f1f5f9]" />
          <Skeleton className="h-10 w-full rounded-lg bg-[#f1f5f9]" />
        </div>
        <Skeleton className="h-11 w-full rounded-lg bg-[#e2e8f0]" />
      </div>
    ),
  };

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
              Powered by <strong className="font-medium text-[#697386]">Whop</strong>
            </span>
            <span>·</span>
            <span>Terms</span>
            <span>·</span>
            <span>Privacy</span>
          </div>
        </div>
      </aside>

      {/* Right half — Stripe-styled Whop Payment Form */}
      <main className="flex flex-col justify-center bg-white px-6 py-8 sm:px-12 lg:items-start lg:py-14 lg:pl-16 lg:shadow-[-8px_0_32px_rgba(10,37,64,0.03)]">
        <div className="w-full max-w-[420px]">
          <div className="mb-5 flex items-center justify-between">
            <h1 className="text-[16px] font-semibold tracking-tight text-[#0a2540]">
              Payment details
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#f7f9fc] px-2.5 py-1 text-[11px] font-medium text-[#425466] ring-1 ring-[#e6ebf1]">
              <ShieldCheck className="size-3 text-[#2563eb]" />
              256-bit SSL
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#e6ebf1] bg-white p-1 shadow-[0_2px_12px_rgba(10,37,64,0.05)]">
            {initializing ? (
              embedCommonProps.fallback
            ) : sessionId ? (
              <WhopCheckoutEmbed sessionId={sessionId} {...embedCommonProps} />
            ) : (
              <WhopCheckoutEmbed planId={PLAN_ID} {...embedCommonProps} />
            )}
          </div>

          <p className="mt-4 text-center text-[11.5px] leading-relaxed text-[#8792a2]">
            By subscribing, you authorize AskAlong to charge $9.99 monthly until
            you cancel in Settings.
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
