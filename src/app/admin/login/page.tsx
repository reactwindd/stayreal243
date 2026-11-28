"use client";

import { useState } from "react";
import { signIn } from "next-auth/webauthn";
import { KeyRound, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handlePasskeySignIn() {
    setLoading(true);
    setStatus(null);
    try {
      await signIn("passkey", {
        callbackUrl: "/admin",
        ...(email.trim() ? { email: email.trim() } : {}),
      });
    } catch {
      setStatus("Passkey authentication failed or was cancelled.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasskeyRegister() {
    if (!email.trim()) {
      setStatus("Enter your allowlisted admin email to register a Passkey.");
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      await signIn("passkey", {
        action: "register",
        email: email.trim(),
        callbackUrl: "/admin",
      });
    } catch {
      setStatus(
        "Passkey registration failed. Ensure your email is in ADMIN_ALLOWED_EMAILS."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              stayreal243 Admin
            </h1>
            <p className="text-sm text-zinc-500">
              WebAuthn Passkey authentication required
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-zinc-700">
              Admin Email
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

          <button
            type="button"
            disabled={loading}
            onClick={handlePasskeySignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" />
            {loading ? "Waiting for Passkey..." : "Sign in with Passkey"}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handlePasskeyRegister}
            className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50"
          >
            First-time setup: Register this device Passkey
          </button>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-zinc-500">
          Protected by dual-layer RBAC: Edge middleware checks your encrypted
          session, and every admin action re-verifies{" "}
          <code className="rounded bg-zinc-100 px-1 py-0.5">role === &quot;ADMIN&quot;</code>.
        </p>
      </div>
    </main>
  );
}
