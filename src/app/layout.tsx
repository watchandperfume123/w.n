import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { StoreProviders } from "@/components/providers/StoreProviders";
import { getPublicStoreSettings } from "@/lib/queries/storefront";

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif-loaded",
  display: "swap",
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "W.N. FASHION — Modern Apparel & Footwear for Men, Women & Kids",
    template: "%s | W.N. FASHION",
  },
  description:
    "Discover refined clothing and handcrafted footwear for Men, Women, and Kids at W.N. FASHION. Nationwide Cash on Delivery across Pakistan.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getPublicStoreSettings();

  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body className="min-h-screen bg-[#faf9f6] text-[#111110] antialiased">
        <StoreProviders initialSettings={settings}>{children}</StoreProviders>
      </body>
    </html>
  );
}
