import { Package, ShoppingCart, TrendingUp, Users, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { formatMoney, formatDate } from "../utils/format";

export default function Dashboard() {
  const { products, customers, sales, settings } = useApp();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todaySales = sales.filter((s) => s.date >= todayStart.getTime());
  const todayTotal = todaySales.reduce((sum, s) => sum + s.total, 0);
  const allTimeTotal = sales.reduce((sum, s) => sum + s.total, 0);
  const lowStock = products.filter((p) => p.stock <= p.minStock);

  const cards = [
    { label: "Ventas de hoy", value: formatMoney(todayTotal, settings.currencySymbol), icon: ShoppingCart, color: "from-indigo-500 to-violet-600" },
    { label: "Ventas totales", value: formatMoney(allTimeTotal, settings.currencySymbol), icon: TrendingUp, color: "from-emerald-500 to-teal-600" },
    { label: "Productos", value: String(products.length), icon: Package, color: "from-amber-500 to-orange-600" },
    { label: "Clientes", value: String(customers.length), icon: Users, color: "from-pink-500 to-rose-600" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Panel de control</h1>
        <p className="text-sm text-slate-500">Resumen general del negocio</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{c.label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{c.value}</p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${c.color} text-white`}>
                <c.icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Ventas recientes</h2>
            <Link to="/sales" className="text-sm font-medium text-indigo-600 hover:underline">Ver todas</Link>
          </div>
          {sales.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">Aún no hay ventas registradas</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sales.slice(-5).reverse().map((s) => (
                <li key={s.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">#{String(s.number).padStart(5, "0")} · {s.customerName}</p>
                    <p className="text-xs text-slate-500">{formatDate(s.date)}</p>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{formatMoney(s.total, settings.currencySymbol)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Stock bajo</h2>
            <Link to="/products" className="text-sm font-medium text-indigo-600 hover:underline">Ver productos</Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">Todos los productos tienen stock suficiente</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.code}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-amber-600">{p.stock} u.</p>
                    <p className="text-xs text-slate-500">mín. {p.minStock}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">
        <p className="text-sm font-medium text-indigo-900">💡 Tip: usa <strong>Punto de venta</strong> para registrar ventas rápidamente. El stock se actualizará automáticamente.</p>
      </div>
    </div>
  );
}
