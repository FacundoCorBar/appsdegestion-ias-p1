import { useState } from "react";
import { Save, Download, Upload, Plus, Trash2, RefreshCw } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { Card, PageHeader, Button, Input, Label, Select, ConfirmDialog } from "@/components/ui";
import toast from "react-hot-toast";

export default function Settings({ onConfigChange }: { onConfigChange: () => void }) {
  const user = useSession((s) => s.user)!;
  const [refresh, setRefresh] = useState(0);
  const cfg = db.findOne("settings", (r) => r.key === "config");
  const [form, setForm] = useState({ ...cfg });
  const [newProdCat, setNewProdCat] = useState("");
  const [newExpCat, setNewExpCat] = useState("");
  const [showReset, setShowReset] = useState(false);
  const [showRestore, setShowRestore] = useState<string | null>(null);

  const productCats = db.all("product_categories");
  const expenseCats = db.all("expense_categories");

  const save = () => {
    db.update("settings", cfg.id, form);
    audit(user.id, user.username, "CONFIG_MOD", "Configuración general actualizada");
    toast.success("Configuración guardada");
    onConfigChange();
  };

  const addProdCat = () => {
    if (!newProdCat.trim()) return;
    db.insert("product_categories", { name: newProdCat.trim() });
    audit(user.id, user.username, "CATEGORIA_NUEVA", `Producto: ${newProdCat}`);
    setNewProdCat("");
    setRefresh((r) => r + 1);
  };

  const delProdCat = (id: number) => {
    const inUse = db.count("products", (p) => p.category_id === id);
    if (inUse > 0) { toast.error(`${inUse} producto(s) usan esta categoría`); return; }
    db.delete("product_categories", id);
    setRefresh((r) => r + 1);
  };

  const addExpCat = () => {
    if (!newExpCat.trim()) return;
    db.insert("expense_categories", { name: newExpCat.trim() });
    setNewExpCat("");
    setRefresh((r) => r + 1);
  };

  const delExpCat = (id: number) => {
    const inUse = db.count("expenses", (e) => e.category_id === id);
    if (inUse > 0) { toast.error(`${inUse} gasto(s) usan esta categoría`); return; }
    db.delete("expense_categories", id);
    setRefresh((r) => r + 1);
  };

  const doBackup = () => {
    const data = db.exportAll();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gestionpro-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    db.insert("backups", { created_at: new Date().toISOString(), user_id: user.id });
    audit(user.id, user.username, "BACKUP", "Backup descargado");
    toast.success("Backup generado");
    setRefresh((r) => r + 1);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      setShowRestore(reader.result as string);
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const doRestore = () => {
    if (!showRestore) return;
    try {
      db.importAll(showRestore);
      audit(user.id, user.username, "RESTAURACION", "Backup restaurado");
      toast.success("Backup restaurado. La página se recargará.");
      setTimeout(() => window.location.reload(), 1500);
    } catch (e: any) {
      toast.error("Error al restaurar: " + e.message);
    }
  };

  const doReset = () => {
    db.reset();
    toast.success("Base reiniciada. Recargando…");
    setTimeout(() => window.location.reload(), 1000);
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <PageHeader title="Configuración" subtitle="Datos del negocio, categorías y respaldos" />

      <Card className="p-5">
        <h3 className="font-semibold mb-4">Datos del negocio</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div><Label>Nombre del negocio</Label>
            <Input value={form.business_name || ""} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
          </div>
          <div><Label>CUIT / Identificación</Label>
            <Input value={form.business_tax_id || ""} onChange={(e) => setForm({ ...form, business_tax_id: e.target.value })} />
          </div>
          <div><Label>Dirección</Label>
            <Input value={form.business_address || ""} onChange={(e) => setForm({ ...form, business_address: e.target.value })} />
          </div>
          <div><Label>Teléfono</Label>
            <Input value={form.business_phone || ""} onChange={(e) => setForm({ ...form, business_phone: e.target.value })} />
          </div>
          <div><Label>Moneda (símbolo)</Label>
            <Input value={form.currency || "$"} onChange={(e) => setForm({ ...form, currency: e.target.value })} />
          </div>
          <div><Label>Decimales</Label>
            <Select value={form.decimals ?? 2} onChange={(e) => setForm({ ...form, decimals: parseInt(e.target.value) })}>
              <option value={0}>0</option>
              <option value={2}>2</option>
            </Select>
          </div>
          <div className="md:col-span-2"><Label>Pie de comprobante</Label>
            <Input value={form.receipt_footer || ""} onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })} />
          </div>
        </div>

        <h3 className="font-semibold mt-6 mb-3">Descuentos automáticos por categoría de cliente (%)</h3>
        <div className="grid grid-cols-3 gap-3">
          <div><Label>Normal</Label>
            <Input type="number" min={0} max={100} value={form.discount_normal ?? 0}
              onChange={(e) => setForm({ ...form, discount_normal: parseFloat(e.target.value) || 0 })} />
          </div>
          <div><Label>Frecuente</Label>
            <Input type="number" min={0} max={100} value={form.discount_frecuente ?? 0}
              onChange={(e) => setForm({ ...form, discount_frecuente: parseFloat(e.target.value) || 0 })} />
          </div>
          <div><Label>VIP</Label>
            <Input type="number" min={0} max={100} value={form.discount_vip ?? 0}
              onChange={(e) => setForm({ ...form, discount_vip: parseFloat(e.target.value) || 0 })} />
          </div>
        </div>

        <h3 className="font-semibold mt-6 mb-3">Tema</h3>
        <div className="w-48">
          <Select value={form.theme || "light"} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
            <option value="light">Claro</option>
            <option value="dark">Oscuro</option>
          </Select>
        </div>

        <div className="mt-6">
          <Button onClick={save}><Save className="h-4 w-4" /> Guardar configuración</Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="font-semibold mb-3">Categorías de productos</h3>
          <div className="flex gap-2 mb-3">
            <Input value={newProdCat} onChange={(e) => setNewProdCat(e.target.value)} placeholder="Nueva categoría…" />
            <Button onClick={addProdCat}><Plus className="h-4 w-4" /></Button>
          </div>
          <div className="space-y-1">
            {productCats.map((c) => (
              <div key={c.id} className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-slate-800 rounded">
                <span className="text-sm">{c.name}</span>
                <button onClick={() => delProdCat(c.id)} className="text-rose-600 hover:text-rose-800">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold mb-3">Categorías de gastos</h3>
          <div className="flex gap-2 mb-3">
            <Input value={newExpCat} onChange={(e) => setNewExpCat(e.target.value)} placeholder="Nueva categoría…" />
            <Button onClick={addExpCat}><Plus className="h-4 w-4" /></Button>
          </div>
          <div className="space-y-1">
            {expenseCats.map((c) => (
              <div key={c.id} className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-slate-800 rounded">
                <span className="text-sm">{c.name}</span>
                <button onClick={() => delExpCat(c.id)} className="text-rose-600 hover:text-rose-800">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="font-semibold mb-3">Respaldo y restauración</h3>
        <p className="text-sm text-slate-500 mb-4">
          El backup descarga un archivo JSON con toda la base de datos.
          Guardalo en un lugar seguro o en la nube.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={doBackup}><Download className="h-4 w-4" /> Hacer backup ahora</Button>
          <label className="cursor-pointer">
            <Button variant="secondary" type="button" onClick={() => document.getElementById("restore-file")?.click()}>
              <Upload className="h-4 w-4" /> Restaurar desde archivo
            </Button>
            <input id="restore-file" type="file" accept=".json" className="hidden" onChange={handleRestoreFile} />
          </label>
          <Button variant="danger" onClick={() => setShowReset(true)}>
            <RefreshCw className="h-4 w-4" /> Reiniciar base de datos
          </Button>
        </div>
        <div className="mt-4 text-xs text-slate-500">
          Backups registrados: {db.count("backups")}
        </div>
        <input type="hidden" value={refresh} readOnly />
      </Card>

      <ConfirmDialog open={showReset} onClose={() => setShowReset(false)} onConfirm={doReset}
        title="Reiniciar base de datos"
        message="ATENCIÓN: Se eliminarán TODOS los datos (ventas, productos, clientes, etc.). Esta acción NO se puede deshacer."
        danger />

      <ConfirmDialog open={!!showRestore} onClose={() => setShowRestore(null)} onConfirm={doRestore}
        title="Restaurar backup"
        message="Esto reemplazará toda la base de datos actual. ¿Continuar?"
        danger />
    </div>
  );
}
