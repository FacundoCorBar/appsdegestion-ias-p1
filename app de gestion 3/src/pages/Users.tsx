import { useState } from "react";
import { Plus, Pencil, Trash2, X, Shield, User as UserIcon } from "lucide-react";
import { useApp } from "../context/AppContext";
import type { Role, User } from "../types";

const EMPTY = { username: "", password: "", name: "", role: "vendedor" as Role, active: true };

export default function UsersPage() {
  const { users, addUser, updateUser, deleteUser, currentUser } = useApp();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Solo admin debería llegar aquí, pero por seguridad:
  if (currentUser?.role !== "admin") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
        No tienes permisos para acceder a esta sección.
      </div>
    );
  }

  const openNew = () => { setEditingId(null); setForm(EMPTY); setErrors({}); setOpen(true); };
  const openEdit = (u: User) => {
    setEditingId(u.id);
    setForm({ username: u.username, password: u.password, name: u.name, role: u.role, active: u.active });
    setErrors({});
    setOpen(true);
  };

  const submit = () => {
    const err: Record<string, string> = {};
    if (!form.username.trim()) err.username = "Requerido";
    if (!form.password.trim()) err.password = "Requerido";
    if (!form.name.trim()) err.name = "Requerido";
    if (Object.keys(err).length) { setErrors(err); return; }

    const data = {
      username: form.username.trim(),
      password: form.password,
      name: form.name.trim(),
      role: form.role,
      active: form.active,
    };

    if (editingId) updateUser(editingId, data);
    else addUser(data);
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Usuarios</h1>
          <p className="text-sm text-slate-500">Gestiona accesos y roles del sistema</p>
        </div>
        <button onClick={openNew} className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> Nuevo usuario
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {users.map((u) => (
          <div key={u.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-start gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${u.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-indigo-100 text-indigo-700"}`}>
                {u.role === "admin" ? <Shield className="h-5 w-5" /> : <UserIcon className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{u.name}</p>
                <p className="truncate text-xs text-slate-500">@{u.username}</p>
              </div>
              {!u.active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">Inactivo</span>}
            </div>
            <div className="mb-3 flex items-center justify-between">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${u.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-indigo-100 text-indigo-700"}`}>{u.role}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEdit(u)} className="flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Pencil className="h-3 w-3" /> Editar
              </button>
              {u.id !== currentUser.id && (
                <button onClick={() => { if (confirm(`¿Eliminar a ${u.name}?`)) deleteUser(u.id); }} className="flex items-center justify-center rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">{editingId ? "Editar usuario" : "Nuevo usuario"}</h2>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Nombre completo</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Usuario</label>
                <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="input" />
                {errors.username && <p className="mt-1 text-xs text-red-600">{errors.username}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Contraseña</label>
                <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input" />
                {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Rol</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="input">
                  <option value="vendedor">Vendedor</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4" />
                Activo
              </label>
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
