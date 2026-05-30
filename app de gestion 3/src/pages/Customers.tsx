import { useState } from "react";
import { Plus, Pencil, Trash2, X, Users as UsersIcon } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDate } from "../utils/format";
import { NumericInput } from "../components/NumericInput";
import type { Customer } from "../types";

const EMPTY = { name: "", document: "", phone: "", email: "", address: "", notes: "" };

export default function Customers() {
  const { customers, addCustomer, updateCustomer, deleteCustomer, currentUser } = useApp();
  const isAdmin = currentUser?.role === "admin";
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.document.includes(q) || c.phone.includes(q);
  });

  const openNew = () => { setEditingId(null); setForm(EMPTY); setErrors({}); setOpen(true); };
  const openEdit = (c: Customer) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      document: c.document,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
    });
    setErrors({});
    setOpen(true);
  };

  const submit = () => {
    const err: Record<string, string> = {};
    if (!form.name.trim()) err.name = "Requerido";
    if (!form.document.trim()) err.document = "Requerido";
    else if (!/^\d+$/.test(form.document.trim())) err.document = "Solo números";
    if (form.phone && !/^\d+$/.test(form.phone.trim())) err.phone = "Solo números";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) err.email = "Email inválido";
    if (Object.keys(err).length) { setErrors(err); return; }

    const data = {
      name: form.name.trim(),
      document: form.document.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      notes: form.notes.trim(),
    };

    if (editingId) updateCustomer(editingId, data);
    else addCustomer(data);
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? "Puedes crear, editar y eliminar clientes"
              : "Como vendedor puedes crear y editar clientes (eliminar solo admin)"}
          </p>
        </div>
        <button onClick={openNew} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> Nuevo cliente
        </button>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por nombre, DNI o teléfono..."
        className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Documento</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Alta</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Sin clientes</td></tr>
              )}
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                        <UsersIcon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{c.name}</p>
                        {c.address && <p className="text-xs text-slate-500">{c.address}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{c.document}</td>
                  <td className="px-4 py-3 text-slate-600">{c.phone || "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{c.email || "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(c.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openEdit(c)} className="mr-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600" title="Editar">
                      <Pencil className="h-4 w-4" />
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => { if (confirm(`¿Eliminar a "${c.name}"?`)) deleteCustomer(c.id); }}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        title="Eliminar"
                      >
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">{editingId ? "Editar cliente" : "Nuevo cliente"}</h2>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Nombre *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">DNI / CUIT * (solo números)</label>
                <NumericInput integerOnly value={form.document} onChange={(v) => setForm({ ...form, document: v })} placeholder="00000000" />
                {errors.document && <p className="mt-1 text-xs text-red-600">{errors.document}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Teléfono (solo números)</label>
                <NumericInput integerOnly value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="1123456789" />
                {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
                <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Dirección</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Notas</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="input resize-none" />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button onClick={submit} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
