"use client";

import { useState } from "react";
import { signIn } from "next-auth/webauthn";
import { KeyRound, ShieldCheck } from "lucide-react";
import { LanguageToggle, useLocale } from "@/components/admin/LocaleProvider";
import { MotionButton } from "@/components/admin/MotionButton";
import { hapticError } from "@/lib/haptics";

export default function AdminLoginPage() {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loadingMode, setLoadingMode] = useState<"signin" | "register" | null>(
    null
  );

  async function handlePasskeySignIn() {
    setLoadingMode("signin");
    setStatus(null);
    try {
      await signIn("passkey", {
        callbackUrl: "/admin",
        ...(email.trim() ? { email: email.trim() } : {}),
      });
    } catch {
      hapticError();
      setStatus("Passkey authentication failed or was cancelled.");
    } finally {
      setLoadingMode(null);
    }
  }

  async function handlePasskeyRegister() {
    if (!email.trim()) {
      hapticError();
      setStatus("Enter your allowlisted admin email to register a Passkey.");
      return;
    }
    setLoadingMode("register");
    setStatus(null);
    try {
      await signIn("passkey", {
        action: "register",
        email: email.trim(),
        callbackUrl: "/admin",
      });
    } catch {
      hapticError();
      setStatus(
        "Passkey registration failed. Ensure your email is in ADMIN_ALLOWED_EMAILS."
      );
    } finally {
      setLoadingMode(null);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-3">
        <div className="flex justify-end">
          <LanguageToggle />
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
                Admin
              </h1>
              <p className="mt-0.5 text-sm text-zinc-500">{t.login.subtitle}</p>
            </div>
          </div>

          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-zinc-700">
                {t.login.emailLabel}
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
              />
            </label>

            {status && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {status}
              </p>
            )}

            <MotionButton
              type="button"
              variant="primary"
              loading={loadingMode === "signin"}
              disabled={loadingMode !== null}
              onClick={handlePasskeySignIn}
              className="w-full rounded-xl px-4 py-3 text-sm font-semibold"
            >
              {loadingMode !== "signin" && <KeyRound className="h-4 w-4" />}
              {loadingMode === "signin" ? t.login.waiting : t.login.signInBtn}
            </MotionButton>

            <MotionButton
              type="button"
              variant="secondary"
              loading={loadingMode === "register"}
              disabled={loadingMode !== null}
              onClick={handlePasskeyRegister}
              className="w-full rounded-xl px-4 py-2.5 text-sm font-medium"
            >
              {t.login.registerBtn}
            </MotionButton>
          </div>
        </div>
      </div>
    </main>
  );
}
