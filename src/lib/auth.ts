import "server-only";
import { isSupabaseConfigured, isServiceRoleConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { AdminRole } from "@/lib/types";

export interface AuthSessionContext {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
  };
  admin: {
    id: string;
    role: AdminRole;
    fullName: string;
  } | null;
}

export async function getSessionContext(): Promise<AuthSessionContext | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !user.email) return null;

    let adminRow: { id: string; role: AdminRole; full_name: string; is_active: boolean } | null = null;
    if (isServiceRoleConfigured()) {
      const adminDb = createAdminSupabaseClient();
      const { data } = await adminDb
        .from("admin_users")
        .select("id, role, full_name, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();
      adminRow = data;
    } else {
      const { data } = await supabase
        .from("admin_users")
        .select("id, role, full_name, is_active")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();
      adminRow = data;
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: String(user.user_metadata?.full_name || ""),
        phone: user.user_metadata?.phone ? String(user.user_metadata.phone) : null,
      },
      admin: adminRow
        ? {
            id: adminRow.id,
            role: adminRow.role,
            fullName: adminRow.full_name || String(user.user_metadata?.full_name || ""),
          }
        : null,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<AuthSessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    throw new AuthError("Authentication required. Please sign in.", 401);
  }
  return ctx;
}

export async function requireAdmin(allowedRoles?: AdminRole[]): Promise<AuthSessionContext & { admin: NonNullable<AuthSessionContext["admin"]> }> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    throw new AuthError("Database environment is not configured.", 503);
  }
  const ctx = await getSessionContext();
  if (!ctx) {
    throw new AuthError("Admin authentication required.", 401);
  }
  if (!ctx.admin) {
    throw new AuthError("Forbidden: This account does not have administrator access.", 403);
  }
  if (allowedRoles && !allowedRoles.includes(ctx.admin.role)) {
    throw new AuthError("Forbidden: Insufficient admin role permissions.", 403);
  }
  return ctx as AuthSessionContext & { admin: NonNullable<AuthSessionContext["admin"]> };
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}
