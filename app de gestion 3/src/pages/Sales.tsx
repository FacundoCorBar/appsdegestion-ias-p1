import { useMemo, useState } from "react";
import { Receipt } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDate, formatMoney } from "../utils/format";

export default function Sales() {
  const { sales, settings } = useApp();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...sales].sort((a, b) => b.date - a.date);
    if (!q) return list;
    return list.filter(
      (s) =>
        s.customerName.toLowerCase().includes(q) ||
        String(s.number).includes(q) ||
        s.userName.toLowerCase().includes(q)
    );
  }, [sales, search]);

  const total = filtered.reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ventas</h1>
          <p className="text-sm text-slate-500">Historial de ventas realizadas</p>
        </div>
        <div className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
          Total: {formatMoney(total, settings.currencySymbol)}
        </div>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por cliente, número o vendedor..."
        className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Receipt className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm text-slate-400">No hay ventas registradas</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Vendedor</th>
                  <th className="px-4 py-3 text-right">Items</th>
                  <th className="px-4 py-3">Pago</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">#{String(s.number).padStart(5, "0")}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(s.date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{s.customerName}</td>
                    <td className="px-4 py-3 text-slate-600">{s.userName}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{s.items.reduce((n, i) => n + i.quantity, 0)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">{s.paymentMethod}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatMoney(s.total, settings.currencySymbol)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
