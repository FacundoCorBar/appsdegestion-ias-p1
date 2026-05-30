import { useState } from "react";
import { Truck, Plus, Pencil, Trash2, Eye, ClipboardList, Scale } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type Supplier } from "../lib/db";
import { money, fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Input, Textarea, Modal, Th, Td, EmptyState, Badge } from "../components/ui";

const empty = (): Supplier => ({ id: "", name: "", phone: "", email: "", address: "", notes: "", terms: "", createdAt: "" });

export default function Proveedores() {
  const data = useDB();
  const { user } = useAuth();
  const [form, setForm] = useState<Supplier | null>(null);
  const [detail, setDetail] = useState<Supplier | null>(null);
  const [showRestock, setShowRestock] = useState(false);
  const [showCompare, setShowCompare] = useState(false);

  const prodName = (id: string) => data.products.find((p) => p.id === id)?.name ?? "—";

  const save = () => {
    if (!form || !form.name.trim()) { alert("El nombre es obligatorio"); return; }
    const isNew = !form.id;
    db.update((d) => {
      if (isNew) d.suppliers.push({ ...form, id: uid(), createdAt: new Date().toISOString() });
      else Object.assign(d.suppliers.find((s) => s.id === form.id)!, form);
    });
    logAction(user!.id, user!.name, "Proveedor", `${isNew ? "Alta" : "Edición"}: ${form.name}`);
    setForm(null);
  };
  const del = (s: Supplier) => {
    if (!confirm(`¿Eliminar ${s.name}?`)) return;
    db.update((d) => { d.suppliers = d.suppliers.filter((x) => x.id !== s.id); });
    logAction(user!.id, user!.name, "Proveedor", `Eliminación: ${s.name}`);
  };

  const purchasesOf = (id: string) => data.purchases.filter((p) => p.supplierId === id);
  const productsOf = (id: string) => data.products.filter((p) => p.supplierId === id);

  // reposición agrupada por proveedor
  const restock = data.suppliers.map((s) => ({ s, items: productsOf(s.id).filter((p) => p.stock <= p.minStock) })).filter((g) => g.items.length > 0);

  // comparativa: productos con mismo nombre en distintos proveedores
  const byName: Record<string, { supplier: string; cost: number }[]> = {};
  data.products.forEach((p) => {
    const key = p.name.toLowerCase();
    byName[key] = byName[key] || [];
    byName[key].push({ supplier: data.suppliers.find((s) => s.id === p.supplierId)?.name ?? "—", cost: p.cost });
  });
  const compare = Object.entries(byName).filter(([, v]) => v.length > 1);

  return (
    <div>
      <PageHeader title="Proveedores" subtitle="Proveedores, compras y reposición" icon={<Truck size={22} />}
        actions={<><Button variant="secondary" onClick={() => setShowCompare(true)}><Scale size={16} /> Comparar precios</Button><Button variant="secondary" onClick={() => setShowRestock(true)}><ClipboardList size={16} /> Lista de reposición</Button><Button onClick={() => setForm(empty())}><Plus size={16} /> Nuevo</Button></>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.suppliers.map((s) => (
          <Card key={s.id} className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100">{s.name}</p>
                <p className="text-xs text-slate-400">{s.phone} · {s.email}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => setDetail(s)} className="rounded p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10"><Eye size={15} /></button>
                <button onClick={() => setForm(s)} className="rounded p-1.5 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"><Pencil size={15} /></button>
                <button onClick={() => del(s)} className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="mt-2 flex gap-4 text-sm">
              <span className="text-slate-500">{productsOf(s.id).length} productos</span>
              <span className="text-slate-500">{purchasesOf(s.id).length} compras</span>
            </div>
            {s.terms && <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-500 dark:bg-slate-700/40">📋 {s.terms}</p>}
          </Card>
        ))}
        {data.suppliers.length === 0 && <Card className="sm:col-span-2 lg:col-span-3"><EmptyState icon={<Truck size={40} />} title="Sin proveedores" /></Card>}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar proveedor" : "Nuevo proveedor"} wide>
        {form && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Dirección" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <div className="sm:col-span-2"><Textarea label="Condiciones comerciales (plazo de pago, descuentos por volumen, etc.)" rows={2} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} /></div>
            <div className="sm:col-span-2"><Textarea label="Notas" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2"><Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={save}>Guardar</Button></div>
          </div>
        )}
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name ?? ""} wide>
        {detail && (
          <div className="space-y-4">
            <div>
              <h4 className="mb-2 font-bold">Productos asociados</h4>
              <div className="flex flex-wrap gap-2">
                {productsOf(detail.id).map((p) => <Badge key={p.id} color="indigo">{p.name} ({money(p.cost)})</Badge>)}
                {productsOf(detail.id).length === 0 && <span className="text-sm text-slate-400">Ninguno</span>}
              </div>
            </div>
            <div>
              <h4 className="mb-2 font-bold">Historial de compras</h4>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha</Th><Th>Producto</Th><Th className="text-right">Cant</Th><Th className="text-right">Precio</Th></tr></thead>
                <tbody>
                  {purchasesOf(detail.id).length === 0 && <tr><td colSpan={4} className="py-4 text-center text-sm text-slate-400">Sin compras</td></tr>}
                  {purchasesOf(detail.id).map((p) => (
                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-700/50">
                      <Td>{fmtDateTime(p.date)}</Td><Td>{prodName(p.productId)}</Td><Td className="text-right">{p.qty}</Td><Td className="text-right">{money(p.unitPrice)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={showRestock} onClose={() => setShowRestock(false)} title="Productos a reponer por proveedor" wide>
        <div className="space-y-4">
          {restock.length === 0 && <EmptyState icon={<ClipboardList size={40} />} title="Nada para reponer" subtitle="Todos los productos están por encima del mínimo." />}
          {restock.map((g) => (
            <div key={g.s.id}>
              <h4 className="mb-1 font-bold text-indigo-600 dark:text-indigo-400">{g.s.name}</h4>
              <ul className="space-y-1">
                {g.items.map((p) => (
                  <li key={p.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-700/40">
                    <span>{p.name}</span><span className="text-amber-600">Stock {p.stock} / mín {p.minStock}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={showCompare} onClose={() => setShowCompare(false)} title="Comparativa de precios entre proveedores" wide>
        {compare.length === 0 ? <EmptyState icon={<Scale size={40} />} title="Sin productos comparables" subtitle="No hay productos con el mismo nombre en distintos proveedores." /> : (
          <div className="space-y-3">
            {compare.map(([name, opts]) => (
              <div key={name}>
                <p className="font-semibold capitalize">{name}</p>
                <div className="flex flex-wrap gap-2">
                  {opts.sort((a, b) => a.cost - b.cost).map((o, i) => (
                    <Badge key={i} color={i === 0 ? "green" : "slate"}>{o.supplier}: {money(o.cost)}{i === 0 && " ✓ mejor"}</Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
