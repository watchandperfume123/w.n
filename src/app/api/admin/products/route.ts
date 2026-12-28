import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { productUpsertSchema } from "@/lib/validation";
import { extractDatabaseError, slugify } from "@/lib/utils";

const ADMIN_PRODUCT_SELECT = `
  *,
  categories ( id, name, slug, department, product_type ),
  product_images ( id, product_id, url, alt_text, color, is_primary, sort_order ),
  product_variants (
    id, product_id, sku, size, color, color_hex, price_override,
    compare_at_price_override, weight_grams, is_active,
    inventory ( id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold, updated_at )
  )
`;

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const productType = searchParams.get("type");
    const department = searchParams.get("department");
    const search = searchParams.get("q");

    const db = createAdminSupabaseClient();
    let query = db
      .from("products")
      .select(ADMIN_PRODUCT_SELECT)
      .order("created_at", { ascending: false });

    if (productType === "clothing" || productType === "shoes") {
      query = query.eq("product_type", productType);
    }
    if (department === "men" || department === "women" || department === "kids") {
      query = query.eq("department", department);
    }
    if (search && search.trim()) {
      const term = search.trim().replace(/[,%()]/g, "");
      query = query.or(`name.ilike.%${term}%,sku_prefix.ilike.%${term}%`);
    }

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ products: data || [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load products." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAdmin(["super_admin", "manager", "inventory_clerk"]);
    const body = await req.json();
    const parsed = productUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product details." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const baseSlug = slugify(parsed.data.slug || parsed.data.name) || `product-${Date.now()}`;
    const { data: slugTaken } = await db
      .from("products")
      .select("id")
      .eq("slug", baseSlug)
      .maybeSingle();
    const finalSlug = slugTaken ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}` : baseSlug;

    const { data: product, error: prodErr } = await db
      .from("products")
      .insert({
        name: parsed.data.name,
        slug: finalSlug,
        product_type: parsed.data.product_type,
        department: parsed.data.department,
        category_id: parsed.data.category_id || null,
        brand: parsed.data.brand,
        sku_prefix: parsed.data.sku_prefix.toUpperCase(),
        description: parsed.data.description,
        material_care: parsed.data.material_care || null,
        size_guide: parsed.data.size_guide || null,
        base_price: parsed.data.base_price,
        compare_at_price: parsed.data.compare_at_price || null,
        discount_percent: parsed.data.discount_percent,
        is_featured: parsed.data.is_featured,
        is_active: parsed.data.is_active,
      })
      .select("id")
      .single();

    if (prodErr || !product) {
      return NextResponse.json(
        { error: extractDatabaseError(prodErr, "Could not create product.") },
        { status: 400 }
      );
    }

    // Insert images
    if (parsed.data.images.length > 0) {
      const hasPrimary = parsed.data.images.some((i) => i.is_primary);
      const imageRows = parsed.data.images.map((img, idx) => ({
        product_id: product.id,
        url: img.url,
        alt_text: img.alt_text || parsed.data.name,
        color: img.color || null,
        is_primary: hasPrimary ? img.is_primary : idx === 0,
        sort_order: idx,
      }));
      await db.from("product_images").insert(imageRows);
    }

    // Insert variants & inventory rows
    for (const v of parsed.data.variants) {
      const { data: variant, error: varErr } = await db
        .from("product_variants")
        .insert({
          product_id: product.id,
          sku: v.sku.toUpperCase(),
          size: v.size,
          color: v.color,
          color_hex: v.color_hex,
          price_override: v.price_override ?? null,
          compare_at_price_override: v.compare_at_price_override ?? null,
          weight_grams: v.weight_grams ?? null,
          is_active: v.is_active,
        })
        .select("id")
        .single();

      if (varErr || !variant) {
        // Roll back created product on variant error (e.g., duplicate SKU)
        await db.from("products").delete().eq("id", product.id);
        return NextResponse.json(
          { error: extractDatabaseError(varErr, `Duplicate or invalid variant SKU: ${v.sku}`) },
          { status: 400 }
        );
      }

      await db.from("inventory").insert({
        variant_id: variant.id,
        stock_quantity: v.stock_quantity,
        reserved_quantity: 0,
        low_stock_threshold: v.low_stock_threshold,
      });

      if (v.stock_quantity > 0) {
        await db.from("inventory_movements").insert({
          variant_id: variant.id,
          delta: v.stock_quantity,
          balance_after: v.stock_quantity,
          reason: "Initial stock on product creation",
          reference_type: "product",
          reference_id: product.id,
          actor_user_id: ctx.user.id,
        });
      }
    }

    const { data: fullProduct } = await db
      .from("products")
      .select(ADMIN_PRODUCT_SELECT)
      .eq("id", product.id)
      .single();

    return NextResponse.json({ product: fullProduct }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: extractDatabaseError(err) }, { status: 500 });
  }
}
