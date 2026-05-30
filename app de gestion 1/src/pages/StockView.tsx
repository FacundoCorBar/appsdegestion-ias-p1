import { useMemo, useState } from "react";
import { Search, Package } from "lucide-react";
import { db } from "@/db/database";
import { money } from "@/utils/format";
import { Card, PageHeader, Input, Badge, EmptyState } from "@/components/ui";

export default function StockView() {
  const [search, setSearch] = useState("");

  const products = useMemo(() => {
    const all = db.find("products", (p) => p.active);
    if (!search.trim()) return all.sort((a, b) => a.name.localeCompare(b.name));
    const q = search.toLowerCase();
    return all
      .filter((p) => p.name.toLowerCase().includes(q) || (p.code || "").toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [search]);

  return (
    <div className="p-6">
      <PageHeader title="Consulta de Stock" subtitle="Vista de solo lectura" />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre o código…" className="pl-10" />
      </div>

      <Card className="overflow-hidden">
        {products.length === 0 ? (
          <EmptyState icon={Package} title="Sin productos" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Producto</th>
                  <th className="px-4 py-2.5 font-medium">Código</th>
                  <th className="px-4 py-2.5 font-medium text-right">Precio</th>
                  <th className="px-4 py-2.5 font-medium text-center">Stock</th>
                  <th className="px-4 py-2.5 font-medium text-center">Estado</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const status = p.stock <= 0 ? "sin" : p.stock <= p.min_stock ? "bajo" : p.stock >= p.min_stock * 3 ? "abundante" : "normal";
                  const colors: any = { sin: "red", bajo: "red", normal: "green", abundante: "blue" };
                  const labels: any = { sin: "Sin stock", bajo: "Bajo", normal: "Normal", abundante: "Abundante" };
                  return (
                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td className="px-4 py-2.5 text-slate-500 font-mono text-xs">{p.code || "—"}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-indigo-600">{money(p.sale_price)}</td>
                      <td className="px-4 py-2.5 text-center font-bold">{p.stock}</td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge color={colors[status]}>{labels[status]}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
