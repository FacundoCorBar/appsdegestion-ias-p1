import { useMemo, useState } from "react";
import { Plus, Search, Edit2, Trash2, Truck, Package, ClipboardList } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Input, Modal, EmptyState, Label, ConfirmDialog, Textarea } from "@/components/ui";
import toast from "react-hot-toast";

interface SForm {
  name: string; phone: string; email: string; address: string;
  notes: string; payment_terms: string;
}
const EMPTY: SForm = { name: "", phone: "", email: "", address: "", notes: "", payment_terms: "" };

export default function Suppliers() {
  const user = useSession((s) => s.user)!;
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<SForm>(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [showProducts, setShowProducts] = useState<any>(null);
  const [showRestock, setShowRestock] = useState(false);
  const [toDelete, setToDelete] = useState<any>(null);

  const suppliers = useMemo(() => {
    let list = db.all("suppliers");
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((s) => s.name.toLowerCase().includes(q));
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [search, refresh]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (s: any) => {
    setEditing(s);
    setForm({
      name: s.name, phone: s.phone || "", email: s.email || "",
      address: s.address || "", notes: s.notes || "", payment_terms: s.payment_terms || "",
    });
    setShowForm(true);
  };

  const save = () => {
    if (!form.name.trim()) { toast.error("Nombre obligatorio"); return; }
    if (editing) {
      db.update("suppliers", editing.id, form);
      audit(user.id, user.username, "PROVEEDOR_MOD", `Modificado: ${form.name}`);
      toast.success("Actualizado");
    } else {
      db.insert("suppliers", { ...form, created_at: new Date().toISOString() });
      audit(user.id, user.username, "PROVEEDOR_NUEVO", `Creado: ${form.name}`);
      toast.success("Creado");
    }
    setShowForm(false);
    setRefresh((r) => r + 1);
  };

  const doDelete = () => {
    if (!toDelete) return;
    const hasProducts = db.count("products", (p) => p.supplier_id === toDelete.id && p.active);
    if (hasProducts > 0) {
      toast.error(`Tiene ${hasProducts} producto(s) asociado(s)`);
      return;
    }
    db.delete("suppliers", toDelete.id);
    audit(user.id, user.username, "PROVEEDOR_BAJA", `Eliminado: ${toDelete.name}`);
    toast.success("Eliminado");
    setRefresh((r) => r + 1);
  };

  // To restock list (low stock grouped by supplier)
  const restockBySupplier = useMemo(() => {
    const low = db.find("products", (p) => p.active && p.stock <= p.min_stock);
    const grouped: Record<string, any[]> = {};
    low.forEach((p) => {
      const sup = suppliers.find((s) => s.id === p.supplier_id);
      const key = sup ? sup.name : "Sin proveedor";
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(p);
    });
    return grouped;
  }, [suppliers, refresh]);

  return (
    <div className="p-6">
      <PageHeader
        title="Proveedores"
        subtitle={`${suppliers.length} proveedor(es)`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setShowRestock(true)}>
              <ClipboardList className="h-4 w-4" /> Lista de reposición
            </Button>
            <Button onClick={openNew}><Plus className="h-4 w-4" /> Nuevo</Button>
          </>
        }
      />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar…" className="pl-10" />
      </div>

      <Card className="overflow-hidden">
        {suppliers.length === 0 ? (
          <EmptyState icon={Truck} title="Sin proveedores" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">Teléfono</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Condiciones</th>
                  <th className="px-3 py-2 text-center">Productos</th>
                  <th className="px-3 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => {
                  const pCount = db.count("products", (p) => p.supplier_id === s.id && p.active);
                  return (
                    <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-3 py-2 font-medium">{s.name}</td>
                      <td className="px-3 py-2 text-slate-500">{s.phone || "—"}</td>
                      <td className="px-3 py-2 text-slate-500">{s.email || "—"}</td>
                      <td className="px-3 py-2 text-slate-500 text-xs">{s.payment_terms || "—"}</td>
                      <td className="px-3 py-2 text-center">{pCount}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setShowProducts(s)}>
                            <Package className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setToDelete(s)}>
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

      <Modal open={showForm} onClose={() => setShowForm(false)}
        title={editing ? "Editar proveedor" : "Nuevo proveedor"} size="lg">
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
          <div className="col-span-2"><Label>Condiciones comerciales (pago, descuentos)</Label>
            <Input value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })}
              placeholder="Ej: 30 días, 5% por pago contado" />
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

      <Modal open={!!showProducts} onClose={() => setShowProducts(null)}
        title={`Productos y compras - ${showProducts?.name || ""}`} size="xl">
        {showProducts && (() => {
          const prods = db.find("products", (p) => p.supplier_id === showProducts.id);
          const purchases = db.find("supplier_purchases", (p) => p.supplier_id === showProducts.id)
            .sort((a, b) => b.created_at.localeCompare(a.created_at));
          return (
            <div className="space-y-6">
              <div>
                <div className="font-semibold mb-2 text-sm">Productos asociados ({prods.length})</div>
                {prods.length === 0 ? <div className="text-xs text-slate-500">Ninguno</div> : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-left text-xs">
                      <tr><th className="px-2 py-1">Producto</th><th className="px-2 py-1 text-right">Costo</th><th className="px-2 py-1 text-right">Stock</th></tr>
                    </thead>
                    <tbody>
                      {prods.map((p) => (
                        <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                          <td className="px-2 py-1">{p.name}</td>
                          <td className="px-2 py-1 text-right">{money(p.cost_price)}</td>
                          <td className="px-2 py-1 text-right">{p.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div>
                <div className="font-semibold mb-2 text-sm">Historial de compras ({purchases.length})</div>
                {purchases.length === 0 ? <div className="text-xs text-slate-500">Sin compras</div> : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-left text-xs">
                      <tr>
                        <th className="px-2 py-1">Fecha</th>
                        <th className="px-2 py-1">Producto</th>
                        <th className="px-2 py-1 text-right">Cant.</th>
                        <th className="px-2 py-1 text-right">Precio u.</th>
                        <th className="px-2 py-1 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchases.map((p) => (
                        <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                          <td className="px-2 py-1">{fmtDateTime(p.created_at)}</td>
                          <td className="px-2 py-1">{p.product_name}</td>
                          <td className="px-2 py-1 text-right">{p.qty}</td>
                          <td className="px-2 py-1 text-right">{money(p.unit_price)}</td>
                          <td className="px-2 py-1 text-right font-semibold">{money(p.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <Modal open={showRestock} onClose={() => setShowRestock(false)}
        title="Productos a reponer (agrupados por proveedor)" size="xl">
        {Object.keys(restockBySupplier).length === 0 ? (
          <EmptyState icon={ClipboardList} title="Nada por reponer" detail="Todos los productos tienen stock suficiente" />
        ) : (
          <div className="space-y-4">
            {Object.entries(restockBySupplier).map(([supName, items]) => (
              <div key={supName}>
                <div className="font-semibold text-sm mb-2 text-indigo-600">{supName}</div>
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-left text-xs">
                    <tr>
                      <th className="px-2 py-1">Producto</th>
                      <th className="px-2 py-1 text-right">Stock</th>
                      <th className="px-2 py-1 text-right">Mínimo</th>
                      <th className="px-2 py-1 text-right">A pedir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((p) => (
                      <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-2 py-1">{p.name}</td>
                        <td className="px-2 py-1 text-right text-rose-600 font-semibold">{p.stock}</td>
                        <td className="px-2 py-1 text-right">{p.min_stock}</td>
                        <td className="px-2 py-1 text-right font-semibold">{Math.max(1, p.min_stock * 2 - p.stock)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={doDelete}
        title="Eliminar proveedor" message={`¿Eliminar "${toDelete?.name}"?`} danger />
    </div>
  );
}
