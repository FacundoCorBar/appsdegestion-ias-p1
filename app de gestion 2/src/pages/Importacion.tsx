import { useState } from "react";
import { Upload, FileCheck2, ArrowRight, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { useAuth } from "../lib/auth";
import { db, logAction, uid } from "../lib/db";
import { readSpreadsheet } from "../lib/export";
import { Card, PageHeader, Button, Select, Th, Td } from "../components/ui";

const FIELDS = [
  { key: "name", label: "Nombre *" },
  { key: "code", label: "Código" },
  { key: "price", label: "Precio venta" },
  { key: "cost", label: "Precio costo" },
  { key: "stock", label: "Stock" },
  { key: "minStock", label: "Stock mínimo" },
];

export default function Importacion() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [conflict, setConflict] = useState<"update" | "skip">("update");
  const [report, setReport] = useState<null | { added: number; updated: number; failed: number; errors: string[] }>(null);

  const handleFile = async (file: File) => {
    setReport(null);
    try {
      const parsed = await readSpreadsheet(file);
      if (parsed.length === 0) { alert("El archivo está vacío"); return; }
      const cols = Object.keys(parsed[0]);
      setRows(parsed); setColumns(cols);
      // auto-map por coincidencia de nombre
      const auto: Record<string, string> = {};
      FIELDS.forEach((f) => {
        const found = cols.find((c) => c.toLowerCase().includes(f.key.toLowerCase()) || (f.key === "name" && c.toLowerCase().includes("nombre")) || (f.key === "code" && (c.toLowerCase().includes("codigo") || c.toLowerCase().includes("código"))) || (f.key === "price" && c.toLowerCase().includes("precio")) || (f.key === "cost" && c.toLowerCase().includes("costo")) || (f.key === "stock" && c.toLowerCase() === "stock"));
        if (found) auto[f.key] = found;
      });
      setMapping(auto);
    } catch {
      alert("No se pudo leer el archivo. Verificá el formato (.xlsx, .csv o .json).");
    }
  };

  const doImport = () => {
    if (!mapping.name) { alert("Mapeá al menos el campo Nombre"); return; }
    let added = 0, updated = 0, failed = 0; const errors: string[] = [];
    db.update((d) => {
      rows.forEach((r, idx) => {
        const name = String(r[mapping.name] ?? "").trim();
        if (!name) { failed++; errors.push(`Fila ${idx + 2}: sin nombre`); return; }
        const code = mapping.code ? String(r[mapping.code] ?? "").trim() : "";
        const num = (k: string) => (mapping[k] ? parseFloat(String(r[mapping[k]]).replace(",", ".")) || 0 : 0);
        const existing = code ? d.products.find((p) => p.code === code) : undefined;
        if (existing) {
          if (conflict === "skip") { failed++; errors.push(`Fila ${idx + 2}: "${name}" ya existe (omitido)`); return; }
          existing.name = name;
          if (mapping.price) existing.price = num("price");
          if (mapping.cost) existing.cost = num("cost");
          if (mapping.stock) existing.stock = num("stock");
          if (mapping.minStock) existing.minStock = num("minStock");
          updated++;
        } else {
          d.products.push({ id: uid(), name, code, categoryId: "", supplierId: "", cost: num("cost"), price: num("price"), stock: num("stock"), minStock: num("minStock"), createdAt: new Date().toISOString() });
          added++;
        }
      });
    });
    logAction(user!.id, user!.name, "Importación", `Importación: ${added} agregados, ${updated} actualizados, ${failed} fallidos`);
    setReport({ added, updated, failed, errors });
  };

  const reset = () => { setRows([]); setColumns([]); setMapping({}); setReport(null); };

  return (
    <div>
      <PageHeader title="Importar Stock" subtitle="Carga masiva desde Excel, CSV o JSON" icon={<Upload size={22} />}
        actions={rows.length > 0 ? <Button variant="secondary" onClick={reset}><RefreshCw size={16} /> Nuevo archivo</Button> : undefined} />

      {rows.length === 0 ? (
        <Card className="p-10">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 py-16 text-center hover:border-indigo-400 dark:border-slate-600">
            <Upload size={48} className="text-slate-300" />
            <span className="font-semibold text-slate-600 dark:text-slate-300">Hacé clic para seleccionar un archivo</span>
            <span className="text-sm text-slate-400">Formatos: .xlsx · .csv · .json</span>
            <input type="file" accept=".xlsx,.xls,.csv,.json" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </label>
        </Card>
      ) : report ? (
        <Card className="p-6">
          <div className="mb-4 flex items-center gap-2 text-lg font-bold"><FileCheck2 className="text-emerald-500" /> Reporte de importación</div>
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl bg-emerald-50 p-4 text-center dark:bg-emerald-500/10"><p className="text-3xl font-bold text-emerald-600">{report.added}</p><p className="text-sm text-slate-500">Agregados</p></div>
            <div className="rounded-xl bg-blue-50 p-4 text-center dark:bg-blue-500/10"><p className="text-3xl font-bold text-blue-600">{report.updated}</p><p className="text-sm text-slate-500">Actualizados</p></div>
            <div className="rounded-xl bg-red-50 p-4 text-center dark:bg-red-500/10"><p className="text-3xl font-bold text-red-600">{report.failed}</p><p className="text-sm text-slate-500">Fallidos</p></div>
          </div>
          {report.errors.length > 0 && (
            <div className="mt-4 max-h-48 overflow-y-auto rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-700/40">
              {report.errors.map((e, i) => <p key={i} className="flex items-center gap-2 text-slate-500"><XCircle size={14} className="text-red-400" /> {e}</p>)}
            </div>
          )}
          <Button className="mt-4" onClick={reset}>Importar otro archivo</Button>
        </Card>
      ) : (
        <>
          <Card className="mb-4 p-5">
            <h3 className="mb-3 font-bold">Mapeo de columnas</h3>
            <p className="mb-4 text-sm text-slate-500">Asociá las columnas de tu archivo con los campos del sistema.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((f) => (
                <div key={f.key} className="flex items-center gap-2">
                  <span className="w-28 shrink-0 text-sm font-medium text-slate-600 dark:text-slate-300">{f.label}</span>
                  <ArrowRight size={14} className="text-slate-300" />
                  <Select value={mapping[f.key] ?? ""} onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}>
                    <option value="">— Ignorar —</option>
                    {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-4">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Si el producto ya existe (por código):</span>
              <label className="flex items-center gap-1 text-sm"><input type="radio" checked={conflict === "update"} onChange={() => setConflict("update")} /> Actualizar</label>
              <label className="flex items-center gap-1 text-sm"><input type="radio" checked={conflict === "skip"} onChange={() => setConflict("skip")} /> Omitir</label>
            </div>
            <Button className="mt-4" onClick={doImport}><CheckCircle2 size={16} /> Importar {rows.length} filas</Button>
          </Card>

          <Card className="overflow-x-auto">
            <div className="border-b border-slate-200 px-4 py-2 text-sm font-semibold dark:border-slate-700">Vista previa ({rows.length} filas)</div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700/30"><tr>{columns.map((c) => <Th key={c}>{c}</Th>)}</tr></thead>
              <tbody>
                {rows.slice(0, 8).map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 dark:border-slate-700/50">{columns.map((c) => <Td key={c}>{String(r[c] ?? "")}</Td>)}</tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
