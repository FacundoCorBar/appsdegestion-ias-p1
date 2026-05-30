import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useDB } from "../lib/store";
import { money } from "../lib/format";
import { Card, PageHeader, Badge } from "../components/ui";

export default function StockConsulta() {
  const data = useDB();
  const [q, setQ] = useState("");
  const products = useMemo(() => {
    const s = q.toLowerCase();
    return data.products.filter((p) => !s || p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s));
  }, [data.products, q]);

  const level = (p: { stock: number; minStock: number }) =>
    p.stock <= 0 ? { color: "red", text: "Sin stock" } : p.stock <= p.minStock ? { color: "amber", text: "Stock bajo" } : p.stock > p.minStock * 3 ? { color: "blue", text: "Abundante" } : { color: "green", text: "Normal" };

  return (
    <div>
      <PageHeader title="Consultar Stock" subtitle="Disponibilidad y precios (solo lectura)" icon={<Search size={22} />} />
      <div className="relative mb-4">
        <Search className="absolute left-3 top-3 text-slate-400" size={18} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto por nombre o código..." className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const l = level(p);
          return (
            <Card key={p.id} className="p-4">
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.code}</p>
                </div>
                <Badge color={l.color}>{l.text}</Badge>
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div><p className="text-xs text-slate-400">Disponible</p><p className={`text-2xl font-bold ${l.color === "red" ? "text-red-600" : l.color === "amber" ? "text-amber-600" : l.color === "blue" ? "text-blue-600" : "text-emerald-600"}`}>{p.stock}</p></div>
                <div className="text-right"><p className="text-xs text-slate-400">Precio</p><p className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{money(p.price)}</p></div>
              </div>
            </Card>
          );
        })}
      </div>
      {products.length === 0 && <p className="py-10 text-center text-slate-400">Sin resultados</p>}
    </div>
  );
}
