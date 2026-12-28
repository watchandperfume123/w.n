import { redirect } from "next/navigation";
import { getSessionContext } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { AdminShell } from "@/components/admin/AdminShell";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center p-6">
        <div className="max-w-lg bg-white border border-[#e5e2dc] p-8 text-center space-y-4">
          <h1 className="font-serif text-3xl">Supabase Not Configured</h1>
          <p className="text-sm text-[#6b6863]">
            The Admin Dashboard enforces real Supabase Auth and{" "}
            <code className="bg-[#f2efe9] px-1">admin_users</code> authorization with zero hardcoded credentials.
            Configure <code className="bg-[#f2efe9] px-1">.env.local</code>, run the SQL migrations, and create your
            first admin user as documented in <strong>DEPLOYMENT.md</strong>.
          </p>
          <Link href="/" className="btn-primary">
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const ctx = await getSessionContext();
  if (!ctx || !ctx.admin) {
    redirect("/admin/login");
  }

  return (
    <AdminShell adminEmail={ctx.user.email} adminRole={ctx.admin.role}>
      {children}
    </AdminShell>
  );
}
