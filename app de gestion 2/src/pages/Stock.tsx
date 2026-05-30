import { useMemo, useState } from "react";
import { Boxes, Plus, Pencil, Search, FileDown, FileSpreadsheet, SlidersHorizontal, Truck, History, AlertTriangle } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type Product } from "../lib/db";
import { money, fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Input, Select, Modal, Badge, Th, Td, EmptyState } from "../components/ui";
import { exportPDF, exportExcel } from "../lib/export";

const empty = (): Product => ({ id: "", name: "", code: "", categoryId: "", supplierId: "", cost: 0, price: 0, stock: 0, minStock: 0, createdAt: "" });

export default function Stock() {
  const data = useDB();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [form, setForm] = useState<Product | null>(null);
  const [adjust, setAdjust] = useState<Product | null>(null);
  const [purchase, setPurchase] = useState<Product | null>(null);
  const [showHist, setShowHist] = useState(false);

  const [adjQty, setAdjQty] = useState(""); const [adjReason, setAdjReason] = useState("");
  const [purQty, setPurQty] = useState(""); const [purPrice, setPurPrice] = useState("");

  const cats = data.categories.filter((c) => c.type === "product");
  const supName = (id: string) => data.suppliers.find((s) => s.id === id)?.name ?? "—";
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? "—";

  const products = useMemo(() => {
    const s = q.toLowerCase();
    return data.products.filter((p) =>
      (!s || p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s)) &&
      (!catFilter || p.categoryId === catFilter),
    );
  }, [data.products, q, catFilter]);

  const margin = (p: Product) => (p.cost > 0 ? Math.round(((p.price - p.cost) / p.cost) * 100) : 0);

  const save = () => {
    if (!form || !form.name.trim()) { alert("El nombre es obligatorio"); return; }
    const isNew = !form.id;
    db.update((d) => {
      if (isNew) {
        d.products.push({ ...form, id: uid(), createdAt: new Date().toISOString() });
      } else {
        const prev = d.products.find((p) => p.id === form.id)!;
        if (prev.price !== form.price) {
          d.priceHistory.unshift({ id: uid(), productId: form.id, oldPrice: prev.price, newPrice: form.price, userId: user!.id, userName: user!.name, date: new Date().toISOString() });
          logAction(user!.id, user!.name, "Precio", `Cambio de precio ${prev.name}: ${money(prev.price)} → ${money(form.price)}`);
        }
        Object.assign(prev, form);
      }
    });
    logAction(user!.id, user!.name, "Producto", `${isNew ? "Alta" : "Modificación"} de producto: ${form.name}`);
    setForm(null);
  };

  const doAdjust = () => {
    if (!adjust) return;
    const qty = parseInt(adjQty);
    if (!qty || !adjReason.trim()) { alert("Ingresá cantidad (puede ser negativa) y motivo"); return; }
    db.update((d) => {
      const p = d.products.find((x) => x.id === adjust.id)!;
      p.stock += qty;
      d.stockAdjustments.unshift({ id: uid(), productId: adjust.id, qty, reason: adjReason, userId: user!.id, userName: user!.name, date: new Date().toISOString() });
    });
    logAction(user!.id, user!.name, "Ajuste stock", `${adjust.name}: ${qty > 0 ? "+" : ""}${qty} (${adjReason})`);
    setAdjQty(""); setAdjReason(""); setAdjust(null);
  };

  const doPurchase = () => {
    if (!purchase) return;
    const qty = parseInt(purQty); const price = parseFloat(purPrice);
    if (!qty || qty <= 0 || !price) { alert("Completá cantidad y precio"); return; }
    db.update((d) => {
      const p = d.products.find((x) => x.id === purchase.id)!;
      p.stock += qty; p.cost = price;
      d.purchases.unshift({ id: uid(), supplierId: purchase.supplierId, productId: purchase.id, qty, unitPrice: price, date: new Date().toISOString(), userId: user!.id });
    });
    logAction(user!.id, user!.name, "Compra", `Compra ${qty}x ${purchase.name} a ${money(price)}`);
    setPurQty(""); setPurPrice(""); setPurchase(null);
  };

  const expRows = products.map((p) => ({
    Codigo: p.code, Nombre: p.name, Categoria: catName(p.categoryId), Proveedor: supName(p.supplierId),
    Costo: p.cost, Precio: p.price, Margen: margin(p) + "%", Stock: p.stock, StockMin: p.minStock,
  }));

  return (
    <div>
      <PageHeader
        title="Stock" subtitle="Gestión completa de productos e inventario" icon={<Boxes size={22} />}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowHist(true)}><History size={16} /> Historiales</Button>
            <Button variant="secondary" onClick={() => exportExcel(expRows, "stock")}><FileSpreadsheet size={16} /> Excel</Button>
            <Button variant="secondary" onClick={() => exportPDF("Listado de Stock", ["Código", "Nombre", "Cat.", "Costo", "Precio", "Margen", "Stock"], products.map((p) => [p.code, p.name, catName(p.categoryId), money(p.cost), money(p.price), margin(p) + "%", p.stock]), "stock")}><FileDown size={16} /> PDF</Button>
            <Button onClick={() => setForm(empty())}><Plus size={16} /> Nuevo producto</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-50">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o código..." className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white">
          <option value="">Todas las categorías</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-200">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Producto</Th><Th>Categoría</Th><Th>Proveedor</Th><Th className="text-right">Costo</Th><Th className="text-right">Venta</Th><Th className="text-right">Margen</Th><Th className="text-center">Stock</Th><Th></Th></tr></thead>
          <tbody>
            {products.length === 0 && <tr><td colSpan={8}><EmptyState icon={<Boxes size={40} />} title="Sin productos" /></td></tr>}
            {products.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td><div className="font-semibold text-slate-800 dark:text-slate-100">{p.name}</div><div className="text-xs text-slate-400">{p.code}</div></Td>
                <Td>{catName(p.categoryId)}</Td>
                <Td>{supName(p.supplierId)}</Td>
                <Td className="text-right">{money(p.cost)}</Td>
                <Td className="text-right font-semibold">{money(p.price)}</Td>
                <Td className="text-right"><Badge color={margin(p) >= 50 ? "green" : margin(p) >= 20 ? "amber" : "red"}>{margin(p)}%</Badge></Td>
                <Td className="text-center">
                  <span className={`font-bold ${p.stock <= 0 ? "text-red-600" : p.stock <= p.minStock ? "text-amber-600" : "text-emerald-600"}`}>{p.stock}</span>
                  {p.stock <= p.minStock && <AlertTriangle size={13} className="ml-1 inline text-amber-500" />}
                  <div className="text-xs text-slate-400">mín {p.minStock}</div>
                </Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setPurchase(p)} title="Registrar compra" className="rounded p-1.5 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-500/10"><Truck size={16} /></button>
                    <button onClick={() => setAdjust(p)} title="Ajustar stock" className="rounded p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10"><SlidersHorizontal size={16} /></button>
                    <button onClick={() => setForm(p)} title="Editar" className="rounded p-1.5 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"><Pencil size={16} /></button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Form ABM */}
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar producto" : "Nuevo producto"} wide>
        {form && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Código" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <Select label="Categoría" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Sin categoría</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select label="Proveedor" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
              <option value="">Sin proveedor</option>{data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Input label="Precio de costo" type="number" value={form.cost || ""} onChange={(e) => setForm({ ...form, cost: +e.target.value })} />
            <Input label="Precio de venta" type="number" value={form.price || ""} onChange={(e) => setForm({ ...form, price: +e.target.value })} />
            <Input label="Stock actual" type="number" value={form.stock || ""} onChange={(e) => setForm({ ...form, stock: +e.target.value })} disabled={!!form.id} />
            <Input label="Stock mínimo" type="number" value={form.minStock || ""} onChange={(e) => setForm({ ...form, minStock: +e.target.value })} />
            {form.cost > 0 && <div className="sm:col-span-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-700/40">Margen de ganancia: <b className="text-emerald-600">{form.cost > 0 ? Math.round(((form.price - form.cost) / form.cost) * 100) : 0}%</b> · Ganancia unitaria: <b>{money(form.price - form.cost)}</b></div>}
            <div className="sm:col-span-2 flex justify-end gap-2"><Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={save}>Guardar</Button></div>
          </div>
        )}
      </Modal>

      {/* Ajuste */}
      <Modal open={!!adjust} onClose={() => setAdjust(null)} title={`Ajustar stock · ${adjust?.name}`}>
        <div className="space-y-4">
          <p className="text-sm text-slate-500">Stock actual: <b>{adjust?.stock}</b>. Ingresá cantidad positiva (suma) o negativa (resta).</p>
          <Input label="Cantidad (+/-)" type="number" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} />
          <Input label="Motivo (obligatorio)" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Ej: rotura, vencimiento, error de conteo" />
          <Button className="w-full" onClick={doAdjust}>Aplicar ajuste</Button>
        </div>
      </Modal>

      {/* Compra */}
      <Modal open={!!purchase} onClose={() => setPurchase(null)} title={`Registrar compra · ${purchase?.name}`}>
        <div className="space-y-4">
          <p className="text-sm text-slate-500">Proveedor: <b>{purchase && supName(purchase.supplierId)}</b></p>
          <Input label="Cantidad comprada" type="number" value={purQty} onChange={(e) => setPurQty(e.target.value)} />
          <Input label="Precio unitario pagado" type="number" value={purPrice} onChange={(e) => setPurPrice(e.target.value)} />
          <Button className="w-full" onClick={doPurchase}>Registrar compra</Button>
        </div>
      </Modal>

      {/* Historiales */}
      <Modal open={showHist} onClose={() => setShowHist(false)} title="Historiales de stock" wide>
        <div className="space-y-6">
          <div>
            <h4 className="mb-2 font-bold">Cambios de precio</h4>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha</Th><Th>Producto</Th><Th>Anterior</Th><Th>Nuevo</Th><Th>Usuario</Th></tr></thead>
              <tbody>
                {data.priceHistory.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-sm text-slate-400">Sin cambios</td></tr>}
                {data.priceHistory.slice(0, 50).map((h) => (
                  <tr key={h.id} className="border-t border-slate-100 dark:border-slate-700/50">
                    <Td>{fmtDateTime(h.date)}</Td><Td>{data.products.find((p) => p.id === h.productId)?.name ?? "—"}</Td>
                    <Td>{money(h.oldPrice)}</Td><Td className="font-semibold">{money(h.newPrice)}</Td><Td>{h.userName}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h4 className="mb-2 font-bold">Ajustes manuales</h4>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha</Th><Th>Producto</Th><Th>Cantidad</Th><Th>Motivo</Th><Th>Usuario</Th></tr></thead>
              <tbody>
                {data.stockAdjustments.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-sm text-slate-400">Sin ajustes</td></tr>}
                {data.stockAdjustments.slice(0, 50).map((h) => (
                  <tr key={h.id} className="border-t border-slate-100 dark:border-slate-700/50">
                    <Td>{fmtDateTime(h.date)}</Td><Td>{data.products.find((p) => p.id === h.productId)?.name ?? "—"}</Td>
                    <Td className={h.qty > 0 ? "text-emerald-600" : "text-red-600"}>{h.qty > 0 ? "+" : ""}{h.qty}</Td><Td>{h.reason}</Td><Td>{h.userName}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </div>
  );
}
