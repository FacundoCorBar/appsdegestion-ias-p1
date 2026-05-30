import { useMemo, useState } from "react";
import { Search, Plus, Minus, Trash2, ShoppingCart, X, Printer, FileDown, UserPlus, CheckCircle2 } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type SaleItem, type PaymentMethod, type Sale } from "../lib/db";
import { money, fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Input, Modal, Badge } from "../components/ui";
import { getOpenRegister } from "../lib/selectors";
import { exportPDF } from "../lib/export";
import { cn } from "../utils/cn";

export default function POS() {
  const data = useDB();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [clientId, setClientId] = useState<string>("");
  const [clientSearch, setClientSearch] = useState("");
  const [discPct, setDiscPct] = useState(0);
  const [discFixed, setDiscFixed] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>("efectivo");
  const [lastSale, setLastSale] = useState<Sale | null>(null);

  const products = useMemo(() => {
    const q = query.toLowerCase().trim();
    return data.products.filter((p) => !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q));
  }, [data.products, query]);

  const client = data.clients.find((c) => c.id === clientId) || null;
  const catPct = client ? data.settings.autoDiscounts[client.category] : 0;

  const subtotal = cart.reduce((a, i) => a + i.price * i.qty, 0);
  const totalPct = catPct + discPct;
  const pctAmount = subtotal * (totalPct / 100);
  const total = Math.max(0, subtotal - pctAmount - discFixed);

  const addToCart = (pid: string) => {
    const p = data.products.find((x) => x.id === pid);
    if (!p) return;
    const existing = cart.find((i) => i.productId === pid);
    const inCart = existing?.qty ?? 0;
    if (inCart + 1 > p.stock) { alert(`Sin stock suficiente de ${p.name} (disponible: ${p.stock})`); return; }
    if (existing) setCart(cart.map((i) => (i.productId === pid ? { ...i, qty: i.qty + 1 } : i)));
    else setCart([...cart, { productId: p.id, name: p.name, code: p.code, qty: 1, price: p.price }]);
  };

  const setQty = (pid: string, qty: number) => {
    const p = data.products.find((x) => x.id === pid);
    if (!p) return;
    if (qty <= 0) { setCart(cart.filter((i) => i.productId !== pid)); return; }
    if (qty > p.stock) { alert(`Stock máximo: ${p.stock}`); qty = p.stock; }
    setCart(cart.map((i) => (i.productId === pid ? { ...i, qty } : i)));
  };

  const clearAll = () => { setCart([]); setClientId(""); setDiscPct(0); setDiscFixed(0); setMethod("efectivo"); };

  const confirmSale = () => {
    if (cart.length === 0) return;
    const sale: Sale = {
      id: uid(),
      items: cart,
      clientId: clientId || null,
      clientName: client?.name ?? "",
      userId: user!.id,
      userName: user!.name,
      subtotal,
      discountPct: discPct,
      discountFixed: discFixed,
      categoryDiscountPct: catPct,
      total,
      paymentMethod: method,
      date: new Date().toISOString(),
      status: "completada",
      cancelReason: "",
    };
    db.update((d) => {
      d.sales.unshift(sale);
      for (const item of cart) {
        const prod = d.products.find((p) => p.id === item.productId);
        if (prod) prod.stock -= item.qty;
      }
      const reg = d.cashRegisters.find((c) => c.status === "abierta");
      if (reg) {
        reg.movements.push({
          id: uid(), type: "venta", amount: total, method, reason: `Venta #${sale.id.slice(0, 6)}`,
          date: sale.date, userId: user!.id, userName: user!.name,
        });
      }
    });
    logAction(user!.id, user!.name, "Venta", `Venta ${money(total)} (${method})${client ? " - " + client.name : ""}`);
    setLastSale(sale);
    clearAll();
  };

  const filteredClients = data.clients.filter((c) => c.name.toLowerCase().includes(clientSearch.toLowerCase()));
  const reg = getOpenRegister(data);

  return (
    <div>
      <PageHeader title="Punto de Venta" subtitle="Cargá productos, aplicá descuentos y cobrá" icon={<ShoppingCart size={22} />} />
      {!reg && (
        <Card className="mb-4 border-amber-200 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          ⚠️ No hay caja abierta. Las ventas se registrarán pero no impactarán en el arqueo hasta abrir una caja.
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Productos */}
        <div className="lg:col-span-3">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-3 text-slate-400" size={18} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar producto por nombre o código..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {products.map((p) => (
              <button
                key={p.id}
                disabled={p.stock <= 0}
                onClick={() => addToCart(p.id)}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:shadow-md disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800"
              >
                <span className="line-clamp-2 text-sm font-semibold text-slate-800 dark:text-slate-100">{p.name}</span>
                <span className="text-xs text-slate-400">{p.code}</span>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{money(p.price)}</span>
                  <Badge color={p.stock <= 0 ? "red" : p.stock <= p.minStock ? "amber" : "green"}>{p.stock}</Badge>
                </div>
              </button>
            ))}
            {products.length === 0 && <p className="col-span-full py-8 text-center text-sm text-slate-400">Sin resultados</p>}
          </div>
        </div>

        {/* Carrito */}
        <div className="lg:col-span-2">
          <Card className="sticky top-0 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
              <h3 className="font-bold text-slate-900 dark:text-white">Carrito ({cart.length})</h3>
              {cart.length > 0 && <button onClick={clearAll} className="text-xs font-semibold text-red-500 hover:underline">Vaciar</button>}
            </div>

            {/* Cliente */}
            <div className="border-b border-slate-200 p-4 dark:border-slate-700">
              {client ? (
                <div className="flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-2 dark:bg-indigo-500/10">
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{client.name}</p>
                    <Badge color={client.category === "vip" ? "violet" : client.category === "frecuente" ? "blue" : "slate"}>
                      {client.category.toUpperCase()} {catPct > 0 && `· ${catPct}% off`}
                    </Badge>
                  </div>
                  <button onClick={() => setClientId("")} className="text-slate-400 hover:text-red-500"><X size={18} /></button>
                </div>
              ) : (
                <div>
                  <div className="relative">
                    <UserPlus className="absolute left-3 top-2.5 text-slate-400" size={16} />
                    <input
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Asociar cliente (opcional)..."
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  {clientSearch && (
                    <div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
                      {filteredClients.map((c) => (
                        <button key={c.id} onClick={() => { setClientId(c.id); setClientSearch(""); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-700">
                          {c.name} <span className="text-xs text-slate-400">· {c.category}</span>
                        </button>
                      ))}
                      {filteredClients.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">Sin coincidencias</p>}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Items */}
            <div className="max-h-64 overflow-y-auto">
              {cart.length === 0 && <p className="py-10 text-center text-sm text-slate-400">Agregá productos al carrito</p>}
              {cart.map((i) => (
                <div key={i.productId} className="flex items-center gap-2 border-b border-slate-100 px-4 py-2 dark:border-slate-700/50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{i.name}</p>
                    <p className="text-xs text-slate-400">{money(i.price)} c/u</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setQty(i.productId, i.qty - 1)} className="rounded bg-slate-100 p-1 dark:bg-slate-700"><Minus size={14} /></button>
                    <input
                      value={i.qty}
                      onChange={(e) => setQty(i.productId, parseInt(e.target.value) || 0)}
                      className="w-10 rounded border border-slate-200 text-center text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                    <button onClick={() => setQty(i.productId, i.qty + 1)} className="rounded bg-slate-100 p-1 dark:bg-slate-700"><Plus size={14} /></button>
                  </div>
                  <span className="w-20 text-right text-sm font-semibold">{money(i.price * i.qty)}</span>
                  <button onClick={() => setQty(i.productId, 0)} className="text-slate-300 hover:text-red-500"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>

            {/* Descuentos + Totales */}
            {cart.length > 0 && (
              <div className="space-y-3 border-t border-slate-200 p-4 dark:border-slate-700">
                <div className="grid grid-cols-2 gap-2">
                  <Input label="Desc. %" type="number" min={0} max={100} value={discPct || ""} onChange={(e) => setDiscPct(Math.min(100, Math.max(0, +e.target.value)))} />
                  <Input label="Desc. fijo $" type="number" min={0} value={discFixed || ""} onChange={(e) => setDiscFixed(Math.max(0, +e.target.value))} />
                </div>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(subtotal)}</span></div>
                  {catPct > 0 && <div className="flex justify-between text-violet-600"><span>Desc. {client?.category} ({catPct}%)</span><span>-{money(subtotal * catPct / 100)}</span></div>}
                  {discPct > 0 && <div className="flex justify-between text-emerald-600"><span>Desc. manual ({discPct}%)</span><span>-{money(subtotal * discPct / 100)}</span></div>}
                  {discFixed > 0 && <div className="flex justify-between text-emerald-600"><span>Desc. fijo</span><span>-{money(discFixed)}</span></div>}
                  <div className="flex justify-between border-t border-slate-200 pt-1 text-lg font-bold text-slate-900 dark:border-slate-600 dark:text-white"><span>Total</span><span>{money(total)}</span></div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["efectivo", "tarjeta", "transferencia"] as PaymentMethod[]).map((m) => (
                    <button key={m} onClick={() => setMethod(m)} className={cn("rounded-lg border py-2 text-xs font-semibold capitalize transition", method === m ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300" : "border-slate-200 text-slate-500 dark:border-slate-600")}>{m}</button>
                  ))}
                </div>
                <Button variant="success" className="w-full py-3 text-base" onClick={confirmSale}>
                  <CheckCircle2 size={20} /> Confirmar venta · {money(total)}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {lastSale && <Receipt sale={lastSale} onClose={() => setLastSale(null)} />}
    </div>
  );
}

function Receipt({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const s = db.get().settings;
  const exportSalePDF = () => {
    exportPDF(
      `Comprobante de venta #${sale.id.slice(0, 6)}`,
      ["Producto", "Cant", "P. Unit", "Subtotal"],
      sale.items.map((i) => [i.name, i.qty, money(i.price), money(i.price * i.qty)]),
      `comprobante-${sale.id.slice(0, 6)}`,
      [
        `Fecha: ${fmtDateTime(sale.date)}  |  Vendedor: ${sale.userName}`,
        sale.clientName ? `Cliente: ${sale.clientName}` : "",
        `Método de pago: ${sale.paymentMethod}  |  TOTAL: ${money(sale.total)}`,
      ].filter(Boolean),
    );
  };
  return (
    <Modal open onClose={onClose} title="Venta realizada con éxito ✅">
      <div id="print-area">
        <div className="mb-4 text-center">
          <h2 className="text-xl font-bold">{s.businessName}</h2>
          <p className="text-xs text-slate-500">Comprobante #{sale.id.slice(0, 6).toUpperCase()}</p>
          <p className="text-xs text-slate-500">{fmtDateTime(sale.date)}</p>
        </div>
        <div className="mb-2 text-xs text-slate-500">
          <p>Vendedor: {sale.userName}</p>
          {sale.clientName && <p>Cliente: {sale.clientName}</p>}
        </div>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-300 text-left text-xs text-slate-400"><th className="py-1">Producto</th><th className="text-center">Cant</th><th className="text-right">Subt.</th></tr></thead>
          <tbody>
            {sale.items.map((i) => (
              <tr key={i.productId} className="border-b border-slate-100 dark:border-slate-700">
                <td className="py-1">{i.name}</td><td className="text-center">{i.qty}</td><td className="text-right">{money(i.price * i.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(sale.subtotal)}</span></div>
          {sale.categoryDiscountPct > 0 && <div className="flex justify-between text-slate-500"><span>Desc. categoría</span><span>{sale.categoryDiscountPct}%</span></div>}
          {sale.discountPct > 0 && <div className="flex justify-between text-slate-500"><span>Desc. %</span><span>{sale.discountPct}%</span></div>}
          {sale.discountFixed > 0 && <div className="flex justify-between text-slate-500"><span>Desc. fijo</span><span>-{money(sale.discountFixed)}</span></div>}
          <div className="flex justify-between text-lg font-bold"><span>TOTAL</span><span>{money(sale.total)}</span></div>
          <p className="text-center text-xs capitalize text-slate-400">Pago: {sale.paymentMethod}</p>
        </div>
        <p className="mt-3 text-center text-xs text-slate-400">{s.ticketFooter}</p>
      </div>
      <div className="mt-5 flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => window.print()}><Printer size={16} /> Imprimir</Button>
        <Button variant="secondary" className="flex-1" onClick={exportSalePDF}><FileDown size={16} /> PDF</Button>
        <Button className="flex-1" onClick={onClose}>Nueva venta</Button>
      </div>
    </Modal>
  );
}
