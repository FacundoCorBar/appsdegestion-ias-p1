import { useMemo, useState } from "react";
import { Plus, Search, Edit2, Trash2, Package, History, ArrowUpDown, FileDown, ShoppingCart } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Input, Modal, Badge, EmptyState, Label, Select, ConfirmDialog, Textarea } from "@/components/ui";
import toast from "react-hot-toast";
import { exportTablePDF } from "@/utils/pdf";
import { exportToExcel } from "@/utils/excel";

interface ProductForm {
  name: string; code: string; category_id: number | null; supplier_id: number | null;
  cost_price: number; sale_price: number; stock: number; min_stock: number;
}

const EMPTY: ProductForm = {
  name: "", code: "", category_id: null, supplier_id: null,
  cost_price: 0, sale_price: 0, stock: 0, min_stock: 0,
};

export default function Stock() {
  const user = useSession((s) => s.user)!;
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("");
  const [filterLow, setFilterLow] = useState(false);

  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [showAdjust, setShowAdjust] = useState<any>(null);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [showPurchase, setShowPurchase] = useState<any>(null);
  const [purchaseQty, setPurchaseQty] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [showHistory, setShowHistory] = useState<any>(null);
  const [toDelete, setToDelete] = useState<any>(null);

  const categories = db.all("product_categories");
  const suppliers = db.all("suppliers");

  const products = useMemo(() => {
    let list = db.all("products");
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) =>
        p.name.toLowerCase().includes(q) || (p.code || "").toLowerCase().includes(q)
      );
    }
    if (filterCat) list = list.filter((p) => String(p.category_id) === filterCat);
    if (filterLow) list = list.filter((p) => p.stock <= p.min_stock);
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [search, filterCat, filterLow, refresh]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY);
    setShowForm(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      name: p.name, code: p.code || "", category_id: p.category_id,
      supplier_id: p.supplier_id, cost_price: p.cost_price, sale_price: p.sale_price,
      stock: p.stock, min_stock: p.min_stock,
    });
    setShowForm(true);
  };

  const save = () => {
    if (!form.name.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    if (form.sale_price < 0 || form.cost_price < 0) {
      toast.error("Los precios no pueden ser negativos");
      return;
    }
    if (form.code) {
      const dup = db.findOne("products", (p) =>
        p.code === form.code && (!editing || p.id !== editing.id)
      );
      if (dup) {
        toast.error("Ya existe un producto con ese código");
        return;
      }
    }

    if (editing) {
      // price history
      if (editing.sale_price !== form.sale_price || editing.cost_price !== form.cost_price) {
        db.insert("price_history", {
          product_id: editing.id,
          old_cost: editing.cost_price,
          new_cost: form.cost_price,
          old_sale: editing.sale_price,
          new_sale: form.sale_price,
          changed_by: user.id,
          changed_by_name: user.full_name,
          changed_at: new Date().toISOString(),
        });
        audit(user.id, user.username, "CAMBIO_PRECIO",
          `${form.name}: venta ${money(editing.sale_price)} → ${money(form.sale_price)}`);
      }
      db.update("products", editing.id, form);
      audit(user.id, user.username, "PRODUCTO_MOD", `Modificado: ${form.name}`);
      toast.success("Producto actualizado");
    } else {
      const p = db.insert("products", { ...form, active: 1, created_at: new Date().toISOString() });
      audit(user.id, user.username, "PRODUCTO_NUEVO", `Creado: ${form.name} (#${p.id})`);
      toast.success("Producto creado");
    }
    setShowForm(false);
    setRefresh((r) => r + 1);
  };

  const doDelete = () => {
    if (!toDelete) return;
    db.update("products", toDelete.id, { active: 0 });
    audit(user.id, user.username, "PRODUCTO_BAJA", `Dado de baja: ${toDelete.name}`);
    toast.success("Producto eliminado");
    setRefresh((r) => r + 1);
  };

  const doAdjust = () => {
    if (!showAdjust) return;
    const newStock = parseInt(adjustQty);
    if (isNaN(newStock) || newStock < 0) {
      toast.error("Stock inválido");
      return;
    }
    if (!adjustReason.trim()) {
      toast.error("El motivo es obligatorio");
      return;
    }
    const diff = newStock - showAdjust.stock;
    db.insert("stock_adjustments", {
      product_id: showAdjust.id,
      product_name: showAdjust.name,
      old_stock: showAdjust.stock,
      new_stock: newStock,
      difference: diff,
      reason: adjustReason.trim(),
      user_id: user.id,
      username: user.username,
      created_at: new Date().toISOString(),
    });
    db.update("products", showAdjust.id, { stock: newStock });
    audit(user.id, user.username, "AJUSTE_STOCK",
      `${showAdjust.name}: ${showAdjust.stock} → ${newStock} (${adjustReason})`);
    toast.success("Stock ajustado");
    setShowAdjust(null);
    setAdjustQty("");
    setAdjustReason("");
    setRefresh((r) => r + 1);
  };

  const doPurchase = () => {
    if (!showPurchase) return;
    const qty = parseInt(purchaseQty);
    const price = parseFloat(purchasePrice);
    if (isNaN(qty) || qty <= 0 || isNaN(price) || price < 0) {
      toast.error("Datos inválidos");
      return;
    }
    db.insert("supplier_purchases", {
      product_id: showPurchase.id,
      product_name: showPurchase.name,
      supplier_id: showPurchase.supplier_id,
      qty,
      unit_price: price,
      total: qty * price,
      user_id: user.id,
      created_at: new Date().toISOString(),
    });
    db.update("products", showPurchase.id, { stock: showPurchase.stock + qty });
    audit(user.id, user.username, "COMPRA_PROVEEDOR",
      `${showPurchase.name}: +${qty} u. a ${money(price)} c/u`);
    toast.success("Compra registrada");
    setShowPurchase(null);
    setPurchaseQty("");
    setPurchasePrice("");
    setRefresh((r) => r + 1);
  };

  const exportPDF = () => {
    exportTablePDF(
      "Listado de Stock",
      ["Código", "Producto", "Categoría", "Costo", "Venta", "Stock", "Mín."],
      products.map((p) => [
        p.code || "—",
        p.name,
        categories.find((c) => c.id === p.category_id)?.name || "—",
        money(p.cost_price),
        money(p.sale_price),
        p.stock,
        p.min_stock,
      ]),
      "stock"
    );
  };

  const exportXLS = () => {
    exportToExcel(
      products.map((p) => ({
        codigo: p.code,
        nombre: p.name,
        categoria: categories.find((c) => c.id === p.category_id)?.name || "",
        proveedor: suppliers.find((s) => s.id === p.supplier_id)?.name || "",
        costo: p.cost_price,
        venta: p.sale_price,
        stock: p.stock,
        stock_minimo: p.min_stock,
      })),
      "stock"
    );
  };

  const margin = form.cost_price > 0
    ? (((form.sale_price - form.cost_price) / form.cost_price) * 100).toFixed(1)
    : "—";

  return (
    <div className="p-6">
      <PageHeader
        title="Stock"
        subtitle={`${products.length} producto(s)`}
        actions={
          <>
            <Button variant="secondary" onClick={exportPDF}><FileDown className="h-4 w-4" /> PDF</Button>
            <Button variant="secondary" onClick={exportXLS}><FileDown className="h-4 w-4" /> Excel</Button>
            <Button onClick={openNew}><Plus className="h-4 w-4" /> Nuevo</Button>
          </>
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <Label>Buscar</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Nombre o código…" className="pl-10" />
            </div>
          </div>
          <div className="w-48">
            <Label>Categoría</Label>
            <Select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
              <option value="">Todas</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input type="checkbox" checked={filterLow} onChange={(e) => setFilterLow(e.target.checked)} />
              Solo stock bajo
            </label>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {products.length === 0 ? (
          <EmptyState icon={Package} title="Sin productos" detail="Creá tu primer producto" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Código</th>
                  <th className="px-3 py-2 font-medium">Producto</th>
                  <th className="px-3 py-2 font-medium">Categoría</th>
                  <th className="px-3 py-2 font-medium text-right">Costo</th>
                  <th className="px-3 py-2 font-medium text-right">Venta</th>
                  <th className="px-3 py-2 font-medium text-right">Margen</th>
                  <th className="px-3 py-2 font-medium text-right">Stock</th>
                  <th className="px-3 py-2 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const m = p.cost_price > 0 ? (((p.sale_price - p.cost_price) / p.cost_price) * 100).toFixed(1) : "—";
                  return (
                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-3 py-2 text-slate-500 font-mono text-xs">{p.code || "—"}</td>
                      <td className="px-3 py-2 font-medium">{p.name}</td>
                      <td className="px-3 py-2 text-slate-500">
                        {categories.find((c) => c.id === p.category_id)?.name || "—"}
                      </td>
                      <td className="px-3 py-2 text-right">{money(p.cost_price)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{money(p.sale_price)}</td>
                      <td className="px-3 py-2 text-right text-xs text-slate-500">{m}%</td>
                      <td className="px-3 py-2 text-right">
                        <Badge color={p.stock <= 0 ? "red" : p.stock <= p.min_stock ? "amber" : "green"}>
                          {p.stock}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setShowPurchase(p)} title="Registrar compra">
                            <ShoppingCart className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => { setShowAdjust(p); setAdjustQty(String(p.stock)); }} title="Ajustar stock">
                            <ArrowUpDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setShowHistory(p)} title="Historial">
                            <History className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => openEdit(p)} title="Editar">
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setToDelete(p)} title="Eliminar">
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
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

      {/* Form */}
      <Modal open={showForm} onClose={() => setShowForm(false)}
        title={editing ? "Editar producto" : "Nuevo producto"} size="lg">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Label>Nombre *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </div>
          <div>
            <Label>Código</Label>
            <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <div>
            <Label>Categoría</Label>
            <Select value={form.category_id || ""} onChange={(e) => setForm({ ...form, category_id: e.target.value ? parseInt(e.target.value) : null })}>
              <option value="">— Ninguna —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div className="col-span-2">
            <Label>Proveedor</Label>
            <Select value={form.supplier_id || ""} onChange={(e) => setForm({ ...form, supplier_id: e.target.value ? parseInt(e.target.value) : null })}>
              <option value="">— Ninguno —</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          <div>
            <Label>Precio costo</Label>
            <Input type="number" step="0.01" value={form.cost_price}
              onChange={(e) => setForm({ ...form, cost_price: parseFloat(e.target.value) || 0 })} />
          </div>
          <div>
            <Label>Precio venta</Label>
            <Input type="number" step="0.01" value={form.sale_price}
              onChange={(e) => setForm({ ...form, sale_price: parseFloat(e.target.value) || 0 })} />
          </div>
          <div className="col-span-2 text-xs text-slate-500">Margen: <span className="font-semibold">{margin}%</span></div>
          <div>
            <Label>Stock</Label>
            <Input type="number" value={form.stock}
              onChange={(e) => setForm({ ...form, stock: parseInt(e.target.value) || 0 })}
              disabled={!!editing} />
            {editing && <div className="text-[10px] text-slate-500 mt-1">Usá "Ajustar stock" para modificar</div>}
          </div>
          <div>
            <Label>Stock mínimo</Label>
            <Input type="number" value={form.min_stock}
              onChange={(e) => setForm({ ...form, min_stock: parseInt(e.target.value) || 0 })} />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
          <Button onClick={save}>Guardar</Button>
        </div>
      </Modal>

      {/* Adjust */}
      <Modal open={!!showAdjust} onClose={() => setShowAdjust(null)} title="Ajustar stock" size="sm">
        {showAdjust && (
          <div className="space-y-3">
            <div className="text-sm">Producto: <span className="font-semibold">{showAdjust.name}</span></div>
            <div className="text-sm">Stock actual: <span className="font-semibold">{showAdjust.stock}</span></div>
            <div>
              <Label>Nuevo stock</Label>
              <Input type="number" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} />
            </div>
            <div>
              <Label>Motivo *</Label>
              <Textarea value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} rows={2}
                placeholder="Ej: rotura, vencimiento, error de conteo" />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setShowAdjust(null)}>Cancelar</Button>
              <Button className="flex-1" onClick={doAdjust}>Ajustar</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Purchase */}
      <Modal open={!!showPurchase} onClose={() => setShowPurchase(null)} title="Registrar compra a proveedor" size="sm">
        {showPurchase && (
          <div className="space-y-3">
            <div className="text-sm">Producto: <span className="font-semibold">{showPurchase.name}</span></div>
            <div className="text-sm text-slate-500">
              Proveedor: {suppliers.find((s) => s.id === showPurchase.supplier_id)?.name || "Sin asignar"}
            </div>
            <div>
              <Label>Cantidad</Label>
              <Input type="number" value={purchaseQty} onChange={(e) => setPurchaseQty(e.target.value)} />
            </div>
            <div>
              <Label>Precio unitario pagado</Label>
              <Input type="number" step="0.01" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setShowPurchase(null)}>Cancelar</Button>
              <Button variant="success" className="flex-1" onClick={doPurchase}>Registrar</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* History */}
      <Modal open={!!showHistory} onClose={() => setShowHistory(null)}
        title={`Historial - ${showHistory?.name || ""}`} size="lg">
        {showHistory && (() => {
          const prices = db.find("price_history", (h) => h.product_id === showHistory.id);
          const adj = db.find("stock_adjustments", (a) => a.product_id === showHistory.id);
          const purchases = db.find("supplier_purchases", (p) => p.product_id === showHistory.id);
          return (
            <div className="space-y-4 text-sm">
              <div>
                <div className="font-semibold mb-2">Cambios de precio ({prices.length})</div>
                {prices.length === 0 ? <div className="text-slate-500 text-xs">Sin cambios</div> : (
                  <div className="space-y-1">
                    {prices.map((h) => (
                      <div key={h.id} className="p-2 bg-slate-50 dark:bg-slate-800 rounded text-xs">
                        <div>{fmtDateTime(h.changed_at)} - {h.changed_by_name}</div>
                        <div>Venta: {money(h.old_sale)} → {money(h.new_sale)} | Costo: {money(h.old_cost)} → {money(h.new_cost)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="font-semibold mb-2">Ajustes de stock ({adj.length})</div>
                {adj.length === 0 ? <div className="text-slate-500 text-xs">Sin ajustes</div> : (
                  <div className="space-y-1">
                    {adj.map((a) => (
                      <div key={a.id} className="p-2 bg-slate-50 dark:bg-slate-800 rounded text-xs">
                        <div>{fmtDateTime(a.created_at)} - {a.username}</div>
                        <div>{a.old_stock} → {a.new_stock} ({a.difference >= 0 ? "+" : ""}{a.difference}) - {a.reason}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="font-semibold mb-2">Compras a proveedor ({purchases.length})</div>
                {purchases.length === 0 ? <div className="text-slate-500 text-xs">Sin compras</div> : (
                  <div className="space-y-1">
                    {purchases.map((p) => (
                      <div key={p.id} className="p-2 bg-slate-50 dark:bg-slate-800 rounded text-xs">
                        <div>{fmtDateTime(p.created_at)}</div>
                        <div>{p.qty} u. × {money(p.unit_price)} = {money(p.total)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={doDelete}
        title="Eliminar producto"
        message={`¿Eliminar "${toDelete?.name}"? Esta acción lo da de baja pero conserva el historial.`}
        danger
      />
    </div>
  );
}
