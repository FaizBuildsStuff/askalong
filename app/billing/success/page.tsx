"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  ArrowRight,
  Sparkles,
  ShieldCheck,
} from "lucide-react";

import { BrandMark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

interface VerifyResponse {
  verified?: boolean;
  status?: string;
  orderId?: string;
  amountFormatted?: string;
  currency?: string;
  paidAt?: string | null;
  plan?: string;
  planExpiresAt?: string | null;
  error?: string;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "30 days from today";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "30 days from today";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function BillingSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tracker = searchParams.get("tracker") || searchParams.get("beacon");
  const rawOrderId = searchParams.get("order_id");
  const orderId = rawOrderId ? rawOrderId.split("?")[0] : null;

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      if (!tracker && !orderId) {
        setError("Missing payment reference in URL.");
        setLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/billing/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tracker, orderId }),
        });
        const data = (await res.json().catch(() => ({}))) as VerifyResponse;

        if (!cancelled) {
          if (!res.ok) {
            setError(data.error || "Unable to verify payment.");
          } else {
            setResult(data);
          }
        }
      } catch {
        if (!cancelled) {
          setError("Network error while verifying payment.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, [tracker, orderId]);

  const isPaid = Boolean(result?.verified || result?.status === "paid");

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-[460px] rounded-2xl border border-border bg-card p-6 shadow-[0_20px_60px_rgba(0,0,0,0.08)] sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-tight text-muted-foreground">
            <BrandMark className="size-4 text-foreground" />
            <span>AskAlong Billing</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            <ShieldCheck className="size-3" />
            Safepay
          </span>
        </div>

        {loading ? (
          <div className="py-8 text-center">
            <Loader2 className="mx-auto size-8 animate-spin text-muted-foreground" />
            <h1 className="mt-4 text-lg font-semibold tracking-tight">
              Confirming your payment...
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Verifying your transaction with Safepay. This takes a moment.
            </p>
          </div>
        ) : error ? (
          <div className="py-4 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" />
            </div>
            <h1 className="mt-4 text-lg font-semibold tracking-tight">
              Verification pending
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{error}</p>
            <div className="mt-6 flex flex-col gap-2">
              <Button
                type="button"
                onClick={() => router.push("/")}
                className="w-full rounded-xl"
              >
                Return to AskAlong
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-start gap-3.5">
              <div
                className={`flex size-11 shrink-0 items-center justify-center rounded-full ${
                  isPaid
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                }`}
              >
                {isPaid ? (
                  <CheckCircle2 className="size-6" />
                ) : (
                  <Sparkles className="size-5" />
                )}
              </div>

              <div>
                <h1 className="text-xl font-semibold tracking-tight">
                  {isPaid ? "Welcome to AskAlong Plus" : "Payment processing"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isPaid
                    ? "Your 500 monthly AI prompts are now active."
                    : "Your payment is being confirmed by Safepay. Your plan will activate automatically."}
                </p>
              </div>
            </div>

            <div className="mt-6 divide-y divide-border/70 rounded-xl border border-border/80 bg-background/60 text-xs">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-muted-foreground">Plan</span>
                <span className="font-medium">AskAlong Plus (500 prompts/mo)</span>
              </div>
              {result?.orderId && (
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-muted-foreground">Order ID</span>
                  <span className="font-mono text-[11px]">{result.orderId}</span>
                </div>
              )}
              {result?.amountFormatted && (
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-semibold tabular-nums">
                    {result.amountFormatted}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-muted-foreground">Next quota reset</span>
                <span className="font-medium">
                  {formatDate(result?.planExpiresAt)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <Button
                type="button"
                onClick={() => router.push("/")}
                className="h-10 w-full rounded-xl font-medium"
              >
                Start using AskAlong Plus
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
              <p className="text-center text-[11px] text-muted-foreground">
                View your usage, quota reset, and invoices anytime in Settings → Usage & Billing.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BillingSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <BillingSuccessContent />
    </Suspense>
  );
}
