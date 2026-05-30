import { useMemo, useState } from "react";
import { Search, Plus, Minus, Trash2, User, X, CreditCard, Printer, Tag } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, getConfig } from "@/utils/format";
import { PageHeader, Button, Input, Modal, Badge, EmptyState, Label, Select } from "@/components/ui";
import toast from "react-hot-toast";
import { generateReceiptPDF } from "@/utils/pdf";

interface CartItem {
  product_id: number;
  name: string;
  code: string;
  price: number;
  qty: number;
  stock: number;
}

export default function POS() {
  const user = useSession((s) => s.user)!;
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountPct, setDiscountPct] = useState(0);
  const [payment, setPayment] = useState<"efectivo" | "tarjeta" | "transferencia">("efectivo");
  const [showCustomer, setShowCustomer] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [refresh, setRefresh] = useState(0);

  const cfg = getConfig();

  const products = useMemo(() => {
    const all = db.find("products", (p) => p.active);
    if (!search.trim()) return all.slice(0, 30);
    const q = search.toLowerCase();
    return all.filter((p) =>
      p.name.toLowerCase().includes(q) || (p.code || "").toLowerCase().includes(q)
    ).slice(0, 30);
  }, [search, refresh, cart]);

  const customer = customerId ? db.findById("customers", customerId) : null;
  const customers = useMemo(() => {
    const all = db.all("customers");
    if (!customerSearch.trim()) return all;
    const q = customerSearch.toLowerCase();
    return all.filter((c) => c.name.toLowerCase().includes(q) || (c.phone || "").includes(q));
  }, [customerSearch, refresh]);

  const autoDiscountPct = useMemo(() => {
    if (!customer) return 0;
    if (customer.category === "vip") return cfg.discount_vip || 0;
    if (customer.category === "frecuente") return cfg.discount_frecuente || 0;
    return cfg.discount_normal || 0;
  }, [customer, cfg]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const autoDisc = subtotal * (autoDiscountPct / 100);
    const pctDisc = subtotal * (discountPct / 100);
    const totalDiscounts = autoDisc + pctDisc + (discountAmount || 0);
    const total = Math.max(0, subtotal - totalDiscounts);
    return { subtotal, autoDisc, pctDisc, fixedDisc: discountAmount || 0, totalDiscounts, total };
  }, [cart, autoDiscountPct, discountPct, discountAmount]);

  const addProduct = (p: any) => {
    if (p.stock <= 0) {
      toast.error("Sin stock disponible");
      return;
    }
    const existing = cart.find((c) => c.product_id === p.id);
    if (existing) {
      if (existing.qty + 1 > p.stock) {
        toast.error("No hay más stock disponible");
        return;
      }
      setCart(cart.map((c) => c.product_id === p.id ? { ...c, qty: c.qty + 1 } : c));
    } else {
      setCart([...cart, {
        product_id: p.id, name: p.name, code: p.code,
        price: p.sale_price, qty: 1, stock: p.stock
      }]);
    }
  };

  const updateQty = (id: number, qty: number) => {
    if (qty <= 0) {
      setCart(cart.filter((c) => c.product_id !== id));
      return;
    }
    const item = cart.find((c) => c.product_id === id);
    if (item && qty > item.stock) {
      toast.error("Excede stock disponible");
      return;
    }
    setCart(cart.map((c) => c.product_id === id ? { ...c, qty } : c));
  };

  const clearAll = () => {
    setCart([]);
    setCustomerId(null);
    setDiscountAmount(0);
    setDiscountPct(0);
  };

  const confirmSale = () => {
    if (cart.length === 0) {
      toast.error("El carrito está vacío");
      return;
    }

    // Re-validate stock
    for (const item of cart) {
      const prod = db.findById("products", item.product_id);
      if (!prod || prod.stock < item.qty) {
        toast.error(`Stock insuficiente para ${item.name}`);
        return;
      }
    }

    const now = new Date().toISOString();
    const sale = db.insert("sales", {
      user_id: user.id,
      username: user.username,
      customer_id: customerId,
      customer_name: customer ? customer.name : null,
      subtotal: totals.subtotal,
      auto_discount: totals.autoDisc,
      pct_discount: totals.pctDisc,
      fixed_discount: totals.fixedDisc,
      total_discount: totals.totalDiscounts,
      total: totals.total,
      payment_method: payment,
      status: "completed",
      created_at: now,
      cancelled_at: null,
      cancel_reason: null,
    });

    cart.forEach((item) => {
      db.insert("sale_items", {
        sale_id: sale.id,
        product_id: item.product_id,
        product_name: item.name,
        code: item.code,
        price: item.price,
        qty: item.qty,
        subtotal: item.price * item.qty,
      });
      const prod = db.findById("products", item.product_id);
      db.update("products", item.product_id, { stock: prod.stock - item.qty });
    });

    // Register in cash session if open and payment is efectivo (or any)
    const openSession = db.findOne("cash_sessions", (s) => s.status === "open");
    if (openSession) {
      db.insert("cash_movements", {
        session_id: openSession.id,
        type: "venta",
        method: payment,
        amount: totals.total,
        description: `Venta #${sale.id}`,
        sale_id: sale.id,
        user_id: user.id,
        created_at: now,
      });
    }

    audit(user.id, user.username, "VENTA", `Venta #${sale.id} por ${money(totals.total)} (${payment})`);
    toast.success("Venta registrada");

    // Print receipt
    try {
      generateReceiptPDF(sale.id);
    } catch (e) {
      console.error(e);
    }

    clearAll();
    setShowCheckout(false);
    setRefresh((r) => r + 1);
  };

  return (
    <div className="h-full flex flex-col lg:flex-row">
      {/* Products panel */}
      <div className="flex-1 p-4 overflow-y-auto border-r border-slate-200 dark:border-slate-800">
        <PageHeader title="Punto de Venta" subtitle="Buscá y agregá productos al carrito" />

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o código…"
            className="w-full pl-10 pr-3 py-2.5 border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            autoFocus
          />
        </div>

        {products.length === 0 ? (
          <EmptyState icon={Search} title="No hay productos" detail="Cargá productos desde el módulo Stock" />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {products.map((p) => (
              <button
                key={p.id}
                onClick={() => addProduct(p)}
                disabled={p.stock <= 0}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-left hover:border-indigo-400 hover:shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="text-xs text-slate-500 truncate">{p.code || "Sin código"}</div>
                <div className="font-semibold text-sm line-clamp-2 mt-0.5 mb-2 min-h-[2.5rem]">{p.name}</div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-600">{money(p.sale_price)}</span>
                  <Badge color={p.stock <= 0 ? "red" : p.stock <= p.min_stock ? "amber" : "green"}>
                    {p.stock}
                  </Badge>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cart panel */}
      <div className="lg:w-96 flex flex-col bg-white dark:bg-slate-900">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div className="font-semibold">Carrito ({cart.length})</div>
            {cart.length > 0 && (
              <button onClick={clearAll} className="text-xs text-rose-600 hover:underline">
                Vaciar
              </button>
            )}
          </div>

          {/* Customer */}
          <button
            onClick={() => setShowCustomer(true)}
            className="w-full flex items-center gap-2 p-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-sm"
          >
            <User className="h-4 w-4 text-slate-400" />
            {customer ? (
              <>
                <span className="font-medium flex-1 text-left truncate">{customer.name}</span>
                <Badge color={customer.category === "vip" ? "violet" : customer.category === "frecuente" ? "blue" : "slate"}>
                  {customer.category.toUpperCase()}
                </Badge>
                <X
                  className="h-3.5 w-3.5 hover:text-rose-600"
                  onClick={(e) => { e.stopPropagation(); setCustomerId(null); }}
                />
              </>
            ) : (
              <span className="text-slate-500">Asociar cliente (opcional)</span>
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {cart.length === 0 ? (
            <EmptyState icon={Tag} title="Carrito vacío" detail="Tocá productos para agregar" />
          ) : (
            <div className="space-y-2">
              {cart.map((item) => (
                <div key={item.product_id} className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{item.name}</div>
                      <div className="text-xs text-slate-500">{money(item.price)} c/u</div>
                    </div>
                    <button onClick={() => updateQty(item.product_id, 0)} className="text-rose-500 hover:text-rose-700">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateQty(item.product_id, item.qty - 1)}
                        className="h-7 w-7 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        value={item.qty}
                        onChange={(e) => updateQty(item.product_id, parseInt(e.target.value) || 0)}
                        className="w-12 text-center text-sm h-7 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 rounded"
                      />
                      <button
                        onClick={() => updateQty(item.product_id, item.qty + 1)}
                        className="h-7 w-7 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="font-semibold text-sm">{money(item.price * item.qty)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Desc. $</Label>
              <Input
                type="number"
                min={0}
                value={discountAmount || ""}
                onChange={(e) => setDiscountAmount(parseFloat(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
            <div>
              <Label>Desc. %</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={discountPct || ""}
                onChange={(e) => setDiscountPct(parseFloat(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
          </div>

          <div className="text-sm space-y-1">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span>{money(totals.subtotal)}</span>
            </div>
            {autoDiscountPct > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Desc. {customer?.category} ({autoDiscountPct}%)</span>
                <span>-{money(totals.autoDisc)}</span>
              </div>
            )}
            {totals.pctDisc > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Desc. {discountPct}%</span>
                <span>-{money(totals.pctDisc)}</span>
              </div>
            )}
            {totals.fixedDisc > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Desc. fijo</span>
                <span>-{money(totals.fixedDisc)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>TOTAL</span>
              <span className="text-indigo-600">{money(totals.total)}</span>
            </div>
          </div>

          <Button
            variant="success"
            size="lg"
            className="w-full"
            disabled={cart.length === 0}
            onClick={() => setShowCheckout(true)}
          >
            <CreditCard className="h-4 w-4" />
            Cobrar {money(totals.total)}
          </Button>
        </div>
      </div>

      {/* Customer modal */}
      <Modal open={showCustomer} onClose={() => setShowCustomer(false)} title="Asociar cliente" size="md">
        <Input
          placeholder="Buscar por nombre o teléfono…"
          value={customerSearch}
          onChange={(e) => setCustomerSearch(e.target.value)}
          autoFocus
        />
        <div className="mt-3 max-h-80 overflow-y-auto">
          {customers.length === 0 ? (
            <div className="text-sm text-slate-500 text-center py-6">No hay clientes registrados</div>
          ) : (
            customers.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setCustomerId(c.id);
                  setShowCustomer(false);
                  setCustomerSearch("");
                }}
                className="w-full text-left p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between"
              >
                <div>
                  <div className="font-medium text-sm">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.phone || "Sin teléfono"}</div>
                </div>
                <Badge color={c.category === "vip" ? "violet" : c.category === "frecuente" ? "blue" : "slate"}>
                  {c.category.toUpperCase()}
                </Badge>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Checkout modal */}
      <Modal open={showCheckout} onClose={() => setShowCheckout(false)} title="Confirmar venta" size="sm">
        <div className="space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-4 text-center">
            <div className="text-xs text-slate-500">Total a cobrar</div>
            <div className="text-3xl font-bold text-indigo-600 mt-1">{money(totals.total)}</div>
            <div className="text-xs text-slate-500 mt-1">{cart.length} producto(s)</div>
          </div>

          <div>
            <Label>Método de pago</Label>
            <Select value={payment} onChange={(e) => setPayment(e.target.value as any)}>
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowCheckout(false)}>
              Cancelar
            </Button>
            <Button variant="success" className="flex-1" onClick={confirmSale}>
              <Printer className="h-4 w-4" />
              Confirmar
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
