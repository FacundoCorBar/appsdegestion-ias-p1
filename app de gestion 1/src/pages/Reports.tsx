import { useMemo, useState } from "react";
import { FileDown, BarChart3, X, Eye } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Modal, EmptyState, Label, Select, Badge, Textarea } from "@/components/ui";
import { exportTablePDF } from "@/utils/pdf";
import { exportToExcel } from "@/utils/excel";
import toast from "react-hot-toast";

function periodRange(period: "day" | "week" | "month") {
  const end = new Date();
  const start = new Date();
  if (period === "day") start.setHours(0, 0, 0, 0);
  else if (period === "week") start.setDate(end.getDate() - 6);
  else start.setDate(end.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  return { start, end };
}

export default function Reports() {
  const user = useSession((s) => s.user)!;
  const isAdminOrOwner = user.role === "dueno" || user.role === "admin";
  const [period, setPeriod] = useState<"day" | "week" | "month">("week");
  const [refresh, setRefresh] = useState(0);
  const [saleDetail, setSaleDetail] = useState<any>(null);
  const [toCancel, setToCancel] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState("");

  const { start, end } = periodRange(period);
  const sales = useMemo(
    () => db.find("sales", (s) => {
      const dt = new Date(s.created_at);
      return dt >= start && dt <= end;
    }).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [period, refresh]
  );

  const completed = sales.filter((s) => s.status === "completed");
  const total = completed.reduce((s, x) => s + x.total, 0);
  const totalDisc = completed.reduce((s, x) => s + x.total_discount, 0);
  const avg = completed.length ? total / completed.length : 0;

  const topProducts = useMemo(() => {
    const map: Record<number, { name: string; qty: number; total: number }> = {};
    completed.forEach((s) => {
      const items = db.find("sale_items", (i) => i.sale_id === s.id);
      items.forEach((i) => {
        if (!map[i.product_id]) map[i.product_id] = { name: i.product_name, qty: 0, total: 0 };
        map[i.product_id].qty += i.qty;
        map[i.product_id].total += i.subtotal;
      });
    });
    return Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, 10);
  }, [completed]);

  const topCustomers = useMemo(() => {
    const map: Record<number, { name: string; count: number; total: number }> = {};
    completed.forEach((s) => {
      if (!s.customer_id) return;
      if (!map[s.customer_id]) map[s.customer_id] = { name: s.customer_name, count: 0, total: 0 };
      map[s.customer_id].count++;
      map[s.customer_id].total += s.total;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [completed]);

  const sellerPerf = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    completed.forEach((s) => {
      if (!map[s.username]) map[s.username] = { count: 0, total: 0 };
      map[s.username].count++;
      map[s.username].total += s.total;
    });
    return Object.entries(map).map(([username, v]) => ({ username, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [completed]);

  const cancelSale = () => {
    if (!toCancel) return;
    if (!cancelReason.trim()) { toast.error("Motivo obligatorio"); return; }
    // Revert stock
    const items = db.find("sale_items", (i) => i.sale_id === toCancel.id);
    items.forEach((it) => {
      const p = db.findById("products", it.product_id);
      if (p) db.update("products", it.product_id, { stock: p.stock + it.qty });
    });
    db.update("sales", toCancel.id, {
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancel_reason: cancelReason.trim(),
      cancelled_by: user.id,
    });
    // Reverse cash movement
    const mov = db.findOne("cash_movements", (m) => m.sale_id === toCancel.id);
    if (mov) {
      db.insert("cash_movements", {
        session_id: mov.session_id,
        type: "salida",
        method: mov.method,
        amount: mov.amount,
        description: `Anulación venta #${toCancel.id}`,
        sale_id: toCancel.id,
        user_id: user.id,
        created_at: new Date().toISOString(),
      });
    }
    audit(user.id, user.username, "VENTA_CANCELADA", `Venta #${toCancel.id} - ${cancelReason}`);
    toast.success("Venta anulada");
    setToCancel(null);
    setCancelReason("");
    setRefresh((r) => r + 1);
  };

  const exportSalesPDF = () => {
    exportTablePDF(`Ventas del período`, ["Fecha", "#", "Cliente", "Vendedor", "Método", "Total"],
      completed.map((s) => [fmtDateTime(s.created_at), s.id, s.customer_name || "—", s.username, s.payment_method, money(s.total)]),
      `ventas-${period}`);
  };

  const exportSalesXLS = () => {
    exportToExcel(
      completed.map((s) => ({
        fecha: s.created_at,
        id: s.id,
        cliente: s.customer_name || "",
        vendedor: s.username,
        metodo: s.payment_method,
        subtotal: s.subtotal,
        descuento: s.total_discount,
        total: s.total,
      })), `ventas-${period}`
    );
  };

  return (
    <div className="p-6">
      <PageHeader
        title="Reportes de Ventas"
        actions={
          <>
            <Select value={period} onChange={(e) => setPeriod(e.target.value as any)} className="w-32">
              <option value="day">Hoy</option>
              <option value="week">7 días</option>
              <option value="month">30 días</option>
            </Select>
            <Button variant="secondary" onClick={exportSalesPDF}><FileDown className="h-4 w-4" /> PDF</Button>
            <Button variant="secondary" onClick={exportSalesXLS}><FileDown className="h-4 w-4" /> Excel</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card className="p-4">
          <div className="text-xs text-slate-500 uppercase">Total vendido</div>
          <div className="text-2xl font-bold mt-1 text-emerald-600">{money(total)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500 uppercase">Ventas</div>
          <div className="text-2xl font-bold mt-1">{completed.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500 uppercase">Ticket promedio</div>
          <div className="text-2xl font-bold mt-1">{money(avg)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500 uppercase">Descuentos</div>
          <div className="text-2xl font-bold mt-1 text-rose-600">{money(totalDisc)}</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4" /> Productos más vendidos
          </div>
          {topProducts.length === 0 ? <EmptyState icon={BarChart3} title="Sin datos" /> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr><th className="px-3 py-1.5">Producto</th><th className="px-3 py-1.5 text-right">Cant.</th><th className="px-3 py-1.5 text-right">Total</th></tr>
              </thead>
              <tbody>
                {topProducts.map((p, i) => (
                  <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-1.5">{p.name}</td>
                    <td className="px-3 py-1.5 text-right">{p.qty}</td>
                    <td className="px-3 py-1.5 text-right font-semibold">{money(p.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold">Clientes más rentables</div>
          {topCustomers.length === 0 ? <EmptyState icon={BarChart3} title="Sin datos" /> : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr><th className="px-3 py-1.5">Cliente</th><th className="px-3 py-1.5 text-right">Compras</th><th className="px-3 py-1.5 text-right">Total</th></tr>
              </thead>
              <tbody>
                {topCustomers.map((c, i) => (
                  <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-1.5">{c.name}</td>
                    <td className="px-3 py-1.5 text-right">{c.count}</td>
                    <td className="px-3 py-1.5 text-right font-semibold">{money(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold">Rendimiento por vendedor</div>
        {sellerPerf.length === 0 ? <EmptyState icon={BarChart3} title="Sin datos" /> : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 text-left">
              <tr><th className="px-3 py-1.5">Vendedor</th><th className="px-3 py-1.5 text-right">Ventas</th><th className="px-3 py-1.5 text-right">Total</th><th className="px-3 py-1.5 text-right">Promedio</th></tr>
            </thead>
            <tbody>
              {sellerPerf.map((s, i) => (
                <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="px-3 py-1.5">{s.username}</td>
                  <td className="px-3 py-1.5 text-right">{s.count}</td>
                  <td className="px-3 py-1.5 text-right font-semibold">{money(s.total)}</td>
                  <td className="px-3 py-1.5 text-right text-slate-500">{money(s.total / s.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card>
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold">
          Ventas del período ({sales.length})
        </div>
        {sales.length === 0 ? <EmptyState icon={BarChart3} title="Sin ventas" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Cliente</th>
                  <th className="px-3 py-2">Vendedor</th>
                  <th className="px-3 py-2">Método</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-2 text-xs">{fmtDateTime(s.created_at)}</td>
                    <td className="px-3 py-2">#{s.id}</td>
                    <td className="px-3 py-2">{s.customer_name || "—"}</td>
                    <td className="px-3 py-2">{s.username}</td>
                    <td className="px-3 py-2 capitalize text-xs">{s.payment_method}</td>
                    <td className="px-3 py-2 text-right font-semibold">{money(s.total)}</td>
                    <td className="px-3 py-2">
                      <Badge color={s.status === "completed" ? "green" : "red"}>
                        {s.status === "completed" ? "Completada" : "Anulada"}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setSaleDetail(s)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {isAdminOrOwner && s.status === "completed" && (
                          <Button size="sm" variant="ghost" onClick={() => setToCancel(s)} title="Anular">
                            <X className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Sale detail */}
      <Modal open={!!saleDetail} onClose={() => setSaleDetail(null)}
        title={`Venta #${saleDetail?.id}`} size="md">
        {saleDetail && (() => {
          const items = db.find("sale_items", (i) => i.sale_id === saleDetail.id);
          return (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div>Fecha:</div><div>{fmtDateTime(saleDetail.created_at)}</div>
                <div>Vendedor:</div><div>{saleDetail.username}</div>
                <div>Cliente:</div><div>{saleDetail.customer_name || "—"}</div>
                <div>Método:</div><div className="capitalize">{saleDetail.payment_method}</div>
                <div>Estado:</div><div>
                  <Badge color={saleDetail.status === "completed" ? "green" : "red"}>
                    {saleDetail.status}
                  </Badge>
                </div>
              </div>
              {saleDetail.cancel_reason && (
                <div className="p-2 bg-rose-50 dark:bg-rose-950/30 rounded text-xs">
                  <strong>Motivo anulación:</strong> {saleDetail.cancel_reason}
                </div>
              )}
              <table className="w-full text-xs border-t border-slate-200 dark:border-slate-700 pt-2">
                <thead>
                  <tr className="text-left">
                    <th className="py-1">Producto</th>
                    <th className="py-1 text-right">Cant.</th>
                    <th className="py-1 text-right">Precio</th>
                    <th className="py-1 text-right">Subt.</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-1">{i.product_name}</td>
                      <td className="py-1 text-right">{i.qty}</td>
                      <td className="py-1 text-right">{money(i.price)}</td>
                      <td className="py-1 text-right">{money(i.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1 text-right pt-2 border-t border-slate-200 dark:border-slate-700">
                <div>Subtotal: {money(saleDetail.subtotal)}</div>
                {saleDetail.total_discount > 0 && <div className="text-emerald-600">Descuento: -{money(saleDetail.total_discount)}</div>}
                <div className="font-bold text-lg">Total: {money(saleDetail.total)}</div>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Cancel modal */}
      <Modal open={!!toCancel} onClose={() => { setToCancel(null); setCancelReason(""); }}
        title={`Anular venta #${toCancel?.id}`} size="sm">
        <div className="space-y-3">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Se revertirá el stock y se registrará el movimiento en caja.
          </div>
          <div>
            <Label>Motivo *</Label>
            <Textarea rows={3} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} autoFocus />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => { setToCancel(null); setCancelReason(""); }}>Cancelar</Button>
            <Button variant="danger" className="flex-1" onClick={cancelSale}>Anular venta</Button>
          </div>
        </div>
      </Modal>


    </div>
  );
}
