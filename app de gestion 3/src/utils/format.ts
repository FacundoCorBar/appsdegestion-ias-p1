/**
 * Utilidades de validación y formato numérico.
 * Garantiza que los campos numéricos acepten solo números válidos.
 */

// Acepta dígitos, un único punto decimal y signo negativo opcional
export function sanitizeNumeric(value: string, opts?: { allowDecimal?: boolean; allowNegative?: boolean }): string {
  const allowDecimal = opts?.allowDecimal ?? true;
  const allowNegative = opts?.allowNegative ?? false;

  let v = value.trim();
  if (v === "" || v === "-") return allowNegative && v === "-" ? "-" : "";

  // Quita todo lo que no sea dígito, punto o signo menos
  v = v.replace(/[^\d.\-]/g, "");

  // Solo un signo menos al principio
  if (allowNegative) {
    const hasMinus = v.startsWith("-");
    v = (hasMinus ? "-" : "") + v.replace(/-/g, "");
  } else {
    v = v.replace(/-/g, "");
  }

  // Solo un punto decimal
  if (allowDecimal) {
    const parts = v.split(".");
    if (parts.length > 2) {
      v = parts[0] + "." + parts.slice(1).join("");
    }
  } else {
    v = v.split(".")[0];
  }

  return v;
}

export function parseNumber(value: string): number {
  if (value === "" || value === "-" || value === ".") return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function isIntegerString(value: string): boolean {
  return /^-?\d+$/.test(value.trim());
}

export function isDecimalString(value: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(value.trim());
}

export function formatMoney(n: number, symbol = "$"): string {
  if (!Number.isFinite(n)) n = 0;
  return `${symbol}${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
