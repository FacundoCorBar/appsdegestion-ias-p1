import { db } from "@/db/database";

export function getConfig() {
  return db.findOne("settings", (r) => r.key === "config") || {
    currency: "$",
    decimals: 2,
  };
}

export function money(n: number) {
  const cfg = getConfig();
  const decimals = cfg.decimals ?? 2;
  const value = Number.isFinite(n) ? n : 0;
  return `${cfg.currency || "$"}${value.toLocaleString("es-AR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function fmtDate(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-AR");
}

export function fmtDateTime(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-AR");
}

export function todayISO() {
  return new Date().toISOString().split("T")[0];
}

export function isSameDay(iso: string, day: string) {
  return iso.startsWith(day);
}
