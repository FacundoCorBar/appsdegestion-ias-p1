import { useMemo, useState } from "react";
import { TrendingUp, Plus, Trash2, DollarSign, TrendingDown, Wallet, FileDown, FileSpreadsheet } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type Expense } from "../lib/db";
import { money, fmtDate, fmtDateTime, inPeriod, startOf } from "../lib/format";
import { Card, PageHeader, Button, Input, Select, StatCard, Modal, Th, Td, EmptyState, Badge } from "../components/ui";
import { BarChart } from "../components/Charts";
import { exportPDF, exportExcel } from "../lib/export";

type Period = "day" | "week" | "month";
const labels: Record<Period, string> = { day: "Hoy", week: "7 días", month: "30 días" };

export default function Finanzas() {
  const data = useDB();
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("month");
  const [form, setForm] = useState(false);
  const [exp, setExp] = useState({ categoryId: "", description: "", amount: "", date: new Date().toISOString().slice(0, 10) });

  const expCats = data.categories.filter((c) => c.type === "expense");
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? "Sin categoría";

  const sales = data.sales.filter((s) => s.status === "completada" && inPeriod(s.date, period));
  const expenses = data.expenses.filter((e) => inPeriod(e.date, period));
  const income = sales.reduce((a, s) => a + s.total, 0);
  const expenseTotal = expenses.reduce((a, e) => a + e.amount, 0);
  const net = income - expenseTotal;

  // gráfico evolución
  const chartData = useMemo(() => {
    const start = startOf(period);
    const days = period === "day" ? 1 : period === "week" ? 7 : 30;
    const arr: { label: string; ventas: number; gastos: number }[] = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = d.toDateString();
      arr.push({
        label: d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" }),
        ventas: Math.round(data.sales.filter((s) => s.status === "completada" && new Date(s.date).toDateString() === key).reduce((a, s) => a + s.total, 0)),
        gastos: Math.round(data.expenses.filter((e) => new Date(e.date).toDateString() === key).reduce((a, e) => a + e.amount, 0)),
      });
    }
    return arr;
  }, [data.sales, data.expenses, period]);

  const saveExp = () => {
    const amount = parseFloat(exp.amount);
    if (!amount || !exp.description.trim()) { alert("Completá descripción y monto"); return; }
    db.update((d) => { d.expenses.unshift({ id: uid(), categoryId: exp.categoryId, description: exp.description, amount, date: new Date(exp.date).toISOString(), userId: user!.id }); });
    logAction(user!.id, user!.name, "Gasto", `Gasto ${money(amount)} - ${exp.description}`);
    setExp({ categoryId: "", description: "", amount: "", date: new Date().toISOString().slice(0, 10) });
    setForm(false);
  };
  const delExp = (e: Expense) => {
    if (!confirm("¿Eliminar gasto?")) return;
    db.update((d) => { d.expenses = d.expenses.filter((x) => x.id !== e.id); });
  };

  // por categoría de gasto
  const byCat = expCats.map((c) => ({ name: c.name, total: expenses.filter((e) => e.categoryId === c.id).reduce((a, e) => a + e.amount, 0) }));
  const uncat = expenses.filter((e) => !e.categoryId).reduce((a, e) => a + e.amount, 0);
  if (uncat > 0) byCat.push({ name: "Sin categoría", total: uncat });

  const exportVentas = () => exportPDF("Ventas del período", ["Fecha", "Vendedor", "Cliente", "Pago", "Total"], sales.map((s) => [fmtDateTime(s.date), s.userName, s.clientName || "-", s.paymentMethod, money(s.total)]), "ventas-periodo", [`Período: ${labels[period]} · Total: ${money(income)}`]);
  const exportBalance = () => exportPDF("Balance general del período", ["Concepto", "Monto"], [["Ingresos totales", money(income)], ["Egresos totales", money(expenseTotal)], ["Ganancia neta", money(net)]], "balance", [`Período: ${labels[period]}`]);
  const exportResumen = () => exportPDF("Resumen mensual por categoría de gasto", ["Categoría", "Total"], byCat.map((c) => [c.name, money(c.total)]), "resumen-gastos");
  const exportContador = () => exportExcel([...sales.map((s) => ({ Tipo: "Ingreso", Fecha: fmtDate(s.date), Concepto: `Venta ${s.id.slice(0, 6)}`, Categoria: "Ventas", Monto: s.total })), ...expenses.map((e) => ({ Tipo: "Egreso", Fecha: fmtDate(e.date), Concepto: e.description, Categoria: catName(e.categoryId), Monto: -e.amount }))], "ingresos-egresos-contador");

  return (
    <div>
      <PageHeader title="Finanzas" subtitle="Ingresos, gastos y rentabilidad" icon={<TrendingUp size={22} />}
        actions={
          <div className="flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-600">
            {(["day", "week", "month"] as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${period === p ? "bg-indigo-600 text-white" : "text-slate-500"}`}>{labels[p]}</button>
            ))}
          </div>
        } />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Ingresos totales" value={money(income)} icon={<DollarSign size={22} />} color="emerald" hint={`${sales.length} ventas`} />
        <StatCard label="Gastos del período" value={money(expenseTotal)} icon={<TrendingDown size={22} />} color="rose" hint={`${expenses.length} gastos`} />
        <StatCard label="Ganancia neta" value={money(net)} icon={<Wallet size={22} />} color={net >= 0 ? "indigo" : "rose"} />
      </div>

      <Card className="mt-6 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-900 dark:text-white">Evolución de ventas y gastos</h3>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={exportVentas}><FileDown size={15} /> Ventas PDF</Button>
            <Button variant="secondary" onClick={exportBalance}><FileDown size={15} /> Balance PDF</Button>
            <Button variant="secondary" onClick={exportResumen}><FileDown size={15} /> Resumen PDF</Button>
            <Button variant="secondary" onClick={exportContador}><FileSpreadsheet size={15} /> Excel contador</Button>
          </div>
        </div>
        <BarChart data={chartData.map((d) => ({ label: d.label, value: d.ventas }))} color="#10b981" format={(n) => (n >= 1000 ? (n / 1000).toFixed(0) + "k" : String(n))} />
        <p className="mt-2 text-center text-xs text-slate-400">🟢 Ventas por día</p>
      </Card>

      <div className="mt-6 flex items-center justify-between">
        <h3 className="font-bold text-slate-900 dark:text-white">Gastos</h3>
        <Button onClick={() => setForm(true)}><Plus size={16} /> Cargar gasto</Button>
      </div>
      <Card className="mt-3 overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha</Th><Th>Descripción</Th><Th>Categoría</Th><Th className="text-right">Monto</Th><Th></Th></tr></thead>
          <tbody>
            {expenses.length === 0 && <tr><td colSpan={5}><EmptyState icon={<TrendingDown size={40} />} title="Sin gastos en el período" /></td></tr>}
            {expenses.map((e) => (
              <tr key={e.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td>{fmtDate(e.date)}</Td><Td>{e.description}</Td>
                <Td>{e.categoryId ? <Badge color="slate">{catName(e.categoryId)}</Badge> : <Badge color="amber">Sin categorizar</Badge>}</Td>
                <Td className="text-right font-semibold text-red-600">-{money(e.amount)}</Td>
                <Td><button onClick={() => delExp(e)} className="text-red-400 hover:text-red-600"><Trash2 size={15} /></button></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={form} onClose={() => setForm(false)} title="Cargar gasto">
        <div className="space-y-4">
          <Input label="Descripción" value={exp.description} onChange={(e) => setExp({ ...exp, description: e.target.value })} />
          <Input label="Monto" type="number" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} />
          <Select label="Categoría" value={exp.categoryId} onChange={(e) => setExp({ ...exp, categoryId: e.target.value })}>
            <option value="">Sin categoría</option>{expCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Input label="Fecha" type="date" value={exp.date} onChange={(e) => setExp({ ...exp, date: e.target.value })} />
          <Button className="w-full" onClick={saveExp}>Guardar gasto</Button>
        </div>
      </Modal>
    </div>
  );
}
