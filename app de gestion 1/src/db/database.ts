// Lightweight relational database with localStorage persistence.
// Provides tables, autoincrement ids, indexed lookups, and JSON-safe rows.

type Row = Record<string, any>;

const DB_KEY = "gestionpro_db_v1";

interface DBData {
  tables: Record<string, Row[]>;
  sequences: Record<string, number>;
}

const DEFAULT_TABLES = [
  "users",
  "audit_log",
  "settings",
  "product_categories",
  "expense_categories",
  "suppliers",
  "products",
  "price_history",
  "stock_adjustments",
  "supplier_purchases",
  "customers",
  "sales",
  "sale_items",
  "cash_sessions",
  "cash_movements",
  "expenses",
  "alerts_seen",
  "backups",
];

function load(): DBData {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const initial: DBData = { tables: {}, sequences: {} };
      DEFAULT_TABLES.forEach((t) => {
        initial.tables[t] = [];
        initial.sequences[t] = 0;
      });
      return initial;
    }
    const parsed = JSON.parse(raw) as DBData;
    DEFAULT_TABLES.forEach((t) => {
      if (!parsed.tables[t]) parsed.tables[t] = [];
      if (parsed.sequences[t] == null) parsed.sequences[t] = 0;
    });
    return parsed;
  } catch (e) {
    console.error("DB load error", e);
    const initial: DBData = { tables: {}, sequences: {} };
    DEFAULT_TABLES.forEach((t) => {
      initial.tables[t] = [];
      initial.sequences[t] = 0;
    });
    return initial;
  }
}

let data: DBData = load();
let saveTimer: any = null;

function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(data));
    } catch (e) {
      console.error("DB save error", e);
    }
  }, 50);
}

function persistNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  localStorage.setItem(DB_KEY, JSON.stringify(data));
}

export const db = {
  insert<T extends Row>(table: string, row: T): T & { id: number } {
    if (!data.tables[table]) data.tables[table] = [];
    if (data.sequences[table] == null) data.sequences[table] = 0;
    const id = ++data.sequences[table];
    const newRow = { ...row, id } as T & { id: number };
    data.tables[table].push(newRow);
    persist();
    return newRow;
  },

  update(table: string, id: number, patch: Row): boolean {
    const rows = data.tables[table];
    if (!rows) return false;
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    rows[idx] = { ...rows[idx], ...patch, id };
    persist();
    return true;
  },

  delete(table: string, id: number): boolean {
    const rows = data.tables[table];
    if (!rows) return false;
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    rows.splice(idx, 1);
    persist();
    return true;
  },

  find(table: string, predicate?: (row: any) => boolean): any[] {
    const rows = data.tables[table] || [];
    if (!predicate) return [...rows];
    return rows.filter(predicate);
  },

  findOne(table: string, predicate: (row: any) => boolean): any | undefined {
    const rows = data.tables[table] || [];
    return rows.find(predicate);
  },

  findById(table: string, id: number): any | undefined {
    return (data.tables[table] || []).find((r) => r.id === id);
  },

  count(table: string, predicate?: (row: any) => boolean): number {
    const rows = data.tables[table] || [];
    if (!predicate) return rows.length;
    return rows.filter(predicate).length;
  },

  all(table: string): any[] {
    return [...(data.tables[table] || [])];
  },

  exportAll(): string {
    persistNow();
    return JSON.stringify(data);
  },

  importAll(json: string) {
    const parsed = JSON.parse(json) as DBData;
    if (!parsed.tables || !parsed.sequences) throw new Error("Backup inválido");
    data = parsed;
    DEFAULT_TABLES.forEach((t) => {
      if (!data.tables[t]) data.tables[t] = [];
      if (data.sequences[t] == null) data.sequences[t] = 0;
    });
    persistNow();
  },

  reset() {
    data = { tables: {}, sequences: {} };
    DEFAULT_TABLES.forEach((t) => {
      data.tables[t] = [];
      data.sequences[t] = 0;
    });
    persistNow();
  },
};

// Audit helper
export function audit(userId: number | null, username: string, action: string, detail: string) {
  db.insert("audit_log", {
    user_id: userId,
    username,
    action,
    detail,
    created_at: new Date().toISOString(),
  });
}
