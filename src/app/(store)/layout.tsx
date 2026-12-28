import { StoreHeader } from "@/components/store/Header";
import { StoreFooter } from "@/components/store/Footer";
import { WhatsAppFloatingButton } from "@/components/store/WhatsAppButton";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <StoreFooter />
      <WhatsAppFloatingButton />
    </div>
  );
}
