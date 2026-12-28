import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { categoryUpsertSchema } from "@/lib/validation";
import { extractDatabaseError, slugify } from "@/lib/utils";

export async function GET() {
  try {
    await requireAdmin();
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("categories")
      .select("*")
      .order("product_type", { ascending: true })
      .order("department", { ascending: true })
      .order("sort_order", { ascending: true });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ categories: data || [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load categories." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const body = await req.json();
    const parsed = categoryUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category." },
        { status: 400 }
      );
    }
    const slug =
      slugify(
        parsed.data.slug || `${parsed.data.department}-${parsed.data.product_type}-${parsed.data.name}`
      ) || `cat-${Date.now()}`;

    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("categories")
      .insert({
        name: parsed.data.name,
        slug,
        department: parsed.data.department,
        product_type: parsed.data.product_type,
        description: parsed.data.description || null,
        image_url: parsed.data.image_url || null,
        sort_order: parsed.data.sort_order,
        is_active: parsed.data.is_active,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: extractDatabaseError(error) }, { status: 400 });
    return NextResponse.json({ category: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create category." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Category ID required." }, { status: 400 });
    const db = createAdminSupabaseClient();
    await db.from("categories").delete().eq("id", id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete category." }, { status: 500 });
  }
}
