import { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import type { ReactNode } from "react";
import type { AppSettings, Customer, Product, Sale, User } from "../types";
import { load, save, uid } from "../utils/storage";

interface AuthState {
  userId: string | null;
}

const DEFAULT_SETTINGS: AppSettings = {
  businessName: "Mi Comercio",
  businessAddress: "Av. Siempre Viva 742",
  businessPhone: "",
  businessCUIT: "",
  taxRate: 21,
  currency: "ARS",
  currencySymbol: "$",
  lowStockAlert: true,
  receiptHeader: "Gracias por su compra",
  receiptFooter: "Conserve este ticket",
  theme: "light",
};

const DEFAULT_USERS: User[] = [
  {
    id: "u_admin",
    username: "admin",
    password: "admin",
    name: "Administrador",
    role: "admin",
    active: true,
  },
  {
    id: "u_vend",
    username: "vendedor",
    password: "1234",
    name: "Juan Vendedor",
    role: "vendedor",
    active: true,
  },
];

const DEFAULT_PRODUCTS: Product[] = [
  { id: "p1", code: "P001", name: "Café molido 250g", description: "Café tostado premium", price: 2500, cost: 1500, stock: 40, minStock: 10, category: "Almacén" },
  { id: "p2", code: "P002", name: "Gaseosa 500ml", description: "Cola clásica", price: 900, cost: 500, stock: 60, minStock: 20, category: "Bebidas" },
  { id: "p3", code: "P003", name: "Pan lactal", description: "Pan de molde 500g", price: 1800, cost: 1100, stock: 25, minStock: 8, category: "Panadería" },
  { id: "p4", code: "P004", name: "Yerba 1kg", description: "Yerba mate tradicional", price: 3200, cost: 2000, stock: 30, minStock: 10, category: "Almacén" },
];

const DEFAULT_CUSTOMERS: Customer[] = [
  { id: "c1", name: "Consumidor Final", document: "00000000", phone: "", email: "", address: "", notes: "", createdAt: Date.now() },
  { id: "c2", name: "María López", document: "28456123", phone: "1123456789", email: "maria@mail.com", address: "Belgrano 123", notes: "Cliente frecuente", createdAt: Date.now() },
];

interface AppContextValue {
  // auth
  currentUser: User | null;
  login: (username: string, password: string) => string | null;
  logout: () => void;
  // users
  users: User[];
  addUser: (u: Omit<User, "id">) => void;
  updateUser: (id: string, patch: Partial<User>) => void;
  deleteUser: (id: string) => void;
  // products
  products: Product[];
  addProduct: (p: Omit<Product, "id">) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  // customers
  customers: Customer[];
  addCustomer: (c: Omit<Customer, "id" | "createdAt">) => void;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  // sales
  sales: Sale[];
  addSale: (s: Omit<Sale, "id" | "number" | "date" | "userId" | "userName">) => void;
  // stock
  decrementStock: (items: { productId: string; quantity: number }[]) => void;
  // settings
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  // data
  resetAllData: () => void;
  exportData: () => string;
  importData: (json: string) => string | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(() => load<AuthState>("auth", { userId: null }));
  const [users, setUsers] = useState<User[]>(() => load("users", DEFAULT_USERS));
  const [products, setProducts] = useState<Product[]>(() => load("products", DEFAULT_PRODUCTS));
  const [customers, setCustomers] = useState<Customer[]>(() => load("customers", DEFAULT_CUSTOMERS));
  const [sales, setSales] = useState<Sale[]>(() => load("sales", []));
  const [settings, setSettings] = useState<AppSettings>(() => load("settings", DEFAULT_SETTINGS));

  // Persistencia
  useEffect(() => { save("auth", auth); }, [auth]);
  useEffect(() => { save("users", users); }, [users]);
  useEffect(() => { save("products", products); }, [products]);
  useEffect(() => { save("customers", customers); }, [customers]);
  useEffect(() => { save("sales", sales); }, [sales]);
  useEffect(() => { save("settings", settings); }, [settings]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === auth.userId && u.active) ?? null,
    [users, auth.userId]
  );

  const login = useCallback((username: string, password: string) => {
    const u = users.find((x) => x.username === username && x.password === password && x.active);
    if (!u) return "Usuario o contraseña incorrectos";
    setAuth({ userId: u.id });
    return null;
  }, [users]);

  const logout = useCallback(() => setAuth({ userId: null }), []);

  const addUser = useCallback((u: Omit<User, "id">) => {
    setUsers((prev) => [...prev, { ...u, id: uid() }]);
  }, []);
  const updateUser = useCallback((id: string, patch: Partial<User>) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }, []);
  const deleteUser = useCallback((id: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const addProduct = useCallback((p: Omit<Product, "id">) => {
    setProducts((prev) => [...prev, { ...p, id: uid() }]);
  }, []);
  const updateProduct = useCallback((id: string, patch: Partial<Product>) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);
  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addCustomer = useCallback((c: Omit<Customer, "id" | "createdAt">) => {
    setCustomers((prev) => [...prev, { ...c, id: uid(), createdAt: Date.now() }]);
  }, []);
  const updateCustomer = useCallback((id: string, patch: Partial<Customer>) => {
    setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);
  const deleteCustomer = useCallback((id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addSale = useCallback(
    (s: Omit<Sale, "id" | "number" | "date" | "userId" | "userName">) => {
      setSales((prev) => {
        const nextNum = prev.length === 0 ? 1 : Math.max(...prev.map((x) => x.number)) + 1;
        const sale: Sale = {
          ...s,
          id: uid(),
          number: nextNum,
          date: Date.now(),
          userId: auth.userId ?? "",
          userName: users.find((u) => u.id === auth.userId)?.name ?? "",
        };
        return [...prev, sale];
      });
    },
    [auth.userId, users]
  );

  // Clave: decrementa stock INMEDIATAMENTE al registrarse la venta
  const decrementStock = useCallback(
    (items: { productId: string; quantity: number }[]) => {
      setProducts((prev) =>
        prev.map((p) => {
          const it = items.find((x) => x.productId === p.id);
          if (!it) return p;
          return { ...p, stock: Math.max(0, p.stock - it.quantity) };
        })
      );
    },
    []
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);
  const resetSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  const resetAllData = useCallback(() => {
    setUsers(DEFAULT_USERS);
    setProducts(DEFAULT_PRODUCTS);
    setCustomers(DEFAULT_CUSTOMERS);
    setSales([]);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const exportData = useCallback(() => {
    return JSON.stringify({ users, products, customers, sales, settings }, null, 2);
  }, [users, products, customers, sales, settings]);

  const importData = useCallback((json: string) => {
    try {
      const data = JSON.parse(json);
      if (data.users) setUsers(data.users);
      if (data.products) setProducts(data.products);
      if (data.customers) setCustomers(data.customers);
      if (data.sales) setSales(data.sales);
      if (data.settings) setSettings(data.settings);
      return null;
    } catch {
      return "Archivo inválido";
    }
  }, []);

  const value: AppContextValue = {
    currentUser,
    login,
    logout,
    users,
    addUser,
    updateUser,
    deleteUser,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    customers,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    sales,
    addSale,
    decrementStock,
    settings,
    updateSettings,
    resetSettings,
    resetAllData,
    exportData,
    importData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de AppProvider");
  return ctx;
}
