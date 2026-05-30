import { useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { DollarSign, ShoppingBag, Receipt, Wallet, AlertTriangle, ArrowRight } from "lucide-react";
import { db } from "@/db/database";
import { useSession } from "@/store/session";
import { money } from "@/utils/format";
import { Card, PageHeader } from "@/components/ui";
import type { Alert } from "@/utils/alerts";

export default function Home({ setPage, alerts }: { setPage: (p: string) => void; alerts: Alert[] }) {
  const user = useSession((s) => s.user)!;
  const isVendedor = user.role === "vendedor";

  const today = new Date().toISOString().split("T")[0];

  const stats = useMemo(() => {
    const todaySales = db.find("sales", (s) => s.created_at.startsWith(today) && s.status === "completed");
    const totalToday = todaySales.reduce((sum, s) => sum + s.total, 0);
    const avgTicket = todaySales.length ? totalToday / todaySales.length : 0;
    const openCash = db.findOne("cash_sessions", (s) => s.status === "open");

    // last 7 days
    const days: { day: string; ventas: number; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      const ds = db.find("sales", (s) => s.created_at.startsWith(key) && s.status === "completed");
      days.push({
        day: d.toLocaleDateString("es-AR", { weekday: "short", day: "numeric" }),
        ventas: ds.length,
        total: ds.reduce((sum, s) => sum + s.total, 0),
      });
    }

    return { totalToday, count: todaySales.length, avgTicket, openCash, days };
  }, [today]);

  if (isVendedor) {
    return (
      <div className="p-6">
        <PageHeader title={`Hola, ${user.full_name}`} subtitle="Bienvenido al sistema" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => setPage("pos")}
            className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white p-8 rounded-2xl shadow-lg hover:shadow-xl transition text-left"
          >
            <ShoppingBag className="h-10 w-10 mb-3" />
            <div className="text-2xl font-bold mb-1">Punto de Venta</div>
            <div className="text-emerald-100 text-sm">Registrar nuevas ventas</div>
          </button>
          <button
            onClick={() => setPage("stock-view")}
            className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white p-8 rounded-2xl shadow-lg hover:shadow-xl transition text-left"
          >
            <Receipt className="h-10 w-10 mb-3" />
            <div className="text-2xl font-bold mb-1">Consultar Stock</div>
            <div className="text-blue-100 text-sm">Ver productos y precios</div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader title={`Bienvenido, ${user.full_name}`} subtitle="Resumen general del negocio" />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Vendido hoy</div>
              <div className="text-2xl font-bold mt-1">{money(stats.totalToday)}</div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-emerald-600" />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Ventas hoy</div>
              <div className="text-2xl font-bold mt-1">{stats.count}</div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
              <ShoppingBag className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Ticket promedio</div>
              <div className="text-2xl font-bold mt-1">{money(stats.avgTicket)}</div>
            </div>
            <div className="h-10 w-10 rounded-lg bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
              <Receipt className="h-5 w-5 text-violet-600" />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Caja</div>
              {stats.openCash ? (
                <>
                  <div className="text-lg font-bold mt-1 text-emerald-600">Abierta</div>
                  <div className="text-xs text-slate-500">Inicial: {money(stats.openCash.opening_amount)}</div>
                </>
              ) : (
                <div className="text-lg font-bold mt-1 text-slate-400">Cerrada</div>
              )}
            </div>
            <div className="h-10 w-10 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
              <Wallet className="h-5 w-5 text-amber-600" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart */}
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="font-semibold">Ventas últimos 7 días</div>
              <div className="text-xs text-slate-500">Evolución de ingresos</div>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.days}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(v: any) => money(Number(v) || 0)}
                  contentStyle={{ borderRadius: 8, border: "1px solid rgba(148,163,184,0.3)" }}
                />
                <Line type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Alerts */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <div className="font-semibold">Alertas activas</div>
          </div>
          {alerts.length === 0 ? (
            <div className="text-sm text-slate-500 text-center py-8">Todo en orden ✓</div>
          ) : (
            <div className="space-y-2">
              {alerts.slice(0, 5).map((a, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-sm">
                  <div className="font-medium">{a.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{a.detail}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick access */}
      <div>
        <div className="text-sm font-semibold mb-3 text-slate-600 dark:text-slate-400 uppercase tracking-wide">Accesos rápidos</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { id: "pos", label: "Nueva venta", color: "from-emerald-500 to-teal-600" },
            { id: "cash", label: "Caja", color: "from-amber-500 to-orange-600" },
            { id: "stock", label: "Stock", color: "from-blue-500 to-indigo-600" },
            { id: "reports", label: "Reportes", color: "from-violet-500 to-fuchsia-600" },
          ].map((q) => (
            <button
              key={q.id}
              onClick={() => setPage(q.id)}
              className={`bg-gradient-to-br ${q.color} text-white p-4 rounded-xl shadow hover:shadow-lg transition text-left flex items-center justify-between`}
            >
              <span className="font-semibold">{q.label}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
