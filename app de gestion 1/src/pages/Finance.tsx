import { useMemo, useState } from "react";
import { TrendingUp, TrendingDown, DollarSign, Plus, Trash2, FileDown } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, fmtDate } from "@/utils/format";
import { Card, PageHeader, Button, Input, Modal, EmptyState, Label, Select, ConfirmDialog } from "@/components/ui";
import toast from "react-hot-toast";
import { exportTablePDF } from "@/utils/pdf";
import { exportToExcel } from "@/utils/excel";

function periodRange(period: "day" | "week" | "month") {
  const end = new Date();
  const start = new Date();
  if (period === "day") start.setHours(0, 0, 0, 0);
  else if (period === "week") start.setDate(end.getDate() - 6);
  else start.setDate(end.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  return { start, end };
}

export default function Finance() {
  const user = useSession((s) => s.user)!;
  const [refresh, setRefresh] = useState(0);
  const [period, setPeriod] = useState<"day" | "week" | "month">("week");
  const [showExpense, setShowExpense] = useState(false);
  const [exp, setExp] = useState({ amount: "", description: "", category_id: "", date: new Date().toISOString().split("T")[0] });
  const [toDelete, setToDelete] = useState<any>(null);

  const categories = db.all("expense_categories");

  const { start, end } = periodRange(period);
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const sales = useMemo(
    () => db.find("sales", (s) => s.status === "completed" && s.created_at >= startIso && s.created_at <= endIso),
    [startIso, endIso, refresh]
  );
  const expenses = useMemo(
    () => db.find("expenses", (e) => e.date >= start.toISOString().split("T")[0] && e.date <= end.toISOString().split("T")[0]),
    [startIso, endIso, refresh]
  );

  const totalIngresos = sales.reduce((s, x) => s + x.total, 0);
  const totalEgresos = expenses.reduce((s, x) => s + x.amount, 0);
  const ganancia = totalIngresos - totalEgresos;

  const chartData = useMemo(() => {
    const days: Record<string, { day: string; ingresos: number; egresos: number }> = {};
    const cur = new Date(start);
    while (cur <= end) {
      const key = cur.toISOString().split("T")[0];
      days[key] = { day: cur.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" }), ingresos: 0, egresos: 0 };
      cur.setDate(cur.getDate() + 1);
    }
    sales.forEach((s) => {
      const k = s.created_at.split("T")[0];
      if (days[k]) days[k].ingresos += s.total;
    });
    expenses.forEach((e) => {
      if (days[e.date]) days[e.date].egresos += e.amount;
    });
    return Object.values(days);
  }, [sales, expenses, start, end]);

  const addExpense = () => {
    const amt = parseFloat(exp.amount);
    if (isNaN(amt) || amt <= 0) { toast.error("Monto inválido"); return; }
    if (!exp.description.trim()) { toast.error("Descripción obligatoria"); return; }
    db.insert("expenses", {
      amount: amt,
      description: exp.description.trim(),
      category_id: exp.category_id ? parseInt(exp.category_id) : null,
      date: exp.date,
      user_id: user.id,
      created_at: new Date().toISOString(),
    });
    audit(user.id, user.username, "GASTO_NUEVO", `${money(amt)} - ${exp.description}`);
    toast.success("Gasto registrado");
    setExp({ amount: "", description: "", category_id: "", date: new Date().toISOString().split("T")[0] });
    setShowExpense(false);
    setRefresh((r) => r + 1);
  };

  const exportBalance = (type: "pdf" | "xlsx") => {
    const rows = [
      ["Ingresos por ventas", money(totalIngresos)],
      ["Egresos por gastos", money(totalEgresos)],
      ["GANANCIA NETA", money(ganancia)],
    ];
    if (type === "pdf") {
      exportTablePDF(`Balance ${period}`, ["Concepto", "Monto"], rows, `balance-${period}`);
    } else {
      exportToExcel(
        [
          { concepto: "Ingresos por ventas", monto: totalIngresos },
          { concepto: "Egresos por gastos", monto: totalEgresos },
          { concepto: "GANANCIA NETA", monto: ganancia },
        ], `balance-${period}`
      );
    }
  };

  const exportExpenses = () => {
    exportToExcel(
      expenses.map((e) => ({
        fecha: e.date,
        descripcion: e.description,
        categoria: categories.find((c) => c.id === e.category_id)?.name || "Sin categoría",
        monto: e.amount,
      })), `gastos-${period}`
    );
  };

  return (
    <div className="p-6">
      <PageHeader
        title="Finanzas"
        subtitle="Ingresos, gastos y ganancias"
        actions={
          <>
            <Select value={period} onChange={(e) => setPeriod(e.target.value as any)} className="w-32">
              <option value="day">Hoy</option>
              <option value="week">7 días</option>
              <option value="month">30 días</option>
            </Select>
            <Button onClick={() => setShowExpense(true)}><Plus className="h-4 w-4" /> Gasto</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Ingresos</div>
              <div className="text-2xl font-bold mt-1 text-emerald-600">{money(totalIngresos)}</div>
              <div className="text-xs text-slate-500 mt-1">{sales.length} venta(s)</div>
            </div>
            <TrendingUp className="h-8 w-8 text-emerald-500" />
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Egresos</div>
              <div className="text-2xl font-bold mt-1 text-rose-600">{money(totalEgresos)}</div>
              <div className="text-xs text-slate-500 mt-1">{expenses.length} gasto(s)</div>
            </div>
            <TrendingDown className="h-8 w-8 text-rose-500" />
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500 uppercase">Ganancia neta</div>
              <div className={`text-2xl font-bold mt-1 ${ganancia >= 0 ? "text-indigo-600" : "text-rose-600"}`}>
                {money(ganancia)}
              </div>
            </div>
            <DollarSign className="h-8 w-8 text-indigo-500" />
          </div>
        </Card>
      </div>

      <Card className="p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="font-semibold">Evolución</div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => exportBalance("pdf")}><FileDown className="h-3.5 w-3.5" /> Balance PDF</Button>
            <Button size="sm" variant="secondary" onClick={() => exportBalance("xlsx")}><FileDown className="h-3.5 w-3.5" /> Balance Excel</Button>
            <Button size="sm" variant="secondary" onClick={exportExpenses}><FileDown className="h-3.5 w-3.5" /> Gastos Excel</Button>
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: any) => money(Number(v) || 0)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="ingresos" fill="#10b981" />
              <Bar dataKey="egresos" fill="#f43f5e" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold">
          Gastos del período ({expenses.length})
        </div>
        {expenses.length === 0 ? (
          <EmptyState icon={TrendingDown} title="Sin gastos" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Descripción</th>
                  <th className="px-3 py-2">Categoría</th>
                  <th className="px-3 py-2 text-right">Monto</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {expenses.sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
                  <tr key={e.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-2">{fmtDate(e.date)}</td>
                    <td className="px-3 py-2">{e.description}</td>
                    <td className="px-3 py-2 text-slate-500">{categories.find((c) => c.id === e.category_id)?.name || <span className="text-amber-600 text-xs">Sin categorizar</span>}</td>
                    <td className="px-3 py-2 text-right font-semibold text-rose-600">{money(e.amount)}</td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" variant="ghost" onClick={() => setToDelete(e)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={showExpense} onClose={() => setShowExpense(false)} title="Nuevo gasto" size="sm">
        <div className="space-y-3">
          <div><Label>Monto *</Label>
            <Input type="number" step="0.01" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} autoFocus />
          </div>
          <div><Label>Descripción *</Label>
            <Input value={exp.description} onChange={(e) => setExp({ ...exp, description: e.target.value })} />
          </div>
          <div><Label>Categoría</Label>
            <Select value={exp.category_id} onChange={(e) => setExp({ ...exp, category_id: e.target.value })}>
              <option value="">— Sin categoría —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <div><Label>Fecha</Label>
            <Input type="date" value={exp.date} onChange={(e) => setExp({ ...exp, date: e.target.value })} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowExpense(false)}>Cancelar</Button>
            <Button className="flex-1" onClick={addExpense}>Registrar</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)}
        onConfirm={() => { db.delete("expenses", toDelete.id); audit(user.id, user.username, "GASTO_BAJA", toDelete.description); toast.success("Eliminado"); setRefresh(r => r + 1); }}
        title="Eliminar gasto" message="¿Estás seguro?" danger />
    </div>
  );
}
