import { useNavigate } from "react-router-dom";
import {
  DollarSign, Receipt, TrendingUp, Wallet, ShoppingCart, Boxes,
  Users, BarChart3, AlertTriangle, CheckCircle2,
} from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { money, isToday, fmtTime } from "../lib/format";
import { StatCard, Card, PageHeader, Button } from "../components/ui";
import { LineChart } from "../components/Charts";
import { getOpenRegister, expectedCash, getAlerts } from "../lib/selectors";
import { cn } from "../utils/cn";

export default function Dashboard() {
  const data = useDB();
  const { user } = useAuth();
  const navigate = useNavigate();

  const salesToday = data.sales.filter((s) => s.status === "completada" && isToday(s.date));
  const totalToday = salesToday.reduce((a, s) => a + s.total, 0);
  const count = salesToday.length;
  const avg = count ? totalToday / count : 0;
  const reg = getOpenRegister(data);
  const alerts = getAlerts(data);

  // ventas últimos 7 días
  const days: { label: string; value: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toDateString();
    const total = data.sales
      .filter((s) => s.status === "completada" && new Date(s.date).toDateString() === key)
      .reduce((a, s) => a + s.total, 0);
    days.push({ label: d.toLocaleDateString("es-AR", { weekday: "short" }), value: Math.round(total) });
  }

  const quick = [
    { label: "Nueva venta", icon: <ShoppingCart size={22} />, to: "/pos", color: "from-emerald-500 to-teal-600" },
    { label: "Caja", icon: <Wallet size={22} />, to: "/caja", color: "from-amber-500 to-orange-600" },
    { label: "Stock", icon: <Boxes size={22} />, to: "/stock", color: "from-blue-500 to-cyan-600" },
    { label: "Clientes", icon: <Users size={22} />, to: "/clientes", color: "from-rose-500 to-pink-600" },
    { label: "Reportes", icon: <BarChart3 size={22} />, to: "/reportes", color: "from-violet-500 to-purple-600" },
  ];

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div>
      <PageHeader title={`${greet}, ${user?.name.split(" ")[0]} 👋`} subtitle="Resumen general de tu negocio hoy" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Vendido hoy" value={money(totalToday)} icon={<DollarSign size={22} />} color="emerald" />
        <StatCard label="Ventas hoy" value={String(count)} icon={<Receipt size={22} />} color="indigo" />
        <StatCard label="Ticket promedio" value={money(avg)} icon={<TrendingUp size={22} />} color="violet" />
        <StatCard
          label="Estado de caja"
          value={reg ? "Abierta" : "Cerrada"}
          hint={reg ? `${money(expectedCash(reg))} en efectivo` : "Sin caja activa"}
          icon={<Wallet size={22} />}
          color={reg ? "amber" : "rose"}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h3 className="mb-4 font-bold text-slate-900 dark:text-white">Ventas de los últimos 7 días</h3>
          <LineChart data={days} color="#6366f1" />
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-500" />
            <h3 className="font-bold text-slate-900 dark:text-white">Alertas activas</h3>
          </div>
          <div className="space-y-2">
            {alerts.length === 0 && (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-3 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 size={18} /> Todo en orden, sin alertas.
              </div>
            )}
            {alerts.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-700/40">
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", a.severity === "red" ? "bg-red-500" : a.severity === "amber" ? "bg-amber-500" : "bg-blue-500")} />
                <span className="text-slate-600 dark:text-slate-300">{a.text}</span>
              </div>
            ))}
            {alerts.length > 6 && <p className="text-xs text-slate-400">y {alerts.length - 6} más…</p>}
          </div>
        </Card>
      </div>

      <h3 className="mb-3 mt-6 font-bold text-slate-900 dark:text-white">Accesos rápidos</h3>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {quick.map((q) => (
          <button
            key={q.to}
            onClick={() => navigate(q.to)}
            className="group flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-800"
          >
            <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md", q.color)}>{q.icon}</div>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{q.label}</span>
          </button>
        ))}
      </div>

      {reg && !isToday(reg.openDate) && (
        <Card className="mt-6 border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertTriangle size={20} />
              <span className="font-semibold">Tenés una caja abierta desde {fmtTime(reg.openDate)} de un día anterior sin cerrar.</span>
            </div>
            <Button variant="danger" onClick={() => navigate("/caja")}>Ir a Caja</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
