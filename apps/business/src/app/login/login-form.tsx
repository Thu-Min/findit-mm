"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@findit-mm/ui/button";
import { Input } from "@findit-mm/ui/input";
import { Label } from "@findit-mm/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@findit-mm/ui/card";

const emailSchema = z.object({ email: z.string().email() });
const otpSchema = z.object({ code: z.string().length(6) });

type Stage = "email" | "otp";

export function LoginForm() {
  const [stage, setStage] = useState<Stage>("email");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") ?? "/";

  const emailForm = useForm<z.infer<typeof emailSchema>>({ resolver: zodResolver(emailSchema) });
  const otpForm = useForm<z.infer<typeof otpSchema>>({ resolver: zodResolver(otpSchema) });

  async function submitEmail(values: z.infer<typeof emailSchema>) {
    setError(null);
    const res = await fetch("/api/auth/request-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: values.email }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.message ?? "Failed to send OTP");
      return;
    }
    setEmail(values.email);
    setStage("otp");
  }

  async function submitOtp(values: z.infer<typeof otpSchema>) {
    setError(null);
    const res = await fetch("/api/auth/verify-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code: values.code }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.message ?? "Invalid code");
      return;
    }
    router.replace(nextPath);
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>FindIt MM — Business</CardTitle>
          <CardDescription>
            {stage === "email"
              ? "Enter your email to receive a login code."
              : `We sent a 6-digit code to ${email}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {stage === "email" ? (
            <form onSubmit={emailForm.handleSubmit(submitEmail)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" {...emailForm.register("email")} />
                {emailForm.formState.errors.email && (
                  <p className="text-xs text-red-600">{emailForm.formState.errors.email.message}</p>
                )}
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" className="w-full" disabled={emailForm.formState.isSubmitting}>
                Send code
              </Button>
            </form>
          ) : (
            <form onSubmit={otpForm.handleSubmit(submitOtp)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">6-digit code</Label>
                <Input
                  id="code"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  {...otpForm.register("code")}
                />
                {otpForm.formState.errors.code && (
                  <p className="text-xs text-red-600">{otpForm.formState.errors.code.message}</p>
                )}
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" className="w-full" disabled={otpForm.formState.isSubmitting}>
                Verify & sign in
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setStage("email");
                  setError(null);
                }}
              >
                Use a different email
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
