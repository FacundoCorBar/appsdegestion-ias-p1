import { type DBData, type CashRegister, type Product } from "./db";
import { isToday } from "./format";

export function getOpenRegister(d: DBData): CashRegister | undefined {
  return d.cashRegisters.find((c) => c.status === "abierta");
}

export function expectedCash(reg: CashRegister): number {
  let total = reg.openAmount;
  for (const m of reg.movements) {
    if (m.method !== "efectivo" && m.type === "venta") continue;
    if (m.method !== "efectivo") continue;
    if (m.type === "ingreso" || m.type === "venta") total += m.amount;
    if (m.type === "egreso") total -= m.amount;
  }
  return total;
}

export function lowStock(d: DBData): Product[] {
  return d.products.filter((p) => p.stock <= p.minStock);
}
export function outOfStock(d: DBData): Product[] {
  return d.products.filter((p) => p.stock <= 0);
}

export interface Alert {
  id: string;
  type: "stock" | "caja" | "gasto" | "backup";
  text: string;
  severity: "red" | "amber" | "blue";
}

export function getAlerts(d: DBData): Alert[] {
  const alerts: Alert[] = [];
  const out = outOfStock(d);
  const low = lowStock(d).filter((p) => p.stock > 0);
  out.forEach((p) => alerts.push({ id: "out-" + p.id, type: "stock", text: `Sin stock: ${p.name}`, severity: "red" }));
  low.forEach((p) => alerts.push({ id: "low-" + p.id, type: "stock", text: `Stock bajo: ${p.name} (${p.stock}/${p.minStock})`, severity: "amber" }));

  // caja del día anterior sin cerrar
  const open = getOpenRegister(d);
  if (open && !isToday(open.openDate)) {
    alerts.push({ id: "caja-" + open.id, type: "caja", text: "Hay una caja de un día anterior sin cerrar", severity: "red" });
  }
  // gastos sin categorizar
  const uncategorized = d.expenses.filter((e) => !e.categoryId);
  if (uncategorized.length) {
    alerts.push({ id: "gasto-uncat", type: "gasto", text: `${uncategorized.length} gasto(s) sin categorizar`, severity: "amber" });
  }
  // backup +48hs
  const last = d.settings.lastBackup;
  const stale = !last || Date.now() - new Date(last).getTime() > 48 * 3600 * 1000;
  if (stale) alerts.push({ id: "backup", type: "backup", text: "El último backup tiene más de 48hs (o no existe)", severity: "blue" });

  return alerts.filter((a) => !d.viewedAlerts.includes(a.id));
}
