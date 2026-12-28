"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Category, Department, ProductType } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";

export default function AdminCategoriesPage() {
  const { notify } = useStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState<Department>("men");
  const [productType, setProductType] = useState<ProductType>("clothing");
  const [description, setDescription] = useState("");

  async function load() {
    const res = await fetch("/api/admin/categories");
    if (res.ok) {
      const data = await res.json();
      setCategories(data.categories || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, department, product_type: productType, description }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not create category.", "error");
      return;
    }
    setName("");
    setDescription("");
    notify("Category added.");
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this category?")) return;
    await fetch(`/api/admin/categories?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">Taxonomy</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium">Categories</h1>
      </div>

      <form onSubmit={handleCreate} className="bg-white border border-[#e5e2dc] p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
        <div>
          <label className="field-label">Category Name *</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Formal Shirts" className="field-input text-xs" />
        </div>
        <div>
          <label className="field-label">Department</label>
          <select value={department} onChange={(e) => setDepartment(e.target.value as Department)} className="field-input text-xs">
            <option value="men">Men</option>
            <option value="women">Women</option>
            <option value="kids">Kids</option>
          </select>
        </div>
        <div>
          <label className="field-label">Type</label>
          <select value={productType} onChange={(e) => setProductType(e.target.value as ProductType)} className="field-input text-xs">
            <option value="clothing">Clothing</option>
            <option value="shoes">Shoes</option>
          </select>
        </div>
        <button type="submit" className="btn-primary py-2.5">
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </form>

      <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.14em] text-[#6b6863] text-left">
            <tr>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Slug</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e2dc]">
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4 font-medium">{c.name}</td>
                <td className="py-3 px-4 font-mono text-[#6b6863]">{c.slug}</td>
                <td className="py-3 px-4 uppercase">{c.department}</td>
                <td className="py-3 px-4 uppercase">{c.product_type}</td>
                <td className="py-3 px-4 text-right">
                  <button type="button" onClick={() => remove(c.id)} className="text-rose-700 p-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
