import { useState } from "react";
import { Upload, FileText, CheckCircle, XCircle } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { Card, PageHeader, Button, Modal, Label, Select } from "@/components/ui";
import toast from "react-hot-toast";
import { parseFile } from "@/utils/excel";

const FIELDS = [
  { key: "name", label: "Nombre *", required: true },
  { key: "code", label: "Código" },
  { key: "cost_price", label: "Precio costo" },
  { key: "sale_price", label: "Precio venta *", required: true },
  { key: "stock", label: "Stock" },
  { key: "min_stock", label: "Stock mínimo" },
  { key: "category", label: "Categoría (por nombre)" },
  { key: "supplier", label: "Proveedor (por nombre)" },
];

export default function Import() {
  const user = useSession((s) => s.user)!;
  const [rows, setRows] = useState<any[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicateAction, setDuplicateAction] = useState<"update" | "skip">("update");
  const [report, setReport] = useState<any>(null);
  const [showMapping, setShowMapping] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const { rows, columns } = await parseFile(f);
      if (rows.length === 0) { toast.error("Archivo vacío"); return; }
      setRows(rows);
      setColumns(columns);
      // Auto map
      const m: Record<string, string> = {};
      FIELDS.forEach((f) => {
        const found = columns.find((c) =>
          c.toLowerCase().replace(/[\s_]/g, "") === f.key.replace(/[\s_]/g, "")
          || c.toLowerCase().includes(f.key)
        );
        if (found) m[f.key] = found;
      });
      setMapping(m);
      setShowMapping(true);
      setReport(null);
    } catch (err: any) {
      toast.error("Error al leer archivo: " + err.message);
    }
    e.target.value = "";
  };

  const doImport = () => {
    if (!mapping.name || !mapping.sale_price) {
      toast.error("Mapeá al menos Nombre y Precio de venta");
      return;
    }
    const categories = db.all("product_categories");
    const suppliers = db.all("suppliers");

    let added = 0, updated = 0, failed = 0;
    const errors: string[] = [];

    rows.forEach((row, idx) => {
      try {
        const name = String(row[mapping.name] || "").trim();
        if (!name) throw new Error("Nombre vacío");
        const salePrice = parseFloat(row[mapping.sale_price]) || 0;

        // Category
        let categoryId: number | null = null;
        if (mapping.category) {
          const catName = String(row[mapping.category] || "").trim();
          if (catName) {
            let cat = categories.find((c) => c.name.toLowerCase() === catName.toLowerCase());
            if (!cat) {
              cat = db.insert("product_categories", { name: catName });
              categories.push(cat);
            }
            categoryId = cat.id;
          }
        }

        // Supplier
        let supplierId: number | null = null;
        if (mapping.supplier) {
          const supName = String(row[mapping.supplier] || "").trim();
          if (supName) {
            let sup = suppliers.find((s) => s.name.toLowerCase() === supName.toLowerCase());
            if (!sup) {
              sup = db.insert("suppliers", {
                name: supName, phone: "", email: "", address: "", notes: "",
                payment_terms: "", created_at: new Date().toISOString(),
              });
              suppliers.push(sup);
            }
            supplierId = sup.id;
          }
        }

        const code = mapping.code ? String(row[mapping.code] || "").trim() : "";
        const data = {
          name,
          code,
          cost_price: parseFloat(row[mapping.cost_price]) || 0,
          sale_price: salePrice,
          stock: parseInt(row[mapping.stock]) || 0,
          min_stock: parseInt(row[mapping.min_stock]) || 0,
          category_id: categoryId,
          supplier_id: supplierId,
          active: 1,
        };

        const existing = code ? db.findOne("products", (p) => p.code === code) : null;
        if (existing) {
          if (duplicateAction === "update") {
            db.update("products", existing.id, data);
            updated++;
          } else {
            // skip
          }
        } else {
          db.insert("products", { ...data, created_at: new Date().toISOString() });
          added++;
        }
      } catch (e: any) {
        failed++;
        errors.push(`Fila ${idx + 2}: ${e.message}`);
      }
    });

    audit(user.id, user.username, "IMPORTACION",
      `Agregados: ${added}, Actualizados: ${updated}, Fallidos: ${failed}`);

    setReport({ added, updated, failed, errors });
    setShowMapping(false);
    toast.success("Importación finalizada");
  };

  return (
    <div className="p-6">
      <PageHeader title="Importar Stock" subtitle="Excel (.xlsx), CSV o JSON" />

      <Card className="p-8 text-center">
        <Upload className="h-12 w-12 mx-auto text-slate-400 mb-3" />
        <h3 className="font-semibold mb-1">Seleccioná un archivo</h3>
        <p className="text-sm text-slate-500 mb-4">
          Formatos: .xlsx, .xls, .csv, .json
        </p>
        <label>
          <Button type="button" onClick={() => document.getElementById("import-file")?.click()}>
            <FileText className="h-4 w-4" /> Elegir archivo
          </Button>
          <input
            id="import-file"
            type="file"
            accept=".xlsx,.xls,.csv,.json"
            className="hidden"
            onChange={handleFile}
          />
        </label>
      </Card>

      {report && (
        <Card className="mt-6 p-5">
          <h3 className="font-semibold mb-3">Reporte de importación</h3>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg text-center">
              <CheckCircle className="h-5 w-5 mx-auto text-emerald-600 mb-1" />
              <div className="text-2xl font-bold text-emerald-600">{report.added}</div>
              <div className="text-xs text-slate-500">Agregados</div>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg text-center">
              <CheckCircle className="h-5 w-5 mx-auto text-blue-600 mb-1" />
              <div className="text-2xl font-bold text-blue-600">{report.updated}</div>
              <div className="text-xs text-slate-500">Actualizados</div>
            </div>
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 rounded-lg text-center">
              <XCircle className="h-5 w-5 mx-auto text-rose-600 mb-1" />
              <div className="text-2xl font-bold text-rose-600">{report.failed}</div>
              <div className="text-xs text-slate-500">Fallidos</div>
            </div>
          </div>
          {report.errors.length > 0 && (
            <div className="text-xs text-slate-600 space-y-1 max-h-40 overflow-y-auto bg-slate-50 dark:bg-slate-800 p-3 rounded">
              {report.errors.slice(0, 50).map((e: string, i: number) => <div key={i}>{e}</div>)}
            </div>
          )}
        </Card>
      )}

      <Modal open={showMapping} onClose={() => setShowMapping(false)}
        title={`Mapeo de columnas (${rows.length} filas)`} size="xl">
        <div className="space-y-4">
          <div className="bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs p-3 rounded-lg">
            Asociá cada campo del sistema con la columna del archivo. Los campos marcados con * son obligatorios.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <Label>{f.label}</Label>
                <Select
                  value={mapping[f.key] || ""}
                  onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                >
                  <option value="">— No mapear —</option>
                  {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
            ))}
          </div>

          <div>
            <Label>Si un producto ya existe (por código):</Label>
            <Select value={duplicateAction} onChange={(e) => setDuplicateAction(e.target.value as any)}>
              <option value="update">Actualizar datos</option>
              <option value="skip">Omitir (no tocar)</option>
            </Select>
          </div>

          {/* Preview */}
          <div>
            <div className="text-xs font-semibold mb-2">Vista previa (primeras 5 filas):</div>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg max-h-48 overflow-y-auto">
              <table className="text-xs w-full">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>{columns.map((c) => <th key={c} className="px-2 py-1 text-left">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.slice(0, 5).map((r, i) => (
                    <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                      {columns.map((c) => <td key={c} className="px-2 py-1">{String(r[c] ?? "")}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowMapping(false)}>Cancelar</Button>
            <Button onClick={doImport}>Importar {rows.length} producto(s)</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
