import bcrypt from "bcryptjs";

/* =========================================================================
   Capa de datos tipo base relacional sobre localStorage (offline-first).
   Arquitectura pensada para reemplazarse por better-sqlite3 en Electron:
   solo cambian las funciones load/save por queries SQL.
   ========================================================================= */

export type Role = "dueño" | "admin" | "vendedor";

export interface User {
  id: string;
  username: string;
  password: string; // hash bcrypt
  name: string;
  role: Role;
  active: boolean;
  lastLogin: string | null;
  createdAt: string;
}

export type ClientCategory = "normal" | "frecuente" | "vip";

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  category: ClientCategory;
  birthday: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  terms: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: "product" | "expense";
}

export interface Product {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  supplierId: string;
  cost: number;
  price: number;
  stock: number;
  minStock: number;
  createdAt: string;
}

export interface PriceChange {
  id: string;
  productId: string;
  oldPrice: number;
  newPrice: number;
  userId: string;
  userName: string;
  date: string;
}

export interface StockAdjustment {
  id: string;
  productId: string;
  qty: number; // positivo o negativo
  reason: string;
  userId: string;
  userName: string;
  date: string;
}

export interface Purchase {
  id: string;
  supplierId: string;
  productId: string;
  qty: number;
  unitPrice: number;
  date: string;
  userId: string;
}

export interface SaleItem {
  productId: string;
  name: string;
  code: string;
  qty: number;
  price: number;
}

export type PaymentMethod = "efectivo" | "tarjeta" | "transferencia";

export interface Sale {
  id: string;
  items: SaleItem[];
  clientId: string | null;
  clientName: string;
  userId: string;
  userName: string;
  subtotal: number;
  discountPct: number;
  discountFixed: number;
  categoryDiscountPct: number;
  total: number;
  paymentMethod: PaymentMethod;
  date: string;
  status: "completada" | "cancelada";
  cancelReason: string;
}

export interface CashMovement {
  id: string;
  type: "ingreso" | "egreso" | "venta";
  amount: number;
  method: PaymentMethod;
  reason: string;
  date: string;
  userId: string;
  userName: string;
}

export interface CashRegister {
  id: string;
  openDate: string;
  openedBy: string;
  openedByName: string;
  openAmount: number;
  closeDate: string | null;
  closedBy: string;
  closedByName: string;
  countedAmount: number;
  expectedAmount: number;
  difference: number;
  notes: string;
  status: "abierta" | "cerrada";
  movements: CashMovement[];
}

export interface Expense {
  id: string;
  categoryId: string;
  description: string;
  amount: number;
  date: string;
  userId: string;
}

export interface AuditEntry {
  id: string;
  date: string;
  userId: string;
  userName: string;
  type: string;
  detail: string;
}

export interface Settings {
  businessName: string;
  logo: string;
  currency: string;
  theme: "light" | "dark";
  backupFolder: string;
  lastBackup: string | null;
  autoDiscounts: { normal: number; frecuente: number; vip: number };
  ticketFooter: string;
}

export interface DBData {
  users: User[];
  clients: Client[];
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
  priceHistory: PriceChange[];
  stockAdjustments: StockAdjustment[];
  purchases: Purchase[];
  sales: Sale[];
  cashRegisters: CashRegister[];
  expenses: Expense[];
  audit: AuditEntry[];
  settings: Settings;
  viewedAlerts: string[];
}

