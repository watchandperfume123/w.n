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

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("products")
      .select(ADMIN_PRODUCT_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json({ product: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load product." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAdmin(["super_admin", "manager", "inventory_clerk"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = productUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product update." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data: existing } = await db
      .from("products")
      .select("id, slug")
      .eq("id", id)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    let nextSlug = existing.slug;
    if (parsed.data.slug && slugify(parsed.data.slug) !== existing.slug) {
      const candidate = slugify(parsed.data.slug);
      const { data: clash } = await db
        .from("products")
        .select("id")
        .eq("slug", candidate)
        .neq("id", id)
        .maybeSingle();
      nextSlug = clash ? `${candidate}-${Math.random().toString(36).slice(2, 6)}` : candidate;
    }

    const { error: updateErr } = await db
      .from("products")
      .update({
        name: parsed.data.name,
        slug: nextSlug,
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
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: extractDatabaseError(updateErr) }, { status: 400 });
    }

    // Replace gallery images cleanly
    await db.from("product_images").delete().eq("product_id", id);
    if (parsed.data.images.length > 0) {
      const hasPrimary = parsed.data.images.some((i) => i.is_primary);
      await db.from("product_images").insert(
        parsed.data.images.map((img, idx) => ({
          product_id: id,
          url: img.url,
          alt_text: img.alt_text || parsed.data.name,
          color: img.color || null,
          is_primary: hasPrimary ? img.is_primary : idx === 0,
          sort_order: idx,
        }))
      );
    }

    // Sync variants & inventory
    const { data: currentVariants } = await db
      .from("product_variants")
      .select("id")
      .eq("product_id", id);
    const currentIds = new Set((currentVariants || []).map((v) => v.id));
    const keptIds = new Set<string>();

    for (const v of parsed.data.variants) {
      if (v.id && currentIds.has(v.id)) {
        keptIds.add(v.id);
        const { error: vErr } = await db
          .from("product_variants")
          .update({
            sku: v.sku.toUpperCase(),
            size: v.size,
            color: v.color,
            color_hex: v.color_hex,
            price_override: v.price_override ?? null,
            compare_at_price_override: v.compare_at_price_override ?? null,
            weight_grams: v.weight_grams ?? null,
            is_active: v.is_active,
          })
          .eq("id", v.id);
        if (vErr) {
          return NextResponse.json({ error: extractDatabaseError(vErr) }, { status: 400 });
        }

        const { data: prevInv } = await db
          .from("inventory")
          .select("stock_quantity")
          .eq("variant_id", v.id)
          .maybeSingle();

        const prevQty = Number(prevInv?.stock_quantity ?? 0);
        const delta = v.stock_quantity - prevQty;

        await db.from("inventory").upsert(
          {
            variant_id: v.id,
            stock_quantity: v.stock_quantity,
            low_stock_threshold: v.low_stock_threshold,
          },
          { onConflict: "variant_id" }
        );

        if (delta !== 0) {
          await db.from("inventory_movements").insert({
            variant_id: v.id,
            delta,
            balance_after: v.stock_quantity,
            reason: "Updated from product editor",
            reference_type: "product",
            reference_id: id,
            actor_user_id: ctx.user.id,
          });
        }
      } else {
        const { data: inserted, error: iErr } = await db
          .from("product_variants")
          .insert({
            product_id: id,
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
        if (iErr || !inserted) {
          return NextResponse.json({ error: extractDatabaseError(iErr) }, { status: 400 });
        }
        keptIds.add(inserted.id);
        await db.from("inventory").insert({
          variant_id: inserted.id,
          stock_quantity: v.stock_quantity,
          reserved_quantity: 0,
          low_stock_threshold: v.low_stock_threshold,
        });
        if (v.stock_quantity > 0) {
          await db.from("inventory_movements").insert({
            variant_id: inserted.id,
            delta: v.stock_quantity,
            balance_after: v.stock_quantity,
            reason: "New variant added",
            reference_type: "product",
            reference_id: id,
            actor_user_id: ctx.user.id,
          });
        }
      }
    }

    // Soft-disable or delete removed variants
    for (const oldId of currentIds) {
      if (!keptIds.has(oldId)) {
        await db.from("product_variants").delete().eq("id", oldId);
      }
    }

    const { data: updatedProduct } = await db
      .from("products")
      .select(ADMIN_PRODUCT_SELECT)
      .eq("id", id)
      .single();

    return NextResponse.json({ product: updatedProduct });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: extractDatabaseError(err) }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const { id } = await context.params;
    const db = createAdminSupabaseClient();
    const { error } = await db.from("products").delete().eq("id", id);
    if (error) return NextResponse.json({ error: extractDatabaseError(error) }, { status: 400 });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete product." }, { status: 500 });
  }
}
