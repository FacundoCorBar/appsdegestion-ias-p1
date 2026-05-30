import { useMemo, useState } from "react";
import { Users, Plus, Pencil, Trash2, Search, Eye, Trophy, Cake } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type Client, type ClientCategory } from "../lib/db";
import { money, fmtDateTime, fmtDate, inPeriod } from "../lib/format";
import { Card, PageHeader, Button, Input, Select, Textarea, Modal, Badge, Th, Td, EmptyState } from "../components/ui";

const empty = (): Client => ({ id: "", name: "", phone: "", email: "", address: "", notes: "", category: "normal", birthday: "", createdAt: "" });
const catColor: Record<ClientCategory, string> = { normal: "slate", frecuente: "blue", vip: "violet" };

export default function Clientes() {
  const data = useDB();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Client | null>(null);
  const [detail, setDetail] = useState<Client | null>(null);
  const [showRanking, setShowRanking] = useState(false);

  const clients = useMemo(() => data.clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), [data.clients, q]);

  const salesOf = (id: string) => data.sales.filter((s) => s.clientId === id && s.status === "completada");
  const totalOf = (id: string) => salesOf(id).reduce((a, s) => a + s.total, 0);

  const save = () => {
    if (!form || !form.name.trim()) { alert("El nombre es obligatorio"); return; }
    const isNew = !form.id;
    db.update((d) => {
      if (isNew) d.clients.push({ ...form, id: uid(), createdAt: new Date().toISOString() });
      else Object.assign(d.clients.find((c) => c.id === form.id)!, form);
    });
    logAction(user!.id, user!.name, "Cliente", `${isNew ? "Alta" : "Edición"} de cliente: ${form.name}`);
    setForm(null);
  };

  const del = (c: Client) => {
    if (!confirm(`¿Eliminar a ${c.name}?`)) return;
    db.update((d) => { d.clients = d.clients.filter((x) => x.id !== c.id); });
    logAction(user!.id, user!.name, "Cliente", `Eliminación de cliente: ${c.name}`);
  };

  const ranking = [...data.clients]
    .map((c) => ({ c, total: salesOf(c.id).filter((s) => inPeriod(s.date, "month")).reduce((a, s) => a + s.total, 0) }))
    .filter((r) => r.total > 0).sort((a, b) => b.total - a.total).slice(0, 10);

  const upcomingBday = data.clients.filter((c) => {
    if (!c.birthday) return false;
    const b = new Date(c.birthday); const now = new Date();
    const next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
    const diff = (next.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000;
    return diff >= 0 && diff <= 15;
  });

  return (
    <div>
      <PageHeader title="Clientes" subtitle="Base de clientes, categorías y fidelización" icon={<Users size={22} />}
        actions={<><Button variant="secondary" onClick={() => setShowRanking(true)}><Trophy size={16} /> Más rentables</Button><Button onClick={() => setForm(empty())}><Plus size={16} /> Nuevo cliente</Button></>} />

      {upcomingBday.length > 0 && (
        <Card className="mb-4 flex items-center gap-2 border-pink-200 bg-pink-50 p-3 text-sm text-pink-700 dark:border-pink-500/30 dark:bg-pink-500/10 dark:text-pink-300">
          <Cake size={18} /> Cumpleaños próximos: {upcomingBday.map((c) => `${c.name} (${fmtDate(c.birthday).slice(0, 5)})`).join(" · ")}
        </Card>
      )}

      <div className="relative mb-4">
        <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente..." className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white" />
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Nombre</Th><Th>Teléfono</Th><Th>Categoría</Th><Th className="text-right">Total comprado</Th><Th></Th></tr></thead>
          <tbody>
            {clients.length === 0 && <tr><td colSpan={5}><EmptyState icon={<Users size={40} />} title="Sin clientes" /></td></tr>}
            {clients.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td><div className="font-semibold text-slate-800 dark:text-slate-100">{c.name}</div><div className="text-xs text-slate-400">{c.email}</div></Td>
                <Td>{c.phone || "—"}</Td>
                <Td><Badge color={catColor[c.category]}>{c.category.toUpperCase()} · {data.settings.autoDiscounts[c.category]}% off</Badge></Td>
                <Td className="text-right font-semibold">{money(totalOf(c.id))}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setDetail(c)} title="Ver historial" className="rounded p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10"><Eye size={16} /></button>
                    <button onClick={() => setForm(c)} className="rounded p-1.5 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"><Pencil size={16} /></button>
                    <button onClick={() => del(c)} className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 size={16} /></button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar cliente" : "Nuevo cliente"} wide>
        {form && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Dirección" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Select label="Categoría" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ClientCategory })}>
              <option value="normal">Normal</option><option value="frecuente">Frecuente</option><option value="vip">VIP</option>
            </Select>
            <Input label="Cumpleaños (opcional)" type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} />
            <div className="sm:col-span-2"><Textarea label="Notas" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2"><Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={save}>Guardar</Button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Historial de ${detail?.name}`} wide>
        {detail && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><p className="text-slate-400">Categoría</p><Badge color={catColor[detail.category]}>{detail.category}</Badge></div>
              <div><p className="text-slate-400">Compras</p><p className="font-bold">{salesOf(detail.id).length}</p></div>
              <div><p className="text-slate-400">Total gastado</p><p className="font-bold">{money(totalOf(detail.id))}</p></div>
              <div><p className="text-slate-400">Cumpleaños</p><p className="font-bold">{detail.birthday ? fmtDate(detail.birthday) : "—"}</p></div>
            </div>
            {detail.notes && <p className="rounded-lg bg-slate-50 p-2 text-sm dark:bg-slate-700/40">📝 {detail.notes}</p>}
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha</Th><Th>Productos</Th><Th>Pago</Th><Th className="text-right">Total</Th></tr></thead>
              <tbody>
                {salesOf(detail.id).length === 0 && <tr><td colSpan={4} className="py-4 text-center text-sm text-slate-400">Sin compras registradas</td></tr>}
                {salesOf(detail.id).map((s) => (
                  <tr key={s.id} className="border-t border-slate-100 dark:border-slate-700/50">
                    <Td>{fmtDateTime(s.date)}</Td><Td>{s.items.reduce((a, i) => a + i.qty, 0)} items</Td><Td className="capitalize">{s.paymentMethod}</Td><Td className="text-right font-semibold">{money(s.total)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <Modal open={showRanking} onClose={() => setShowRanking(false)} title="Clientes más rentables (último mes)">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>#</Th><Th>Cliente</Th><Th className="text-right">Total</Th></tr></thead>
          <tbody>
            {ranking.length === 0 && <tr><td colSpan={3} className="py-4 text-center text-sm text-slate-400">Sin datos del período</td></tr>}
            {ranking.map((r, i) => (
              <tr key={r.c.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td>{i + 1}</Td><Td className="font-semibold">{r.c.name}</Td><Td className="text-right font-bold">{money(r.total)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>
    </div>
  );
}
