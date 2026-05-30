import { db } from "@/db/database";

export interface Alert {
  key: string;
  title: string;
  detail: string;
  level: "info" | "warn" | "danger";
}

export function getAlerts(): Alert[] {
  const alerts: Alert[] = [];

  // Low stock
  const lowStock = db.find("products", (p) => p.active && p.stock <= p.min_stock);
  if (lowStock.length > 0) {
    alerts.push({
      key: "low_stock",
      title: `${lowStock.length} producto(s) con stock bajo`,
      detail: lowStock.slice(0, 3).map((p) => p.name).join(", ") + (lowStock.length > 3 ? "…" : ""),
      level: "warn",
    });
  }

  // No stock
  const noStock = db.find("products", (p) => p.active && p.stock <= 0);
  if (noStock.length > 0) {
    alerts.push({
      key: "no_stock",
      title: `${noStock.length} producto(s) sin stock`,
      detail: noStock.slice(0, 3).map((p) => p.name).join(", ") + (noStock.length > 3 ? "…" : ""),
      level: "danger",
    });
  }

  // Yesterday cash open
  const today = new Date().toISOString().split("T")[0];
  const openSessions = db.find("cash_sessions", (s) => s.status === "open");
  const oldOpen = openSessions.find((s) => !s.opened_at.startsWith(today));
  if (oldOpen) {
    alerts.push({
      key: "old_cash",
      title: "Caja de día anterior sin cerrar",
      detail: `Abierta el ${new Date(oldOpen.opened_at).toLocaleDateString("es-AR")}`,
      level: "danger",
    });
  }

  // Uncategorized expenses
  const uncategorized = db.count("expenses", (e) => !e.category_id);
  if (uncategorized > 0) {
    alerts.push({
      key: "uncategorized",
      title: `${uncategorized} gasto(s) sin categorizar`,
      detail: "Asigná una categoría desde Finanzas",
      level: "info",
    });
  }

  // Backup > 48h
  const backups = db.all("backups").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const lastBackup = backups[0];
  if (!lastBackup) {
    alerts.push({
      key: "no_backup",
      title: "Sin backup registrado",
      detail: "Realizá un backup desde Configuración",
      level: "warn",
    });
  } else {
    const hours = (Date.now() - new Date(lastBackup.created_at).getTime()) / 36e5;
    if (hours > 48) {
      alerts.push({
        key: "old_backup",
        title: "Último backup hace más de 48hs",
        detail: `Hace ${Math.floor(hours)}hs`,
        level: "warn",
      });
    }
  }

  return alerts;
}
