"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ArrowUpRight,
  Globe2,
  Zap,
  Loader2,
  ShieldCheck,
} from "lucide-react";

import { BrandMark } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type BillingCurrency = "PKR" | "USD";

interface PricingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan?: "guest" | "free" | "plus";
  onRequireAuth?: () => void;
}

const features = [
  "500 monthly AI prompts (resets every 30 days)",
  "Advanced real-time web research",
  "Platform-specific AI guidance",
  "Higher file attachment limits",
  "Priority access to new features",
];

const REGION_PRICES: Record<
  BillingCurrency,
  { price: string; period: string; label: string; badge: string }
> = {
  PKR: {
    price: "Rs 2,800",
    period: "/month",
    label: "Pakistan (PKR)",
    badge: "PKR",
  },
  USD: {
    price: "$9.99",
    period: "/month",
    label: "International (USD)",
    badge: "USD",
  },
};

const platforms = [
  {
    name: "Fiverr",
    icon: "fiverr",
    color: "#1DBF73",
    className:
      "left-[8%] top-[18%] size-[100px] -rotate-[24deg]",
  },
  {
    name: "Upwork",
    icon: "upwork",
    color: "#14A800",
    className:
      "left-[25%] top-[1%] size-[105px] rotate-[12deg]",
  },
  {
    name: "Shopify",
    icon: "shopify",
    color: "#95BF47",
    className:
      "right-[24%] top-[2%] size-[108px] -rotate-[15deg]",
  },
  {
    name: "YouTube",
    icon: "youtube",
    color: "#FF0033",
    className:
      "right-[6%] top-[18%] size-[105px] rotate-[23deg]",
  },
  {
    name: "Discord",
    icon: "discord",
    color: "#5865F2",
    className:
      "left-[1%] top-[43%] size-[110px] -rotate-[18deg]",
  },
  {
    name: "Google",
    icon: "google",
    color: "#4285F4",
    className:
      "right-[1%] top-[43%] size-[105px] rotate-[16deg]",
  },
  {
    name: "Notion",
    icon: "notion",
    color: "#202020",
    className:
      "right-[7%] bottom-[7%] size-[110px] -rotate-[18deg]",
  },
  {
    name: "Figma",
    icon: "figma",
    color: "#A259FF",
    className:
      "left-[8%] bottom-[7%] size-[100px] rotate-[20deg]",
  },
  {
    name: "GitHub",
    icon: "github",
    color: "#24292F",
    className:
      "left-[30%] -bottom-[4%] size-[105px] -rotate-[14deg]",
  },
  {
    name: "Instagram",
    icon: "instagram",
    color: "#E4405F",
    className:
      "right-[26%] -bottom-[4%] size-[100px] rotate-[22deg]",
  },
];

