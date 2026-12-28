"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/components/providers/StoreProviders";

function AdminLoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/admin";
  const { refreshAuth } = useStore();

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

      // Verify account exists in admin_users table server-side
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const me = await meRes.json();
      if (!me.isAdmin) {
        await supabase.auth.signOut();
        throw new Error(
          "Access denied. This account is not listed as an active administrator in admin_users."
        );
      }

      await refreshAuth();
      router.push(next.startsWith("/admin") ? next : "/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#111110] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#faf9f6] border border-[#2a2927] p-8 sm:p-10">
        <div className="text-center mb-8">
          <ShieldCheck className="w-9 h-9 text-[#9a7b4f] mx-auto mb-3" strokeWidth={1.4} />
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#9a7b4f] font-medium">
            Authorized Personnel Only
          </p>
          <h1 className="font-serif text-3xl font-medium text-[#111110] mt-1">
            W.N. FASHION Admin
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label">Admin Email</label>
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

          {error && (
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 p-3 leading-relaxed">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
            {loading ? "Verifying Access..." : "Sign In to Dashboard"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#e5e2dc] text-center">
          <Link href="/" className="text-xs text-[#6b6863] hover:text-[#111110]">
            &larr; Return to Customer Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#111110]" />}>
      <AdminLoginForm />
    </Suspense>
  );
}
