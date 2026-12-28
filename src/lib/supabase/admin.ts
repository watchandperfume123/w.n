import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";

/**
 * Server-only Supabase client authenticated with SUPABASE_SERVICE_ROLE_KEY.
 * Bypasses RLS for trusted backend operations ONLY (after caller authorization checks).
 * NEVER import this module in any client component.
 */
export function createAdminSupabaseClient() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    throw new Error(
      "Database service credentials are not configured on the server. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
