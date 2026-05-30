import { useMemo, useState } from "react";
import { BarChart3, FileDown, FileSpreadsheet, Ban, Trophy, Users, Percent } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type Sale } from "../lib/db";
import { money, fmtDateTime, inPeriod, startOf } from "../lib/format";
import { Card, PageHeader, Button, StatCard, Modal, Input, Th, Td, EmptyState, Badge } from "../components/ui";
import { exportPDF, exportExcel } from "../lib/export";

type Period = "day" | "week" | "month";
const labels: Record<Period, string> = { day: "Hoy", week: "Semana", month: "Mes" };

export default function Reportes() {
  const data = useDB();
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("month");
  const [cancel, setCancel] = useState<Sale | null>(null);
  const [reason, setReason] = useState("");

  const sales = useMemo(() => data.sales.filter((s) => s.status === "completada" && inPeriod(s.date, period)), [data.sales, period]);
  const total = sales.reduce((a, s) => a + s.total, 0);
  const avg = sales.length ? total / sales.length : 0;
  const discountImpact = sales.reduce((a, s) => a + (s.subtotal - s.total), 0);

  // período anterior para comparativa
  const prevStart = new Date(startOf(period)); const span = Date.now() - startOf(period).getTime();
  prevStart.setTime(startOf(period).getTime() - span);
  const prevSales = data.sales.filter((s) => s.status === "completada" && new Date(s.date) >= prevStart && new Date(s.date) < startOf(period));
  const prevTotal = prevSales.reduce((a, s) => a + s.total, 0);
  const variation = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : 0;

  // productos más vendidos
  const prodMap: Record<string, { name: string; qty: number; total: number }> = {};
  sales.forEach((s) => s.items.forEach((i) => {
    prodMap[i.productId] = prodMap[i.productId] || { name: i.name, qty: 0, total: 0 };
    prodMap[i.productId].qty += i.qty; prodMap[i.productId].total += i.qty * i.price;
  }));
  const topProds = Object.values(prodMap).sort((a, b) => b.qty - a.qty).slice(0, 10);

  // clientes más rentables
  const cliMap: Record<string, { name: string; total: number }> = {};
  sales.filter((s) => s.clientId).forEach((s) => { cliMap[s.clientId!] = cliMap[s.clientId!] || { name: s.clientName, total: 0 }; cliMap[s.clientId!].total += s.total; });
  const topClients = Object.values(cliMap).sort((a, b) => b.total - a.total).slice(0, 10);

  // rendimiento por vendedor
  const sellerMap: Record<string, { name: string; count: number; total: number }> = {};
  sales.forEach((s) => { sellerMap[s.userId] = sellerMap[s.userId] || { name: s.userName, count: 0, total: 0 }; sellerMap[s.userId].count++; sellerMap[s.userId].total += s.total; });
  const sellers = Object.values(sellerMap).sort((a, b) => b.total - a.total);

  const doCancel = () => {
    if (!cancel || !reason.trim()) { alert("El motivo es obligatorio"); return; }
    db.update((d) => {
      const s = d.sales.find((x) => x.id === cancel.id)!;
      s.status = "cancelada"; s.cancelReason = reason;
      for (const item of s.items) { const p = d.products.find((x) => x.id === item.productId); if (p) p.stock += item.qty; }
      const reg = d.cashRegisters.find((c) => c.status === "abierta");
      if (reg) reg.movements.push({ id: uid(), type: "egreso", amount: s.total, method: s.paymentMethod, reason: `Cancelación venta ${s.id.slice(0, 6)}`, date: new Date().toISOString(), userId: user!.id, userName: user!.name });
    });
    logAction(user!.id, user!.name, "Venta cancelada", `Cancelación venta ${cancel.id.slice(0, 6)} (${money(cancel.total)}): ${reason}`);
    setCancel(null); setReason("");
  };

  const canCancel = user?.role === "dueño" || user?.role === "admin";

  return (
    <div>
      <PageHeader title="Reportes de Ventas" subtitle="Análisis del rendimiento comercial" icon={<BarChart3 size={22} />}
        actions={
          <div className="flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-600">
            {(["day", "week", "month"] as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={`rounded-md px-3 py-1.5 text-sm font-semibold ${period === p ? "bg-indigo-600 text-white" : "text-slate-500"}`}>{labels[p]}</button>
            ))}
          </div>
        } />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total vendido" value={money(total)} icon={<BarChart3 size={22} />} color="emerald" />
        <StatCard label="Cantidad ventas" value={String(sales.length)} icon={<Trophy size={22} />} color="indigo" />
        <StatCard label="Ticket promedio" value={money(avg)} icon={<Users size={22} />} color="violet" />
        <StatCard label="vs período anterior" value={`${variation >= 0 ? "+" : ""}${variation}%`} icon={<Percent size={22} />} color={variation >= 0 ? "blue" : "rose"} hint={`Antes: ${money(prevTotal)}`} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => exportPDF(`Reporte de ventas (${labels[period]})`, ["Fecha", "Vendedor", "Cliente", "Pago", "Total"], sales.map((s) => [fmtDateTime(s.date), s.userName, s.clientName || "-", s.paymentMethod, money(s.total)]), "reporte-ventas", [`Total: ${money(total)} · Ticket prom: ${money(avg)} · Descuentos: ${money(discountImpact)}`])}><FileDown size={15} /> Reporte PDF</Button>
        <Button variant="secondary" onClick={() => exportExcel(topProds.map((p) => ({ Producto: p.name, Cantidad: p.qty, Total: p.total })), "productos-vendidos")}><FileSpreadsheet size={15} /> Top productos Excel</Button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-white"><Trophy size={18} className="text-amber-500" /> Productos más vendidos</h3>
          <table className="w-full text-sm">
            <tbody>
              {topProds.length === 0 && <tr><td className="py-4 text-center text-slate-400">Sin datos</td></tr>}
              {topProds.map((p, i) => (
                <tr key={i} className="border-b border-slate-100 dark:border-slate-700/50"><Td>{i + 1}. {p.name}</Td><Td className="text-right">{p.qty} u.</Td><Td className="text-right font-semibold">{money(p.total)}</Td></tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-slate-900 dark:text-white"><Users size={18} className="text-rose-500" /> Clientes más rentables</h3>
          <table className="w-full text-sm">
            <tbody>
              {topClients.length === 0 && <tr><td className="py-4 text-center text-slate-400">Sin datos</td></tr>}
              {topClients.map((c, i) => (
                <tr key={i} className="border-b border-slate-100 dark:border-slate-700/50"><Td>{i + 1}. {c.name}</Td><Td className="text-right font-semibold">{money(c.total)}</Td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Rendimiento por vendedor</h3>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Vendedor</Th><Th className="text-right">Ventas</Th><Th className="text-right">Total</Th><Th className="text-right">Promedio</Th></tr></thead>
          <tbody>
            {sellers.map((s, i) => (
              <tr key={i} className="border-t border-slate-100 dark:border-slate-700/50"><Td className="font-semibold">{s.name}</Td><Td className="text-right">{s.count}</Td><Td className="text-right font-semibold">{money(s.total)}</Td><Td className="text-right">{money(s.total / s.count)}</Td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm text-slate-500">Impacto de descuentos en el período: <b className="text-amber-600">-{money(discountImpact)}</b></p>
      </Card>

      <h3 className="mb-3 mt-6 font-bold text-slate-900 dark:text-white">Ventas recientes</h3>
      <Card className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha</Th><Th>Vendedor</Th><Th>Cliente</Th><Th>Pago</Th><Th className="text-right">Total</Th><Th>Estado</Th><Th></Th></tr></thead>
          <tbody>
            {data.sales.slice(0, 30).map((s) => (
              <tr key={s.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td>{fmtDateTime(s.date)}</Td><Td>{s.userName}</Td><Td>{s.clientName || "—"}</Td><Td className="capitalize">{s.paymentMethod}</Td>
                <Td className="text-right font-semibold">{money(s.total)}</Td>
                <Td>{s.status === "completada" ? <Badge color="green">Completada</Badge> : <Badge color="red">Cancelada</Badge>}</Td>
                <Td>{s.status === "completada" && canCancel && <button onClick={() => setCancel(s)} title="Cancelar" className="text-red-400 hover:text-red-600"><Ban size={16} /></button>}</Td>
              </tr>
            ))}
            {data.sales.length === 0 && <tr><td colSpan={7}><EmptyState icon={<BarChart3 size={40} />} title="Sin ventas" /></td></tr>}
          </tbody>
        </table>
      </Card>

      <Modal open={!!cancel} onClose={() => setCancel(null)} title="Cancelar venta">
        <div className="space-y-4">
          <p className="text-sm text-slate-500">Se revertirá el stock de los productos. Venta de <b>{cancel && money(cancel.total)}</b>.</p>
          <Input label="Motivo (obligatorio)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="danger" className="w-full" onClick={doCancel}><Ban size={16} /> Confirmar cancelación</Button>
        </div>
      </Modal>
    </div>
  );
}