export function PricingDialog({
  open,
  onOpenChange,
  currentPlan = "free",
  onRequireAuth,
}: PricingDialogProps) {
  const [currency, setCurrency] = useState<BillingCurrency>("USD");
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [resolvedPlan, setResolvedPlan] = useState<"guest" | "free" | "plus">(
    currentPlan
  );
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(null);

  useEffect(() => {
    setResolvedPlan(currentPlan);
  }, [currentPlan]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function loadPlanAndRegion() {
      try {
        const usageRes = await fetch("/api/usage", { cache: "no-store" });
        if (usageRes.ok) {
          const usageData = (await usageRes.json()) as {
            usage?: {
              plan?: "guest" | "free" | "plus";
              planCurrency?: BillingCurrency;
              planExpiresAt?: string | null;
            };
          };
          if (!cancelled && usageData.usage?.plan) {
            setResolvedPlan(usageData.usage.plan);
            setPlanExpiresAt(usageData.usage.planExpiresAt ?? null);
            if (
              usageData.usage.plan === "plus" &&
              (usageData.usage.planCurrency === "PKR" ||
                usageData.usage.planCurrency === "USD")
            ) {
              setCurrency(usageData.usage.planCurrency);
              return;
            }
          }
        }
      } catch {
        // Ignore usage lookup error
      }

      try {
        const res = await fetch("/api/billing/region");
        if (res.ok) {
          const data = (await res.json()) as { currency?: BillingCurrency };
          if (!cancelled && (data.currency === "PKR" || data.currency === "USD")) {
            if (data.currency === "PKR") {
              setCurrency("PKR");
              return;
            }
          }
        }
      } catch {
        // Fallback to browser timezone/locale detection
      }

      if (cancelled) return;
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
        const lang = navigator.language || "";
        if (tz === "Asia/Karachi" || lang.toLowerCase().includes("-pk")) {
          setCurrency("PKR");
        }
      } catch {
        // Keep USD default
      }
    }

    void loadPlanAndRegion();
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function handleUpgrade() {
    if (resolvedPlan === "plus") return;
    setLoadingCheckout(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currency }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        error?: string;
        code?: string;
      };

      if (res.status === 401 || data.code === "AUTH_REQUIRED") {
        toast({
          message: "Please sign in first to upgrade to AskAlong Plus.",
          state: "info",
        });
        onOpenChange(false);
        onRequireAuth?.();
        return;
      }

      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Could not start Safepay checkout.");
      }

      window.location.href = data.checkoutUrl;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Payment initialization failed.";
      toast({ message, state: "error" });
      setLoadingCheckout(false);
    }
  }

  const activePrice = REGION_PRICES[currency];
  const isAlreadyPlus = resolvedPlan === "plus";
  const formattedExpiry = planExpiresAt
    ? new Date(planExpiresAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="
          block w-[calc(100%-24px)]
          max-w-[760px]! gap-0
          overflow-hidden rounded-[26px]
          border border-black/5
          bg-[#f5f5f7] p-0
          text-[#171717]
          shadow-[0_24px_100px_rgba(0,0,0,0.3)]
          dark:bg-[#f5f5f7]
          dark:text-[#171717]
          [&>button]:z-50
          [&>button]:text-neutral-500
        "
      >
        <div>
          {/* Introduction */}
          <div className="relative z-20 px-6 pb-1 pt-7 text-center sm:pt-8">
            <div className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-neutral-500">
              <BrandMark
                className="size-3.5 text-[#171717]"
                accentClassName="text-[#2563eb]"
              />
              AskAlong Plus
            </div>

            <DialogTitle
              className="
                mx-auto max-w-[500px]
                text-[34px] font-medium
                leading-[1.04] tracking-[-0.065em]
                text-[#171717]
                sm:text-[44px]
              "
            >
              Do more.
              <br />
              Figure out less.
            </DialogTitle>

            <DialogDescription
              className="
                mx-auto mt-3 max-w-[390px]
                text-[13px] leading-[1.6]
                text-neutral-500
              "
            >
              {isAlreadyPlus
                ? formattedExpiry
                  ? `Your AskAlong Plus subscription is active (500 prompts/month). Resets on ${formattedExpiry}.`
                  : "Your AskAlong Plus subscription is active with 500 monthly prompts."
                : "New accounts include 5 free prompts. Upgrade to Plus for 500 monthly prompts, deeper research, and priority access."}
            </DialogDescription>

            {/* Region / Currency switcher */}
            <div className="mt-4 inline-flex items-center rounded-full border border-black/10 bg-white/80 p-0.5 shadow-xs">
              {(["PKR", "USD"] as const).map((curr) => {
                const selected = currency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCurrency(curr)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                      selected
                        ? "bg-[#171717] text-white"
                        : "text-neutral-600 hover:text-[#171717]"
                    }`}
                  >
                    {curr === "PKR" ? "Pakistan (PKR)" : "International (USD)"}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pricing artwork */}
          <div className="relative mx-auto mt-1 w-full max-w-[570px] px-5 pb-6 pt-7 sm:pt-8">
            {/* Floating platform logos */}
            <div
              aria-hidden="true"
              className="
                pointer-events-none absolute
                inset-x-0 bottom-0 top-0
                scale-[0.85] sm:scale-100
              "
            >
              {platforms.map((platform) => (
                <div
                  key={platform.name}
                  className={`
                    absolute flex items-center
                    justify-center overflow-hidden
                    rounded-[28px]
                    shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),inset_0_-5px_10px_rgba(0,0,0,0.1),0_12px_25px_rgba(0,0,0,0.12)]
                    ${platform.className}
                  `}
                  style={{
                    backgroundColor: platform.color,
                  }}
                >
                  <div className="absolute inset-0 bg-linear-to-b from-white/20 to-transparent" />

                  <img
                    src={`https://cdn.simpleicons.org/${platform.icon}/ffffff`}
                    alt=""
                    draggable={false}
                    className="
                      relative z-10 size-[52%]
                      object-contain
                      drop-shadow-[0_3px_3px_rgba(0,0,0,0.1)]
                    "
                  />
                </div>
              ))}

              {/* Decorative shapes */}
              <div className="absolute left-[13%] top-[12%] size-5 rounded-full bg-[#ffc14d] shadow-lg" />
              <div className="absolute right-[13%] top-[7%] size-4 rounded-full bg-[#9f7aea] shadow-lg" />
              <div className="absolute -left-1 bottom-[24%] size-4 rounded-full bg-[#ec4899]" />
              <div className="absolute right-[3%] bottom-[22%] size-5 rounded-full bg-[#38bdf8]" />
            </div>

            {/* Main pricing card */}
            <Card
              className="
                relative z-10 mx-auto
                w-full max-w-[350px]
                gap-0 rounded-[18px]
                border border-black/5
                bg-[#fafafa] p-5
                text-[#171717]
                shadow-[0_8px_40px_rgba(0,0,0,0.13)]
                sm:p-6
                dark:bg-[#fafafa]
                dark:text-[#171717]
              "
            >
              {/* Plan name */}
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-medium text-neutral-500">
                    AskAlong Plus · {activePrice.badge}
                  </span>
                  {isAlreadyPlus && (
                    <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Active
                    </span>
                  )}
                </div>

                <div className="flex size-7 items-center justify-center rounded-lg bg-neutral-100">
                  <Zap className="size-3.5 text-neutral-700" />
                </div>
              </div>

              {/* Price */}
              <div className="flex items-baseline gap-1.5">
                <span
                  className="
                    text-[38px] font-medium
                    leading-none tracking-[-0.075em]
                    text-[#171717]
                  "
                >
                  {activePrice.price}
                </span>

                <span className="text-[12px] text-neutral-500">
                  {activePrice.period}
                </span>
              </div>

              <div className="my-4 h-px bg-neutral-200" />

              {/* Plan features */}
              <div className="space-y-2.5">
                {features.map((feature) => (
                  <div
                    key={feature}
                    className="flex items-center gap-3"
                  >
                    <div
                      className="
                        flex size-[17px] shrink-0
                        items-center justify-center
                        rounded-full bg-neutral-200/70
                      "
                    >
                      <Check className="size-3 stroke-[1.8] text-neutral-600" />
                    </div>

                    <span className="text-[12px] leading-relaxed text-neutral-600">
                      {feature}
                    </span>
                  </div>
                ))}
              </div>

              {/* Upgrade button */}
              <Button
                onClick={() => void handleUpgrade()}
                disabled={loadingCheckout || isAlreadyPlus}
                className="
                  group mt-5 h-9 w-full
                  rounded-full border-0
                  bg-[#171717] text-[12px]
                  font-medium text-white
                  shadow-[0_3px_8px_rgba(0,0,0,0.12)]
                  transition-all duration-200
                  hover:bg-neutral-800
                  active:scale-[0.98]
                  disabled:opacity-60
                  dark:bg-[#171717]
                  dark:text-white
                  dark:hover:bg-neutral-800
                "
              >
                {loadingCheckout ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Connecting to Safepay...
                  </>
                ) : isAlreadyPlus ? (
                  <>
                    <Check className="size-3.5" />
                    Plus Plan Active
                  </>
                ) : (
                  <>
                    Upgrade to Plus
                    <ArrowUpRight
                      className="
                        size-3.5 transition-transform
                        group-hover:-translate-y-0.5
                        group-hover:translate-x-0.5
                      "
                    />
                  </>
                )}
              </Button>

              {/* Additional information */}
              <p className="mt-3 flex items-center justify-center gap-1 text-center text-[10px] leading-relaxed text-neutral-400">
                <ShieldCheck className="size-3 shrink-0" />
                Secured by Safepay · 30-day access, no hidden fees
              </p>
            </Card>
          </div>

          {/* Bottom information */}
          <div className="relative z-20 flex items-center justify-center gap-1.5 border-t border-black/5 bg-[#f5f5f7] px-4 py-3">
            <Globe2 className="size-3.5 text-neutral-400" />

            <span className="text-[11px] text-neutral-500">
              One AI workspace. Endless possibilities.
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
