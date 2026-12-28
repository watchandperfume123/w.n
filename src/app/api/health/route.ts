import { NextResponse } from "next/server";
import { isEmailConfigured, isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function GET() {
  const configured = isSupabaseConfigured();
  const serviceRole = isServiceRoleConfigured();
  let dbReachable = false;
  let dbError: string | null = null;

  if (configured && serviceRole) {
    try {
      const db = createAdminSupabaseClient();
      const { error } = await db.from("store_settings").select("id").eq("id", 1).maybeSingle();
      if (error) {
        dbError = error.message;
      } else {
        dbReachable = true;
      }
    } catch (err) {
      dbError = err instanceof Error ? err.message : "Database check failed";
    }
  }

  return NextResponse.json(
    {
      status: dbReachable ? "ok" : configured ? "degraded" : "unconfigured",
      supabase_configured: configured,
      service_role_configured: serviceRole,
      database_reachable: dbReachable,
      email_configured: isEmailConfigured(),
      database_error: dbError,
      timestamp: new Date().toISOString(),
    },
    { status: dbReachable ? 200 : 200 }
  );
}
