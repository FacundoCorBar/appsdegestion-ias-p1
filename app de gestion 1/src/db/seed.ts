import bcrypt from "bcryptjs";
import { db } from "./database";

export function seedIfEmpty() {
  // Default owner user
  if (db.count("users") === 0) {
    const hash = bcrypt.hashSync("admin", 8);
    db.insert("users", {
      username: "admin",
      password_hash: hash,
      full_name: "Administrador",
      role: "dueno",
      active: 1,
      last_login: null,
      created_at: new Date().toISOString(),
    });
  }

  // Default settings
  if (db.count("settings") === 0) {
    db.insert("settings", {
      key: "config",
      business_name: "Mi Negocio",
      business_address: "",
      business_phone: "",
      business_tax_id: "",
      currency: "$",
      decimals: 2,
      theme: "light",
      discount_normal: 0,
      discount_frecuente: 5,
      discount_vip: 10,
      logo: "",
      receipt_footer: "¡Gracias por su compra!",
    });
  }

  // Default product categories
  if (db.count("product_categories") === 0) {
    ["General", "Bebidas", "Alimentos", "Limpieza", "Otros"].forEach((name) =>
      db.insert("product_categories", { name })
    );
  }

  // Default expense categories
  if (db.count("expense_categories") === 0) {
    ["Servicios", "Sueldos", "Mercadería", "Alquiler", "Impuestos", "Otros"].forEach(
      (name) => db.insert("expense_categories", { name })
    );
  }
}
