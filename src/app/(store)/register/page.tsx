"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/components/providers/StoreProviders";

function RegisterForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/account";
  const { refreshAuth, notify } = useStore();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed.");

      if (data.requiresEmailConfirmation) {
        setConfirmMessage(
          "Your account has been created. Please check your email inbox to confirm your address before signing in."
        );
      } else {
        await refreshAuth();
        notify("Account created successfully!");
        router.push(next);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16 lg:py-24">
      <div className="bg-white border border-[#e5e2dc] p-8 sm:p-10">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] text-center mb-2">
          Join W.N. FASHION
        </p>
        <h1 className="font-serif text-4xl font-medium text-center mb-6">Create Account</h1>

        {confirmMessage ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 p-4">
              {confirmMessage}
            </p>
            <Link href="/login" className="btn-primary w-full">
              Go to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="field-label">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field-input"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="field-label">Phone / WhatsApp *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Password * (min 8 characters)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field-input"
                autoComplete="new-password"
              />
            </div>
            {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">{error}</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
              {loading ? "Creating Account..." : "Create Account"}
            </button>
          </form>
        )}

        <p className="text-xs text-[#6b6863] text-center mt-6">
          Already registered?{" "}
          <Link href="/login" className="text-[#111110] font-semibold underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#6b6863]">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
