"use client";

import { useRouter } from "next/navigation";
import { XCircle, ArrowLeft } from "lucide-react";

import { BrandMark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

export default function BillingCancelPage() {
  const router = useRouter();
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-[440px] rounded-2xl border border-border bg-card p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.08)] sm:p-8">
        <div className="mb-6 inline-flex items-center gap-2 text-xs font-medium tracking-tight text-muted-foreground">
          <BrandMark className="size-4 text-foreground" />
          <span>AskAlong Billing</span>
        </div>

        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <XCircle className="size-6" />
        </div>

        <h1 className="mt-4 text-xl font-semibold tracking-tight">
          Checkout canceled
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          No charges were made. You can upgrade to AskAlong Plus anytime from
          Plans or Settings → Usage & Billing.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            type="button"
            onClick={() => router.push("/")}
            className="h-10 w-full rounded-xl font-medium"
          >
            <ArrowLeft className="mr-1.5 size-4" />
            Return to AskAlong
          </Button>
        </div>
      </div>
    </div>
  );
}
