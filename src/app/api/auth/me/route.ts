import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ user: null, isAdmin: false, configured: false });
  }
  const ctx = await getSessionContext();
  if (!ctx) {
    return NextResponse.json({ user: null, isAdmin: false, configured: true });
  }
  return NextResponse.json({
    configured: true,
    user: ctx.user,
    isAdmin: Boolean(ctx.admin),
    adminRole: ctx.admin?.role || null,
  });
}
