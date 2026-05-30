import { useEffect, useState } from "react";
import { Download, RefreshCcw, Save, Trash2, Upload } from "lucide-react";
import { useApp } from "../context/AppContext";
import { NumericInput } from "../components/NumericInput";

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings, resetAllData, exportData, importData, currentUser } = useApp();

  // Estado local para edición sin guardar automáticamente
  const [draft, setDraft] = useState(settings);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => { setDraft(settings); setDirty(false); }, [settings]);

  const set = (patch: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
  };

  const showMsg = (type: "ok" | "err", text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3500);
  };

  const saveChanges = () => {
    // Validaciones numéricas
    if (!draft.taxRate || Number(draft.taxRate) < 0 || Number(draft.taxRate) > 100) {
      showMsg("err", "El IVA debe estar entre 0 y 100");
      return;
    }
    if (!draft.businessName.trim()) {
      showMsg("err", "El nombre del comercio es requerido");
      return;
    }
    updateSettings({ ...draft, taxRate: Number(draft.taxRate) });
    setDirty(false);
    showMsg("ok", "Configuración guardada correctamente");
  };

  const discardChanges = () => {
    setDraft(settings);
    setDirty(false);
    showMsg("ok", "Cambios descartados");
  };

  const restoreDefaults = () => {
    if (!confirm("¿Restaurar valores por defecto? Se perderá la configuración actual.")) return;
    resetSettings();
    showMsg("ok", "Valores por defecto restaurados");
  };

  const handleExport = () => {
    const json = exportData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showMsg("ok", "Backup descargado");
  };

  const handleImport = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target?.result || "");
      const err = importData(text);
      if (err) showMsg("err", err);
      else showMsg("ok", "Datos importados correctamente");
    };
    reader.readAsText(file);
  };

  const wipeAll = () => {
    if (!confirm("⚠️ Esto eliminará TODOS los datos (productos, ventas, clientes, usuarios). ¿Continuar?")) return;
    if (!confirm("Segundo aviso: esta acción no se puede deshacer. ¿Confirmar?")) return;
    resetAllData();
    showMsg("ok", "Todos los datos fueron restablecidos");
  };

  const isAdmin = currentUser?.role === "admin";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Configuración</h1>
          <p className="text-sm text-slate-500">Ajustes del negocio y del sistema</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={discardChanges}
            disabled={!dirty}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCcw className="h-4 w-4" /> Descartar
          </button>
          <button
            onClick={saveChanges}
            disabled={!dirty}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Save className="h-4 w-4" /> Guardar cambios
          </button>
        </div>
      </div>

      {msg && (
        <div className={`rounded-lg border p-3 text-sm font-medium ${msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>
          {msg.text}
        </div>
      )}

      {dirty && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          ⚠️ Hay cambios sin guardar. Haz clic en <strong>Guardar cambios</strong> para aplicarlos.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Datos del negocio */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Datos del negocio</h2>
          <div className="space-y-3">
            <Input label="Nombre del comercio" value={draft.businessName} onChange={(v) => set({ businessName: v })} />
            <Input label="Dirección" value={draft.businessAddress} onChange={(v) => set({ businessAddress: v })} />
            <Input label="Teléfono" value={draft.businessPhone} onChange={(v) => set({ businessPhone: v })} integerOnly />
            <Input label="CUIT (solo números)" value={draft.businessCUIT} onChange={(v) => set({ businessCUIT: v })} integerOnly />
          </div>
        </section>

        {/* Ventas */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Ventas e impuestos</h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">IVA (%)</label>
              <NumericInput value={String(draft.taxRate)} onChange={(v) => set({ taxRate: Number(v) || 0 })} allowDecimal />
            </div>
            <Input label="Moneda" value={draft.currency} onChange={(v) => set({ currency: v })} />
            <Input label="Símbolo" value={draft.currencySymbol} onChange={(v) => set({ currencySymbol: v })} />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={draft.lowStockAlert} onChange={(e) => set({ lowStockAlert: e.target.checked })} className="h-4 w-4" />
              Alertar stock bajo en el panel
            </label>
          </div>
        </section>

        {/* Tickets */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Tickets / Comprobantes</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Encabezado del ticket</label>
              <input value={draft.receiptHeader} onChange={(e) => set({ receiptHeader: e.target.value })} className="input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Pie del ticket</label>
              <input value={draft.receiptFooter} onChange={(e) => set({ receiptFooter: e.target.value })} className="input" />
            </div>
          </div>
        </section>

        {/* Respaldo */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Respaldo de datos</h2>
          <div className="space-y-3">
            <button onClick={handleExport} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Download className="h-4 w-4" /> Descargar backup (JSON)
            </button>
            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-4 w-4" /> Importar desde archivo
              <input type="file" accept="application/json" onChange={(e) => handleImport(e.target.files?.[0])} className="hidden" />
            </label>
            <button onClick={restoreDefaults} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <RefreshCcw className="h-4 w-4" /> Restaurar valores por defecto
            </button>
          </div>
        </section>

        {/* Zona de peligro */}
        <section className="rounded-xl border border-red-200 bg-red-50 p-6">
          <h2 className="mb-1 text-base font-semibold text-red-900">Zona de peligro</h2>
          <p className="mb-4 text-xs text-red-700">Estas acciones no se pueden deshacer.</p>
          {isAdmin ? (
            <button onClick={wipeAll} className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              <Trash2 className="h-4 w-4" /> Borrar todos los datos
            </button>
          ) : (
            <p className="text-xs text-red-700">Solo un administrador puede ejecutar esta acción.</p>
          )}
        </section>

        {/* Instalador local */}
        <section className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50 p-6 lg:col-span-2">
          <h2 className="mb-1 text-base font-semibold text-indigo-900">💻 Convertir en instalador de escritorio</h2>
          <p className="mb-4 text-sm text-indigo-700">
            Esta aplicación es web pero puede empaquetarse como instalador local (.exe / .dmg / .AppImage). Consulta el archivo <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">README.md</code> en la raíz del proyecto para la guía completa. Aquí un resumen rápido:
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-indigo-200 bg-white/70 p-4">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-600">Opción 1 · Electron</p>
              <p className="text-xs text-slate-700">Más popular, gran comunidad. Genera <code className="rounded bg-slate-100 px-1 font-mono">.exe</code>, <code className="rounded bg-slate-100 px-1 font-mono">.dmg</code> y <code className="rounded bg-slate-100 px-1 font-mono">.AppImage</code>.</p>
            </div>
            <div className="rounded-lg border border-indigo-200 bg-white/70 p-4">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-600">Opción 2 · Tauri</p>
              <p className="text-xs text-slate-700">Más liviano (~3 MB). Usa el navegador del sistema. Ideal si el peso importa.</p>
            </div>
            <div className="rounded-lg border border-indigo-200 bg-white/70 p-4">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-600">Opción 3 · PWA</p>
              <p className="text-xs text-slate-700">Instalar desde el navegador como app. Cero configuración extra.</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-indigo-700">
            💡 Comando rápido: <code className="rounded bg-white px-1.5 py-0.5 font-mono">npm run build</code> → luego usar <code className="rounded bg-white px-1.5 py-0.5 font-mono">electron-builder</code> para generar el instalador.
          </p>
        </section>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, integerOnly }: { label: string; value: string; onChange: (v: string) => void; integerOnly?: boolean }) {
  if (integerOnly) {
    return (
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
        <NumericInput integerOnly value={value} onChange={onChange} />
      </div>
    );
  }
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="input" />
    </div>
  );
}
