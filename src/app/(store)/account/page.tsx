"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, Package, Plus, Trash2, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/components/providers/StoreProviders";
import { PAKISTAN_PROVINCES } from "@/lib/utils";
import type { SavedAddress } from "@/lib/types";

export default function AccountPage() {
  const router = useRouter();
  const { user, refreshAuth, notify } = useStore();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: "Home",
    recipient_name: "",
    phone: "",
    street_line1: "",
    city: "",
    province: "Punjab",
    postal_code: "",
    is_default: true,
  });

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          setFullName(data.profile.full_name || data.user?.fullName || "");
          setPhone(data.profile.phone || data.user?.phone || "");
        }
      });
    fetch("/api/addresses")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.addresses) setAddresses(data.addresses);
      });
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, phone: phone || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await refreshAuth();
      notify("Profile updated.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update profile.", "error");
    } finally {
      setSavingProfile(false);
    }
  }

  async function addAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newAddr, country: "Pakistan" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAddresses((prev) => [data.address, ...prev]);
      setShowAddrForm(false);
      notify("Address saved.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save address.", "error");
    }
  }

  async function deleteAddress(id: string) {
    await fetch(`/api/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    notify("Address removed", "info");
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    await refreshAuth();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e2dc] pb-6 mb-8">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">My Account</p>
          <h1 className="font-serif text-4xl font-medium">
            {fullName || user?.email || "Welcome"}
          </h1>
        </div>
        <div className="flex gap-3">
          <Link href="/account/orders" className="btn-secondary">
            <Package className="w-4 h-4" /> Order History
          </Link>
          <button type="button" onClick={handleSignOut} className="btn-ghost">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile */}
        <div className="lg:col-span-5">
          <form onSubmit={saveProfile} className="bg-white border border-[#e5e2dc] p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold flex items-center gap-2">
              <User className="w-4 h-4 text-[#9a7b4f]" /> Profile Details
            </h2>
            <div>
              <label className="field-label">Email</label>
              <input type="email" disabled value={user?.email || ""} className="field-input bg-[#f2efe9]" />
            </div>
            <div>
              <label className="field-label">Full Name</label>
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="field-input" />
            </div>
            <div>
              <label className="field-label">Phone / WhatsApp</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="field-input" />
            </div>
            <button type="submit" disabled={savingProfile} className="btn-primary w-full">
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>

        {/* Addresses */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#9a7b4f]" /> Saved Addresses
            </h2>
            <button type="button" onClick={() => setShowAddrForm((v) => !v)} className="btn-ghost py-1.5 px-3">
              <Plus className="w-3.5 h-3.5" /> Add Address
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={addAddress} className="bg-white border border-[#e5e2dc] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input placeholder="Label (Home / Office)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="field-input text-xs" required />
              <input placeholder="Recipient Name" value={newAddr.recipient_name} onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })} className="field-input text-xs" required />
              <input placeholder="Phone" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="field-input text-xs" required />
              <input placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="field-input text-xs" required />
              <input placeholder="Street Address" value={newAddr.street_line1} onChange={(e) => setNewAddr({ ...newAddr, street_line1: e.target.value })} className="field-input text-xs sm:col-span-2" required />
              <select value={newAddr.province} onChange={(e) => setNewAddr({ ...newAddr, province: e.target.value })} className="field-input text-xs">
                {PAKISTAN_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <input placeholder="Postal Code" value={newAddr.postal_code} onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })} className="field-input text-xs" />
              <button type="submit" className="btn-primary sm:col-span-2 py-2.5">Save Address</button>
            </form>
          )}

          {addresses.length === 0 ? (
            <div className="bg-white border border-[#e5e2dc] p-10 text-center text-sm text-[#6b6863]">
              No saved delivery addresses yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {addresses.map((a) => (
                <div key={a.id} className="bg-white border border-[#e5e2dc] p-5 text-sm flex flex-col justify-between gap-3">
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-[0.14em] text-[#9a7b4f] mb-1">
                      {a.label} {a.is_default ? "· Default" : ""}
                    </p>
                    <p className="font-medium">{a.recipient_name}</p>
                    <p className="text-xs text-[#6b6863] mt-0.5">{a.street_line1}</p>
                    <p className="text-xs text-[#6b6863]">{a.city}, {a.province}</p>
                    <p className="text-xs text-[#6b6863]">{a.phone}</p>
                  </div>
                  <button type="button" onClick={() => deleteAddress(a.id)} className="inline-flex items-center gap-1 text-xs text-rose-700 hover:underline self-start cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
