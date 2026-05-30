import { useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatMoney } from "../utils/format";
import { NumericInput } from "../components/NumericInput";
import type { Product } from "../types";

const EMPTY = { code: "", name: "", description: "", price: "", cost: "", stock: "", minStock: "", category: "" };

export default function Products() {
  const { products, addProduct, updateProduct, deleteProduct, settings, currentUser } = useApp();
  const isAdmin = currentUser?.role === "admin";
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q);
  });

  const openNew = () => { setEditingId(null); setForm(EMPTY); setErrors({}); setOpen(true); };
  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      code: p.code,
      name: p.name,
      description: p.description,
      price: String(p.price),
      cost: String(p.cost),
      stock: String(p.stock),
      minStock: String(p.minStock),
      category: p.category,
    });
    setErrors({});
    setOpen(true);
  };

  const submit = () => {
    const err: Record<string, string> = {};
    if (!form.code.trim()) err.code = "Requerido";
    if (!form.name.trim()) err.name = "Requerido";
    if (!form.price || Number(form.price) <= 0) err.price = "Debe ser mayor a 0";
    if (!form.cost || Number(form.cost) < 0) err.cost = "Inválido";
    if (!form.stock || Number(form.stock) < 0) err.stock = "Inválido";
    if (!form.minStock || Number(form.minStock) < 0) err.minStock = "Inválido";
    if (Object.keys(err).length) { setErrors(err); return; }

    const data = {
      code: form.code.trim(),
      name: form.name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      cost: Number(form.cost),
      stock: Math.floor(Number(form.stock)),
      minStock: Math.floor(Number(form.minStock)),
      category: form.category.trim(),
    };

    if (editingId) updateProduct(editingId, data);
    else addProduct(data);
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Productos</h1>
          <p className="text-sm text-slate-500">Gestiona tu catálogo y stock</p>
        </div>
        <button onClick={openNew} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> Nuevo producto
        </button>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar productos..."
        className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-4 py-3 text-right">Costo</th>
                <th className="px-4 py-3 text-right">Precio</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Sin productos</td></tr>
              )}
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.code}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.category}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{formatMoney(p.cost, settings.currencySymbol)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatMoney(p.price, settings.currencySymbol)}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.stock <= p.minStock ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openEdit(p)} className="mr-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600">
                      <Pencil className="h-4 w-4" />
                    </button>
                    {isAdmin && (
                      <button onClick={() => { if (confirm(`¿Eliminar "${p.name}"?`)) deleteProduct(p.id); }} className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <Modal onClose={() => setOpen(false)} title={editingId ? "Editar producto" : "Nuevo producto"}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Código" error={errors.code}>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input" />
            </Field>
            <Field label="Nombre" error={errors.name}>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
            </Field>
            <Field label="Categoría">
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input" />
            </Field>
            <Field label="Descripción">
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input" />
            </Field>
            <Field label="Costo" error={errors.cost}>
              <NumericInput value={form.cost} onChange={(v) => setForm({ ...form, cost: v })} allowDecimal placeholder="0.00" />
            </Field>
            <Field label="Precio" error={errors.price}>
              <NumericInput value={form.price} onChange={(v) => setForm({ ...form, price: v })} allowDecimal placeholder="0.00" />
            </Field>
            <Field label="Stock" error={errors.stock}>
              <NumericInput integerOnly value={form.stock} onChange={(v) => setForm({ ...form, stock: v })} placeholder="0" />
            </Field>
            <Field label="Stock mínimo" error={errors.minStock}>
              <NumericInput integerOnly value={form.minStock} onChange={(v) => setForm({ ...form, minStock: v })} placeholder="0" />
            </Field>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button onClick={() => setOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
            <button onClick={submit} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Guardar</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
