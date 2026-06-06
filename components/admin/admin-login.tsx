"use client";

import { FormEvent, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Mail, KeyRound } from "lucide-react";

type AdminLoginProps = {
  onAuthenticated: () => void;
};

export function AdminLogin({ onAuthenticated }: AdminLoginProps) {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const otpInputRef = useRef<HTMLInputElement>(null);

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  async function requestOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin-auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };

      if (!response.ok) {
        throw new Error(body.message || "Unable to send OTP.");
      }

      setStep("otp");
      window.setTimeout(() => otpInputRef.current?.focus(), 50);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Unable to send OTP.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/sign-in/email-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: normalizedEmail,
          otp,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };

      if (!response.ok) {
        throw new Error(body.message || "Invalid OTP.");
      }

      onAuthenticated();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Invalid OTP.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-100 px-4 py-10 text-zinc-950">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center pb-8 pt-10">
          <div className="flex justify-center mb-4">
             <div className="h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-sm">
                <Shield className="h-8 w-8" />
             </div>
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">Counter Computer</div>
          <CardTitle className="text-3xl font-extrabold tracking-tight text-slate-800">Admin Login</CardTitle>
        </CardHeader>
        <CardContent>
          {step === "email" ? (
            <form className="space-y-4" onSubmit={requestOtp}>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="admin-email">
                  Admin email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm outline-none transition focus:border-zinc-950 focus:ring-2 focus:ring-zinc-950/10"
                  placeholder="admin@example.com"
                  required
                />
              </div>
              {error ? <div className="text-sm text-rose-700">{error}</div> : null}
              <Button className="w-full" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Sending code" : "Send OTP"}
              </Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={verifyOtp}>
              <div className="rounded-md bg-zinc-100 p-3 text-sm text-zinc-600">
                Code sent to <span className="font-medium text-zinc-950">{normalizedEmail}</span>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="admin-otp">
                  6-digit OTP
                </label>
                <input
                  ref={otpInputRef}
                  id="admin-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="h-12 w-full rounded-md border border-zinc-200 bg-white px-3 text-center text-xl font-semibold tracking-[0.35em] outline-none transition focus:border-zinc-950 focus:ring-2 focus:ring-zinc-950/10"
                  placeholder="000000"
                  minLength={6}
                  maxLength={6}
                  required
                />
              </div>
              {error ? <div className="text-sm text-rose-700">{error}</div> : null}
              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => {
                    setStep("email");
                    setOtp("");
                    setError("");
                  }}
                >
                  Back
                </Button>
                <Button type="submit" disabled={isSubmitting || otp.length !== 6}>
                  {isSubmitting ? "Verifying" : "Verify OTP"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
