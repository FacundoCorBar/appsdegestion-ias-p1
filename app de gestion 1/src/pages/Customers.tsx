import { useMemo, useState } from "react";
import { Plus, Search, Edit2, Trash2, Users, History, Cake } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, fmtDate, fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Input, Modal, Badge, EmptyState, Label, Select, ConfirmDialog, Textarea } from "@/components/ui";
import toast from "react-hot-toast";

interface CForm {
  name: string; phone: string; email: string; address: string;
  notes: string; category: "normal" | "frecuente" | "vip"; birthday: string;
}
const EMPTY: CForm = { name: "", phone: "", email: "", address: "", notes: "", category: "normal", birthday: "" };

export default function Customers() {
  const user = useSession((s) => s.user)!;
  const isVendedor = user.role === "vendedor";
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<CForm>(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState<any>(null);
  const [toDelete, setToDelete] = useState<any>(null);

  const customers = useMemo(() => {
    let list = db.all("customers");
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q) || (c.phone || "").includes(q));
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [search, refresh]);

  // Compute stats per customer
  const stats = useMemo(() => {
    const out: Record<number, { count: number; total: number }> = {};
    db.find("sales", (s) => s.status === "completed" && s.customer_id).forEach((s) => {
      if (!out[s.customer_id]) out[s.customer_id] = { count: 0, total: 0 };
      out[s.customer_id].count++;
      out[s.customer_id].total += s.total;
    });
    return out;
  }, [refresh]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (c: any) => {
    setEditing(c);
    setForm({
      name: c.name, phone: c.phone || "", email: c.email || "",
      address: c.address || "", notes: c.notes || "",
      category: c.category, birthday: c.birthday || "",
    });
    setShowForm(true);
  };

  const save = () => {
    if (!form.name.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    if (editing) {
      db.update("customers", editing.id, form);
      audit(user.id, user.username, "CLIENTE_MOD", `Modificado: ${form.name}`);
      toast.success("Cliente actualizado");
    } else {
      db.insert("customers", { ...form, created_at: new Date().toISOString() });
      audit(user.id, user.username, "CLIENTE_NUEVO", `Creado: ${form.name}`);
      toast.success("Cliente creado");
    }
    setShowForm(false);
    setRefresh((r) => r + 1);
  };

  const doDelete = () => {
    if (!toDelete) return;
    db.delete("customers", toDelete.id);
    audit(user.id, user.username, "CLIENTE_BAJA", `Eliminado: ${toDelete.name}`);
    toast.success("Cliente eliminado");
    setRefresh((r) => r + 1);
  };

  return (
    <div className="p-6">
      <PageHeader
        title="Clientes"
        subtitle={`${customers.length} cliente(s)`}
        actions={!isVendedor && <Button onClick={openNew}><Plus className="h-4 w-4" /> Nuevo</Button>}
      />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre o teléfono…" className="pl-10" />
      </div>

      <Card className="overflow-hidden">
        {customers.length === 0 ? (
          <EmptyState icon={Users} title="Sin clientes" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">Teléfono</th>
                  <th className="px-3 py-2">Categoría</th>
                  <th className="px-3 py-2 text-right">Compras</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-3 py-2">Cumple</th>
                  <th className="px-3 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => {
                  const st = stats[c.id] || { count: 0, total: 0 };
                  return (
                    <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-3 py-2 font-medium">{c.name}</td>
                      <td className="px-3 py-2 text-slate-500">{c.phone || "—"}</td>
                      <td className="px-3 py-2">
                        <Badge color={c.category === "vip" ? "violet" : c.category === "frecuente" ? "blue" : "slate"}>
                          {c.category.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">{st.count}</td>
                      <td className="px-3 py-2 text-right font-semibold">{money(st.total)}</td>
                      <td className="px-3 py-2 text-slate-500 text-xs">
                        {c.birthday ? <span className="flex items-center gap-1"><Cake className="h-3 w-3" />{fmtDate(c.birthday)}</span> : "—"}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setShowHistory(c)}>
                            <History className="h-3.5 w-3.5" />
                          </Button>
                          {!isVendedor && (
                            <>
                              <Button size="sm" variant="ghost" onClick={() => openEdit(c)}>
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setToDelete(c)}>
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={showForm} onClose={() => setShowForm(false)}
        title={editing ? "Editar cliente" : "Nuevo cliente"} size="lg">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Label>Nombre *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </div>
          <div><Label>Teléfono</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div><Label>Email</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="col-span-2"><Label>Dirección</Label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div><Label>Categoría</Label>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as any })}>
              <option value="normal">Normal</option>
              <option value="frecuente">Frecuente</option>
              <option value="vip">VIP</option>
            </Select>
          </div>
          <div><Label>Cumpleaños</Label>
            <Input type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} />
          </div>
          <div className="col-span-2"><Label>Notas</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
          <Button onClick={save}>Guardar</Button>
        </div>
      </Modal>

      <Modal open={!!showHistory} onClose={() => setShowHistory(null)}
        title={`Historial - ${showHistory?.name || ""}`} size="lg">
        {showHistory && (() => {
          const sales = db.find("sales", (s) => s.customer_id === showHistory.id && s.status === "completed")
            .sort((a, b) => b.created_at.localeCompare(a.created_at));
          const total = sales.reduce((s, x) => s + x.total, 0);
          return (
            <>
              <div className="mb-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg flex justify-between text-sm">
                <span>{sales.length} compra(s)</span>
                <span className="font-semibold">Total: {money(total)}</span>
              </div>
              {sales.length === 0 ? <EmptyState icon={History} title="Sin compras" /> : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                    <tr>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Método</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((s) => (
                      <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-3 py-2">{fmtDateTime(s.created_at)}</td>
                        <td className="px-3 py-2">#{s.id}</td>
                        <td className="px-3 py-2 capitalize">{s.payment_method}</td>
                        <td className="px-3 py-2 text-right font-semibold">{money(s.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          );
        })()}
      </Modal>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={doDelete}
        title="Eliminar cliente" message={`¿Eliminar "${toDelete?.name}"?`} danger />
    </div>
  );
}
