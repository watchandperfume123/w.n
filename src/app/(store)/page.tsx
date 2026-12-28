import Link from "next/link";
import { ArrowRight, ShieldCheck, Truck, RefreshCw, MessageCircle, Sparkles } from "lucide-react";
import { getPublicStoreSettings, queryStorefrontProducts } from "@/lib/queries/storefront";
import { ProductCard } from "@/components/store/ProductCard";
import { buildWhatsAppUrl, formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, featuredRes, clothingRes, shoesRes] = await Promise.all([
    getPublicStoreSettings(),
    queryStorefrontProducts({ featured: true, limit: 8, sort: "newest" }),
    queryStorefrontProducts({ productType: "clothing", limit: 4, sort: "newest" }),
    queryStorefrontProducts({ productType: "shoes", limit: 4, sort: "newest" }),
  ]);

  const waUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Assalam-o-Alaikum! I would like style assistance from ${settings.store_name}.`
      )
    : null;

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative bg-[#111110] text-white overflow-hidden">
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #9a7b4f 0%, transparent 45%), radial-gradient(circle at 80% 80%, #3d3427 0%, transparent 50%)",
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32 lg:py-40">
          <div className="max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#c9a875] font-medium mb-5">
              Contemporary Apparel &amp; Footwear
            </p>
            <h1 className="font-serif text-5xl sm:text-6xl lg:text-7xl font-normal leading-[1.04] tracking-tight mb-6">
              Timeless Form.
              <br />
              Tailored for Every Day.
            </h1>
            <p className="text-sm sm:text-base text-[#cfcac1] leading-relaxed max-w-xl mb-10">
              {settings.tagline ||
                "Curated clothing and handcrafted shoes for Men, Women, and Kids — crafted with precision and delivered across Pakistan with Cash on Delivery."}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/clothing"
                className="inline-flex items-center gap-2 bg-[#faf9f6] text-[#111110] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-[#c9a875] hover:text-white transition"
              >
                Explore Clothing <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/shoes"
                className="inline-flex items-center gap-2 border border-white/40 text-white px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] hover:bg-white hover:text-[#111110] transition"
              >
                Shop Footwear
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="border-b border-[#e5e2dc] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-3">
            <Truck className="w-5 h-5 text-[#9a7b4f] shrink-0" strokeWidth={1.5} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em]">Nationwide Delivery</p>
              <p className="text-xs text-[#6b6863]">
                {settings.free_shipping_threshold > 0
                  ? `Free over ${formatCurrency(settings.free_shipping_threshold, settings.currency_symbol)}`
                  : "Fast tracked courier dispatch"}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#9a7b4f] shrink-0" strokeWidth={1.5} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em]">Cash on Delivery</p>
              <p className="text-xs text-[#6b6863]">Pay securely when your order arrives</p>
            </div>
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-3">
            <RefreshCw className="w-5 h-5 text-[#9a7b4f] shrink-0" strokeWidth={1.5} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em]">Live Order Tracking</p>
              <p className="text-xs text-[#6b6863]">Real-time updates from confirmation to delivery</p>
            </div>
          </div>
        </div>
      </section>

      {/* Department Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-2">
              Shop By Department
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium">Men, Women &amp; Kids</h2>
          </div>
          <Link
            href="/shop"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.15em] font-medium border-b border-[#111110] pb-0.5 hover:text-[#9a7b4f] hover:border-[#9a7b4f] transition"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              label: "Men",
              desc: "Tailored shirts, eastern wear, trousers & leather footwear.",
              clothingHref: "/clothing?department=men",
              shoesHref: "/shoes?department=men",
              bg: "from-[#1c1b19] to-[#2e2923]",
            },
            {
              label: "Women",
              desc: "Contemporary silhouettes, pret, dresses, heels & khussas.",
              clothingHref: "/clothing?department=women",
              shoesHref: "/shoes?department=women",
              bg: "from-[#2d2420] to-[#4a392e]",
            },
            {
              label: "Kids",
              desc: "Durable, comfortable clothing & footwear for growing days.",
              clothingHref: "/clothing?department=kids",
              shoesHref: "/shoes?department=kids",
              bg: "from-[#262b2b] to-[#3a423e]",
            },
          ].map((dept) => (
            <div
              key={dept.label}
              className={`bg-gradient-to-br ${dept.bg} text-white p-8 sm:p-10 min-h-[320px] flex flex-col justify-between group border border-[#2a2927]`}
            >
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-[#c9a875] mb-3">
                  W.N. FASHION
                </p>
                <h3 className="font-serif text-4xl font-medium mb-3">{dept.label}</h3>
                <p className="text-sm text-[#d4cfc7] leading-relaxed">{dept.desc}</p>
              </div>
              <div className="flex flex-wrap gap-3 pt-8">
                <Link
                  href={dept.clothingHref}
                  className="bg-white/10 hover:bg-white hover:text-[#111110] border border-white/25 px-4 py-2 text-[11px] uppercase tracking-[0.16em] transition"
                >
                  Clothing
                </Link>
                <Link
                  href={dept.shoesHref}
                  className="bg-white/10 hover:bg-white hover:text-[#111110] border border-white/25 px-4 py-2 text-[11px] uppercase tracking-[0.16em] transition"
                >
                  Shoes
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="flex items-end justify-between mb-10 border-b border-[#e5e2dc] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1.5">
              Curated Highlights
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium">Featured Arrivals</h2>
          </div>
          <Link
            href="/shop?sort=featured"
            className="text-xs uppercase tracking-[0.15em] hover:text-[#9a7b4f] transition"
          >
            Shop All
          </Link>
        </div>

        {featuredRes.products.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
            {featuredRes.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#e5e2dc] py-16 px-6 text-center">
            <Sparkles className="w-8 h-8 text-[#c9a875] mx-auto mb-3" strokeWidth={1.3} />
            <h3 className="font-serif text-2xl mb-2">
              {featuredRes.configured
                ? "Your live catalog is ready for products"
                : "Ready to connect your live database"}
            </h3>
            <p className="text-sm text-[#6b6863] max-w-lg mx-auto mb-6">
              {featuredRes.configured
                ? "No fake products are shown in production. Add your first clothing or footwear products inside the Admin Dashboard to publish them here immediately."
                : "Configure your Supabase credentials and run the SQL migrations, then add clothing and shoe products via the Admin Dashboard."}
            </p>
            <Link href="/admin/login" className="btn-primary">
              Open Admin Dashboard
            </Link>
          </div>
        )}
      </section>

      {/* Latest Clothing Spotlight */}
      {clothingRes.products.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between mb-8 border-b border-[#e5e2dc] pb-4">
            <h2 className="font-serif text-3xl font-medium">Latest Clothing</h2>
            <Link
              href="/clothing"
              className="text-xs uppercase tracking-[0.15em] hover:text-[#9a7b4f] transition"
            >
              View Clothing &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
            {clothingRes.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Latest Shoes Spotlight */}
      {shoesRes.products.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-end justify-between mb-8 border-b border-[#e5e2dc] pb-4">
            <h2 className="font-serif text-3xl font-medium">Latest Footwear</h2>
            <Link
              href="/shoes"
              className="text-xs uppercase tracking-[0.15em] hover:text-[#9a7b4f] transition"
            >
              View Shoes &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
            {shoesRes.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Concierge CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <div className="bg-[#f2efe9] border border-[#e5e2dc] p-8 sm:p-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-2">
              Personal Assistance
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#111110]">
              Need sizing guidance or order help?
            </h2>
            <p className="text-sm text-[#6b6863] mt-2 max-w-xl">
              Speak directly with our support team for fabric details, shoe sizing, or live order updates.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary bg-[#15803d] hover:bg-[#166534]"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp Us
              </a>
            )}
            <Link href="/contact" className="btn-secondary">
              Contact Form
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
