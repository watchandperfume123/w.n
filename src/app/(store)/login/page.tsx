"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/components/providers/StoreProviders";

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/account";
  const { refreshAuth, notify } = useStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr) throw authErr;
      await refreshAuth();
      notify("Welcome back!");
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16 lg:py-24">
      <div className="bg-white border border-[#e5e2dc] p-8 sm:p-10">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] text-center mb-2">
          Customer Portal
        </p>
        <h1 className="font-serif text-4xl font-medium text-center mb-6">Sign In</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label">Email Address</label>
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
            <label className="field-label">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              autoComplete="current-password"
            />
          </div>
          {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="text-xs text-[#6b6863] text-center mt-6">
          New to W.N. FASHION?{" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-[#111110] font-semibold underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#6b6863]">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
