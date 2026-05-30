export type Role = "admin" | "vendedor";

export interface User {
  id: string;
  username: string;
  password: string;
  name: string;
  role: Role;
  active: boolean;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  description: string;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  category: string;
}

export interface Customer {
  id: string;
  name: string;
  document: string; // DNI / CUIT
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: number;
}

export interface SaleItem {
  productId: string;
  code: string;
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  number: number;
  date: number;
  customerId: string | null;
  customerName: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paymentMethod: "efectivo" | "tarjeta" | "transferencia";
  userId: string;
  userName: string;
}

export interface AppSettings {
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessCUIT: string;
  taxRate: number; // porcentaje
  currency: string;
  currencySymbol: string;
  lowStockAlert: boolean;
  receiptHeader: string;
  receiptFooter: string;
  theme: "light" | "dark";
}
