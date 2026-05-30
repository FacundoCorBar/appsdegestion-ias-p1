import { useState, useRef } from "react";
import { Settings, Save, Plus, Trash2, Database, Download, Upload, Tags, Percent, Store } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid } from "../lib/db";
import { fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Input, Select, Badge } from "../components/ui";

export default function Configuracion() {
  const data = useDB();
  const { user } = useAuth();
  const [s, setS] = useState(data.settings);
  const [newCat, setNewCat] = useState(""); const [newCatType, setNewCatType] = useState<"product" | "expense">("product");
  const fileRef = useRef<HTMLInputElement>(null);

  const saveSettings = () => {
    db.update((d) => { d.settings = { ...s }; });
    document.documentElement.classList.toggle("dark", s.theme === "dark");
    logAction(user!.id, user!.name, "Configuración", "Actualización de configuración general");
    alert("Configuración guardada");
  };

  const addCat = () => {
    if (!newCat.trim()) return;
    db.update((d) => { d.categories.push({ id: uid(), name: newCat, type: newCatType }); });
    setNewCat("");
  };
  const delCat = (id: string) => { db.update((d) => { d.categories = d.categories.filter((c) => c.id !== id); }); };

  const doBackup = () => {
    const blob = new Blob([db.export()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    db.update((d) => { d.settings.lastBackup = new Date().toISOString(); });
    setS((p) => ({ ...p, lastBackup: new Date().toISOString() }));
    logAction(user!.id, user!.name, "Backup", "Backup manual generado");
  };

  const doRestore = (file: File) => {
    if (!confirm("Restaurar reemplazará TODOS los datos actuales. ¿Continuar?")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try { db.import(e.target?.result as string); logAction(user!.id, user!.name, "Restauración", "Restauración desde backup"); alert("Datos restaurados. Recargá si es necesario."); setS(db.get().settings); }
      catch { alert("Archivo de backup inválido"); }
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <PageHeader title="Configuración" subtitle="Ajustes generales del sistema" icon={<Settings size={22} />} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold"><Store size={18} className="text-indigo-500" /> Datos del negocio</h3>
          <div className="space-y-3">
            <Input label="Nombre del negocio" value={s.businessName} onChange={(e) => setS({ ...s, businessName: e.target.value })} />
            <Input label="Pie de comprobante" value={s.ticketFooter} onChange={(e) => setS({ ...s, ticketFooter: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Símbolo de moneda" value={s.currency} onChange={(e) => setS({ ...s, currency: e.target.value })} />
              <Select label="Tema" value={s.theme} onChange={(e) => setS({ ...s, theme: e.target.value as "light" | "dark" })}>
                <option value="light">Claro</option><option value="dark">Oscuro</option>
              </Select>
            </div>
            <Input label="Carpeta de backups automáticos" value={s.backupFolder} onChange={(e) => setS({ ...s, backupFolder: e.target.value })} />
            <Button onClick={saveSettings}><Save size={16} /> Guardar configuración</Button>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold"><Percent size={18} className="text-emerald-500" /> Descuentos por categoría de cliente</h3>
          <div className="space-y-3">
            {(["normal", "frecuente", "vip"] as const).map((cat) => (
              <div key={cat} className="flex items-center gap-3">
                <span className="w-28 text-sm font-medium capitalize">{cat}</span>
                <Input type="number" value={s.autoDiscounts[cat]} onChange={(e) => setS({ ...s, autoDiscounts: { ...s.autoDiscounts, [cat]: +e.target.value } })} />
                <span className="text-sm text-slate-400">% off</span>
              </div>
            ))}
            <Button onClick={saveSettings}><Save size={16} /> Guardar descuentos</Button>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold"><Tags size={18} className="text-violet-500" /> Categorías</h3>
          <div className="mb-3 flex gap-2">
            <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nueva categoría" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white" />
            <Select value={newCatType} onChange={(e) => setNewCatType(e.target.value as "product" | "expense")}><option value="product">Producto</option><option value="expense">Gasto</option></Select>
            <Button onClick={addCat}><Plus size={16} /></Button>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase text-slate-400">Productos</p>
            <div className="flex flex-wrap gap-2">{data.categories.filter((c) => c.type === "product").map((c) => <span key={c.id} className="inline-flex items-center gap-1"><Badge color="indigo">{c.name}</Badge><button onClick={() => delCat(c.id)} className="text-red-400 hover:text-red-600"><Trash2 size={13} /></button></span>)}</div>
            <p className="mt-2 text-xs font-semibold uppercase text-slate-400">Gastos</p>
            <div className="flex flex-wrap gap-2">{data.categories.filter((c) => c.type === "expense").map((c) => <span key={c.id} className="inline-flex items-center gap-1"><Badge color="amber">{c.name}</Badge><button onClick={() => delCat(c.id)} className="text-red-400 hover:text-red-600"><Trash2 size={13} /></button></span>)}</div>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold"><Database size={18} className="text-blue-500" /> Respaldo y seguridad</h3>
          <p className="mb-3 text-sm text-slate-500">Último backup: <b>{fmtDateTime(s.lastBackup)}</b></p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={doBackup}><Download size={16} /> Backup manual</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={16} /> Restaurar backup</Button>
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={(e) => e.target.files?.[0] && doRestore(e.target.files[0])} />
          </div>
          <p className="mt-3 rounded-lg bg-blue-50 p-2 text-xs text-blue-600 dark:bg-blue-500/10 dark:text-blue-300">
            ℹ️ El backup automático cada 24hs se ejecuta en segundo plano y guarda en la carpeta configurada (en versión Electron). Las contraseñas se almacenan con hash bcrypt.
          </p>
        </Card>
      </div>
    </div>
  );
}
