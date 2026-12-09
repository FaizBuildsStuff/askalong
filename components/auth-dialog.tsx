"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Mail, Loader2, Lock, User, Eye, EyeOff } from "lucide-react";

import { BrandMark } from "@/components/brand-logo";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export interface EmailAuthPayload {
  email: string;
  password?: string;
  name?: string;
}

export interface EmailAuthResult {
  needsSignup?: boolean;
  needsPassword?: boolean;
  signedIn?: boolean;
}

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGoogleSignIn?: () => Promise<void>;
  onGithubSignIn?: () => Promise<void>;
  onEmailSignIn?: (payload: EmailAuthPayload) => Promise<EmailAuthResult>;
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="size-[18px] shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.8 6-15.1z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.2c-1.8 1.2-4.1 2-6.8 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.3A20 20 0 0 0 24 44z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.5a12 12 0 0 1 0-7V15.2H5.7a20 20 0 0 0 0 17.6z"
      />
      <path
        fill="#EA4335"
        d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.7 15.2l6.9 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"
      />
    </svg>
  );
}

function PreviewCardsStrip() {
  return (
    <div
      aria-hidden="true"
      className="
        pointer-events-none relative h-[92px]
        overflow-hidden bg-white px-4 pt-4
        select-none
      "
    >
      <div className="mx-auto flex max-w-[420px] items-end justify-center">
        {/* Far left dark card */}
        <div
          className="
            -mr-6 h-[86px] w-[108px] shrink-0
            translate-y-4 -rotate-6 rounded-t-xl
            border border-black/10 bg-neutral-900 p-2.5
            shadow-[0_6px_20px_rgba(0,0,0,0.14)]
          "
        >
          <div className="h-1.5 w-10 rounded-full bg-white/25" />
          <div className="mt-2 h-1 w-14 rounded-full bg-white/15" />
          <div className="mt-1.5 h-1 w-11 rounded-full bg-white/15" />
          <div className="mt-3 h-7 rounded-md bg-linear-to-br from-blue-500/30 to-indigo-500/20" />
        </div>

        {/* Left mid dark card */}
        <div
          className="
            -mr-5 h-[94px] w-[112px] shrink-0
            translate-y-2 -rotate-3 rounded-t-xl
            border border-black/10 bg-[#141417] p-2.5
            shadow-[0_8px_24px_rgba(0,0,0,0.16)]
          "
        >
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-400" />
            <div className="h-1.5 w-12 rounded-full bg-white/30" />
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-1 w-full rounded-full bg-white/15" />
            <div className="h-1 w-4/5 rounded-full bg-white/15" />
            <div className="h-1 w-3/5 rounded-full bg-blue-400/50" />
          </div>
        </div>

        {/* Center featured light card */}
        <div
          className="
            relative z-10 h-[102px] w-[154px] shrink-0
            translate-y-1 rounded-t-xl
            border border-black/10 bg-white p-3
            shadow-[0_10px_30px_rgba(0,0,0,0.14)]
          "
        >
          <div className="flex items-center justify-between">
            <span className="text-[7px] font-medium text-neutral-400">
              askalong
            </span>
            <span className="text-[7px] font-semibold text-neutral-800">
              Next Move
            </span>
          </div>
          <div className="mt-2 space-y-1">
            <div className="h-1 w-full rounded-full bg-neutral-200" />
            <div className="flex items-center gap-1">
              <div className="h-1 w-10 rounded-full bg-neutral-200" />
              <div className="h-1.5 w-12 rounded-sm bg-amber-300/80" />
            </div>
          </div>
          <div className="mt-2.5 h-10 rounded-lg border border-neutral-100 bg-neutral-50/90" />
        </div>

        {/* Right mid dark card */}
        <div
          className="
            -ml-5 h-[92px] w-[110px] shrink-0
            translate-y-2 rotate-3 rounded-t-xl
            border border-black/10 bg-[#101114] p-2.5
            shadow-[0_8px_24px_rgba(0,0,0,0.16)]
          "
        >
          <div className="h-1.5 w-8 rounded-full bg-violet-400/70" />
          <div className="mt-2.5 space-y-1.5">
            <div className="h-1 w-14 rounded-full bg-cyan-400/60" />
            <div className="h-1 w-10 rounded-full bg-pink-400/60" />
            <div className="h-1 w-12 rounded-full bg-white/20" />
          </div>
        </div>

        {/* Far right light card */}
        <div
          className="
            -ml-6 h-[84px] w-[108px] shrink-0
            translate-y-4 rotate-6 rounded-t-xl
            border border-black/10 bg-white p-2.5
            shadow-[0_6px_20px_rgba(0,0,0,0.12)]
          "
        >
          <div className="text-[7px] font-medium text-neutral-400">
            Insights
          </div>
          <div className="mt-1 text-[8px] font-semibold text-blue-600">
            at your service.
          </div>
          <div className="mt-2 h-6 rounded-md bg-blue-50" />
        </div>
      </div>

      {/* Subtle bottom fade */}
      <div className="absolute inset-x-0 bottom-0 h-5 bg-linear-to-t from-white/80 to-transparent" />
    </div>
  );
}

export function AuthDialog({
  open,
  onOpenChange,
  onGoogleSignIn,
  onEmailSignIn,
}: AuthDialogProps) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<"email" | "signup" | "password">("email");
  const [loading, setLoading] = useState<"google" | "email" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function handleGoogle() {
    if (loading) return;

    setError("");
    setMessage("");

    if (!onGoogleSignIn) {
      setMessage("Google sign-in is coming soon.");
      return;
    }

    try {
      setLoading("google");
      await onGoogleSignIn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in with Google. Please try again."
      );
    } finally {
      setLoading(null);
    }
  }

  async function handleEmailSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setError("");
    setMessage("");

    if (!isValidEmail) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!onEmailSignIn) {
      setMessage("Email authentication is coming soon.");
      return;
    }

    if (step === "signup") {
      if (!name.trim()) {
        setError("Please enter your name.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
    }

    if (step === "password" && !password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading("email");
      const result = await onEmailSignIn({
        email: email.trim(),
        password: step === "email" ? undefined : password,
        name: step === "signup" ? name.trim() : undefined,
      });

      if (result?.needsSignup) {
        setStep("signup");
        setMessage("No account found for this email. Create one below.");
        return;
      }

      if (result?.needsPassword) {
        setStep("password");
        setMessage("Enter your password to sign in.");
        return;
      }

      setEmail("");
      setName("");
      setPassword("");
      setStep("email");
      setError("");
      setMessage("");
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to continue. Please try again."
      );
    } finally {
      setLoading(null);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setEmail("");
      setName("");
      setPassword("");
      setShowPassword(false);
      setStep("email");
      setError("");
      setMessage("");
    }

    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="
          block w-[calc(100%-24px)]
          max-w-[460px]! gap-0
          overflow-hidden rounded-[24px]
          border border-black/8
          bg-white p-0
          text-[#171717]
          shadow-[0_24px_80px_rgba(0,0,0,0.18)]
          dark:bg-white
          dark:text-[#171717]
          [&>button]:right-3.5
          [&>button]:top-3.5
          [&>button]:z-20
          [&>button]:size-8
          [&>button]:rounded-full
          [&>button]:text-neutral-500
          [&>button]:transition-colors
          [&>button]:hover:bg-neutral-100
          [&>button]:hover:text-neutral-900
        "
      >
        {/* Top header */}
        <div className="px-6 pb-6 pt-9 text-center sm:px-8 sm:pt-10">
          <DialogTitle
            className="
              flex items-center justify-center gap-2
              text-[23px] font-semibold leading-none
              tracking-[-0.04em] text-[#171717]
              sm:text-[26px]
            "
          >
            <span>Sign in to</span>
            <BrandMark
              className="size-6 text-[#171717]"
              accentClassName="text-[#2563eb]"
            />
            <span>Ask Along</span>
          </DialogTitle>

          <DialogDescription
            className="
              mx-auto mt-3 max-w-[330px]
              text-[13px] leading-[1.55]
              text-neutral-500
            "
          >
            Research faster. Ask smarter. Pick up your conversations and saved
            workspaces anytime.
          </DialogDescription>
        </div>

        {/* Middle auth card section */}
        <div
          className="
            border-y border-black/6
            bg-[#fafafa] px-5 py-5
            sm:px-7 sm:py-6
          "
        >
          <div
            className="
              rounded-[18px] border border-black/7
              bg-white p-4
              shadow-[0_2px_12px_rgba(0,0,0,0.03)]
              sm:p-5
            "
          >
            {/* Email form */}
            <form onSubmit={handleEmailSignIn} noValidate className="space-y-3">
              <div className="relative">
                <Mail
                  className="
                    pointer-events-none absolute
                    left-3.5 top-1/2 size-4
                    -translate-y-1/2
                    stroke-[1.6]
                    text-neutral-400
                  "
                />

                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  aria-label="Email address"
                  placeholder="Enter your email address"
                  value={email}
                  disabled={loading !== null}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (step !== "email") {
                      setStep("email");
                      setName("");
                      setPassword("");
                    }
                    setError("");
                    setMessage("");
                  }}
                  className="
                    h-11 rounded-xl border-black/10
                    bg-white pl-10 pr-4
                    text-[13px] text-[#171717] shadow-none
                    transition-all duration-200
                    placeholder:text-neutral-400
                    focus-visible:border-blue-500/60
                    focus-visible:ring-3
                    focus-visible:ring-blue-500/10
                    dark:bg-white
                    dark:text-[#171717]
                  "
                />
              </div>

              {step === "signup" && (
                <div className="relative">
                  <User
                    className="
                      pointer-events-none absolute
                      left-3.5 top-1/2 size-4
                      -translate-y-1/2
                      stroke-[1.6]
                      text-neutral-400
                    "
                  />

                  <Input
                    type="text"
                    name="name"
                    autoComplete="name"
                    autoFocus
                    aria-label="Full name"
                    placeholder="Enter your name"
                    value={name}
                    disabled={loading !== null}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError("");
                    }}
                    className="
                      h-11 rounded-xl border-black/10
                      bg-white pl-10 pr-4
                      text-[13px] text-[#171717] shadow-none
                      transition-all duration-200
                      placeholder:text-neutral-400
                      focus-visible:border-blue-500/60
                      focus-visible:ring-3
                      focus-visible:ring-blue-500/10
                      dark:bg-white
                      dark:text-[#171717]
                    "
                  />
                </div>
              )}

              {(step === "signup" || step === "password") && (
                <div className="relative">
                  <Lock
                    className="
                      pointer-events-none absolute
                      left-3.5 top-1/2 size-4
                      -translate-y-1/2
                      stroke-[1.6]
                      text-neutral-400
                    "
                  />

                  <Input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={
                      step === "signup" ? "new-password" : "current-password"
                    }
                    autoFocus={step === "password"}
                    aria-label="Password"
                    placeholder={
                      step === "signup"
                        ? "Create a password (min 6 chars)"
                        : "Enter your password"
                    }
                    value={password}
                    disabled={loading !== null}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    className="
                      h-11 rounded-xl border-black/10
                      bg-white pl-10 pr-10
                      text-[13px] text-[#171717] shadow-none
                      transition-all duration-200
                      placeholder:text-neutral-400
                      focus-visible:border-blue-500/60
                      focus-visible:ring-3
                      focus-visible:ring-blue-500/10
                      dark:bg-white
                      dark:text-[#171717]
                    "
                  />

                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="
                      absolute right-3 top-1/2 -translate-y-1/2
                      text-neutral-400 transition-colors hover:text-neutral-600
                    "
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              )}

              <Button
                type="submit"
                disabled={loading !== null}
                className="
                  h-11 w-full gap-2 rounded-xl
                  border-0
                  bg-linear-to-b from-[#3b82f6] to-[#2563eb]
                  text-[13px] font-medium text-white
                  shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_8px_rgba(37,99,235,0.28)]
                  transition-all duration-150
                  hover:brightness-105
                  active:scale-[0.985]
                  dark:text-white
                "
              >
                {loading === "email" && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {step === "signup"
                  ? "Create account"
                  : step === "password"
                    ? "Sign in"
                    : "Continue"}
              </Button>
            </form>

            {/* Divider */}
            <div className="my-3.5 flex items-center gap-3">
              <div className="h-px flex-1 bg-neutral-200" />
              <span className="text-[11px] font-medium text-neutral-400">
                or
              </span>
              <div className="h-px flex-1 bg-neutral-200" />
            </div>

            {/* Google option */}
            <Button
              type="button"
              variant="outline"
              disabled={loading !== null}
              onClick={handleGoogle}
              className="
                h-11 w-full gap-2.5 rounded-xl
                border-black/10 bg-white
                text-[13px] font-medium text-[#171717]
                shadow-none transition-all duration-150
                hover:bg-neutral-50 hover:text-[#171717]
                active:scale-[0.985]
                dark:border-black/10
                dark:bg-white
                dark:text-[#171717]
                dark:hover:bg-neutral-50
              "
            >
              {loading === "google" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              Continue with Google
            </Button>

            {/* Feedback */}
            {error && (
              <p
                role="alert"
                className="mt-3 text-center text-xs text-red-600"
              >
                {error}
              </p>
            )}

            {message && (
              <p
                role="status"
                className="mt-3 text-center text-xs text-neutral-500"
              >
                {message}
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
