import { useMemo, useState } from "react";
import { Minus, Plus, Search, ShoppingCart, Trash2, User as UserIcon } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatMoney } from "../utils/format";
import { NumericInput } from "../components/NumericInput";
import type { Product, SaleItem } from "../types";

export default function POS() {
  const { products, customers, settings, currentUser, addSale, decrementStock } = useApp();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"efectivo" | "tarjeta" | "transferencia">("efectivo");
  const [lastSaleMsg, setLastSaleMsg] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, search]);

  const subtotal = cart.reduce((s, i) => s + i.subtotal, 0);
  const discountN = Math.max(0, Number(discount) || 0);
  const taxable = Math.max(0, subtotal - discountN);
  const tax = taxable * ((settings.taxRate || 0) / 100);
  const total = taxable + tax;

  const addToCart = (p: Product) => {
    if (p.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === p.id);
      if (existing) {
        if (existing.quantity + 1 > p.stock) return prev;
        return prev.map((i) =>
          i.productId === p.id
            ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          code: p.code,
          name: p.name,
          quantity: 1,
          price: p.price,
          subtotal: p.price,
        },
      ];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const prod = products.find((p) => p.id === productId);
          const maxStock = prod?.stock ?? 0;
          const newQty = Math.min(maxStock, Math.max(0, i.quantity + delta));
          return { ...i, quantity: newQty, subtotal: newQty * i.price };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const setQty = (productId: string, raw: string) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const prod = products.find((p) => p.id === productId);
          const maxStock = prod?.stock ?? 0;
          const newQty = Math.min(maxStock, Math.max(0, Math.floor(Number(raw) || 0)));
          return { ...i, quantity: newQty, subtotal: newQty * i.price };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const confirmSale = () => {
    if (cart.length === 0) return;
    const customer = customers.find((c) => c.id === customerId);

    // Registra la venta
    addSale({
      customerId: customerId,
      customerName: customer?.name || "Consumidor Final",
      items: cart,
      subtotal,
      discount: discountN,
      tax,
      total,
      paymentMethod,
    });

    // IMPORTANTE: actualiza el stock INMEDIATAMENTE (sin cambiar pestaña)
    decrementStock(cart.map((i) => ({ productId: i.productId, quantity: i.quantity })));

    setLastSaleMsg(`Venta registrada por ${formatMoney(total, settings.currencySymbol)}`);
    setTimeout(() => setLastSaleMsg(null), 4000);

    // Resetea el carrito
    setCart([]);
    setDiscount("0");
    setCustomerId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Punto de venta</h1>
        <p className="text-sm text-slate-500">Vende rápidamente y el stock se actualiza en tiempo real</p>
      </div>

      {lastSaleMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
          ✓ {lastSaleMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Productos */}
        <div className="lg:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, código o categoría..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filteredProducts.length === 0 && (
                <p className="col-span-full py-8 text-center text-sm text-slate-400">Sin resultados</p>
              )}
              {filteredProducts.map((p) => {
                const disabled = p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    disabled={disabled}
                    className={`flex flex-col rounded-lg border p-3 text-left transition ${
                      disabled
                        ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-60"
                        : "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm"
                    }`}
                  >
                    <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                    <p className="truncate text-xs text-slate-500">{p.code} · {p.category}</p>
                    <div className="mt-2 flex items-end justify-between">
                      <span className="text-sm font-bold text-indigo-600">{formatMoney(p.price, settings.currencySymbol)}</span>
                      <span className={`text-xs font-medium ${p.stock <= p.minStock ? "text-amber-600" : "text-slate-500"}`}>
                        Stock: {p.stock}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Carrito */}
        <div className="lg:col-span-2">
          <div className="sticky top-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-slate-900">Venta actual</h2>
              <span className="ml-auto rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                {cart.length}
              </span>
            </div>

            {/* Cliente */}
            <div className="mb-4">
              <label className="mb-1 block text-xs font-medium text-slate-600">Cliente</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <UserIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <select
                    value={customerId ?? ""}
                    onChange={(e) => setCustomerId(e.target.value || null)}
                    className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-10 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Consumidor Final</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="mb-4 max-h-72 space-y-2 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">Agrega productos al carrito</p>
              ) : (
                cart.map((i) => {
                  const prod = products.find((p) => p.id === i.productId);
                  return (
                    <div key={i.productId} className="flex items-center gap-2 rounded-lg border border-slate-100 p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{i.name}</p>
                        <p className="text-xs text-slate-500">{formatMoney(i.price, settings.currencySymbol)} c/u</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateQty(i.productId, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <NumericInput
                          integerOnly
                          value={String(i.quantity)}
                          onChange={(v) => setQty(i.productId, v)}
                          className="h-7 w-14 px-1 text-center text-sm"
                        />
                        <button
                          onClick={() => updateQty(i.productId, 1)}
                          disabled={prod ? i.quantity >= prod.stock : false}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => removeItem(i.productId)}
                          className="ml-1 flex h-7 w-7 items-center justify-center rounded-md text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="w-20 text-right text-sm font-semibold text-slate-900">
                        {formatMoney(i.subtotal, settings.currencySymbol)}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Totales */}
            <div className="space-y-2 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatMoney(subtotal, settings.currencySymbol)}</span>
              </div>
              <div className="flex items-center justify-between">
                <label className="text-slate-600">Descuento</label>
                <div className="w-28">
                  <NumericInput
                    allowDecimal
                    value={discount}
                    onChange={setDiscount}
                    placeholder="0"
                    className="text-right"
                  />
                </div>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>IVA ({settings.taxRate}%)</span>
                <span>{formatMoney(tax, settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
                <span>TOTAL</span>
                <span>{formatMoney(total, settings.currencySymbol)}</span>
              </div>
            </div>

            {/* Método de pago */}
            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-slate-600">Método de pago</label>
              <div className="grid grid-cols-3 gap-2">
                {(["efectivo", "tarjeta", "transferencia"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPaymentMethod(m)}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium capitalize transition ${
                      paymentMethod === m
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={confirmSale}
              disabled={cart.length === 0}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:text-slate-500"
            >
              Confirmar venta ({formatMoney(total, settings.currencySymbol)})
            </button>
            {currentUser && (
              <p className="mt-2 text-center text-xs text-slate-400">Atiende: {currentUser.name}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