const KEY = "gestor_negocio_db_v1";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function seed(): DBData {
  const now = new Date().toISOString();
  const hash = (p: string) => bcrypt.hashSync(p, 8);
  const catProd: Category[] = [
    { id: "c1", name: "Bebidas", type: "product" },
    { id: "c2", name: "Almacén", type: "product" },
    { id: "c3", name: "Limpieza", type: "product" },
    { id: "c4", name: "Snacks", type: "product" },
  ];
  const catExp: Category[] = [
    { id: "e1", name: "Servicios", type: "expense" },
    { id: "e2", name: "Alquiler", type: "expense" },
    { id: "e3", name: "Sueldos", type: "expense" },
    { id: "e4", name: "Mercadería", type: "expense" },
  ];
  const suppliers: Supplier[] = [
    { id: "s1", name: "Distribuidora Norte", phone: "11-5555-1010", email: "ventas@norte.com", address: "Av. Siempre Viva 100", notes: "", terms: "Pago a 30 días. 5% descuento por volumen.", createdAt: now },
    { id: "s2", name: "Mayorista Sur", phone: "11-5555-2020", email: "pedidos@sur.com", address: "Calle Falsa 742", notes: "", terms: "Pago contado. Entrega 48hs.", createdAt: now },
  ];
  const products: Product[] = [
    { id: "p1", name: "Gaseosa Cola 2.25L", code: "7790001", categoryId: "c1", supplierId: "s1", cost: 800, price: 1500, stock: 40, minStock: 10, createdAt: now },
    { id: "p2", name: "Agua Mineral 1.5L", code: "7790002", categoryId: "c1", supplierId: "s1", cost: 300, price: 700, stock: 8, minStock: 12, createdAt: now },
    { id: "p3", name: "Fideos Spaghetti 500g", code: "7790003", categoryId: "c2", supplierId: "s2", cost: 450, price: 900, stock: 60, minStock: 15, createdAt: now },
    { id: "p4", name: "Arroz Largo Fino 1kg", code: "7790004", categoryId: "c2", supplierId: "s2", cost: 600, price: 1200, stock: 0, minStock: 10, createdAt: now },
    { id: "p5", name: "Lavandina 1L", code: "7790005", categoryId: "c3", supplierId: "s1", cost: 350, price: 750, stock: 25, minStock: 8, createdAt: now },
    { id: "p6", name: "Papas Fritas 120g", code: "7790006", categoryId: "c4", supplierId: "s2", cost: 500, price: 1100, stock: 30, minStock: 10, createdAt: now },
  ];
  const clients: Client[] = [
    { id: "cl1", name: "Juan Pérez", phone: "11-4444-1111", email: "juan@mail.com", address: "Mitre 200", notes: "", category: "vip", birthday: "1985-06-15", createdAt: now },
    { id: "cl2", name: "María Gómez", phone: "11-4444-2222", email: "maria@mail.com", address: "San Martín 50", notes: "", category: "frecuente", birthday: "1990-03-22", createdAt: now },
    { id: "cl3", name: "Carlos López", phone: "11-4444-3333", email: "", address: "", notes: "", category: "normal", birthday: "", createdAt: now },
  ];
  const users: User[] = [
    { id: "u1", username: "dueño", password: hash("admin"), name: "Dueño Principal", role: "dueño", active: true, lastLogin: null, createdAt: now },
    { id: "u2", username: "admin", password: hash("admin"), name: "Administrador", role: "admin", active: true, lastLogin: null, createdAt: now },
    { id: "u3", username: "vendedor", password: hash("admin"), name: "Vendedor Mostrador", role: "vendedor", active: true, lastLogin: null, createdAt: now },
  ];
  const settings: Settings = {
    businessName: "Mi Negocio",
    logo: "",
    currency: "$",
    theme: "light",
    backupFolder: "C:/Backups/MiNegocio",
    lastBackup: null,
    autoDiscounts: { normal: 0, frecuente: 5, vip: 10 },
    ticketFooter: "¡Gracias por su compra!",
  };
  return {
    users,
    clients,
    suppliers,
    categories: [...catProd, ...catExp],
    products,
    priceHistory: [],
    stockAdjustments: [],
    purchases: [],
    sales: [],
    cashRegisters: [],
    expenses: [],
    audit: [],
    settings,
    viewedAlerts: [],
  };
}

function load(): DBData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      const s = seed();
      localStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
    return JSON.parse(raw) as DBData;
  } catch {
    const s = seed();
    localStorage.setItem(KEY, JSON.stringify(s));
    return s;
  }
}

let data: DBData = load();
let version = 0;
const subscribers = new Set<() => void>();

function persist() {
  version++;
  localStorage.setItem(KEY, JSON.stringify(data));
  subscribers.forEach((fn) => fn());
}

export const db = {
  get(): DBData {
    return data;
  },
  subscribe(fn: () => void) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  },
  getVersion() {
    return version;
  },
  update(mutator: (d: DBData) => void) {
    mutator(data);
    persist();
  },
  replaceAll(d: DBData) {
    data = d;
    persist();
  },
  export(): string {
    return JSON.stringify(data, null, 2);
  },
  import(json: string) {
    data = JSON.parse(json);
    persist();
  },
  reset() {
    data = seed();
    persist();
  },
};

/* ---------- helpers de hashing ---------- */
export const hashPassword = (p: string) => bcrypt.hashSync(p, 8);
export const checkPassword = (p: string, hash: string) => bcrypt.compareSync(p, hash);

/* ---------- auditoría ---------- */
export function logAction(userId: string, userName: string, type: string, detail: string) {
  db.update((d) => {
    d.audit.unshift({ id: uid(), date: new Date().toISOString(), userId, userName, type, detail });
    if (d.audit.length > 5000) d.audit.length = 5000;
  });
}
