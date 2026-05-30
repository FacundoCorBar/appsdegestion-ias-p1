import { createContext, useContext, useState, type ReactNode } from "react";
import { db, checkPassword, logAction, type Role, type User } from "./db";

const SESSION_KEY = "gestor_sesion";

interface AuthCtx {
  user: User | null;
  login: (username: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const id = sessionStorage.getItem(SESSION_KEY);
      if (!id) return null;
      return db.get().users.find((u) => u.id === id) ?? null;
    } catch {
      return null;
    }
  });

  function login(username: string, password: string) {
    const u = db.get().users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
    if (!u) return { ok: false, error: "Usuario inexistente" };
    if (!u.active) return { ok: false, error: "Usuario desactivado. Contactá al dueño." };
    if (!checkPassword(password, u.password)) return { ok: false, error: "Contraseña incorrecta" };
    db.update((d) => {
      const target = d.users.find((x) => x.id === u.id)!;
      target.lastLogin = new Date().toISOString();
    });
    sessionStorage.setItem(SESSION_KEY, u.id);
    setUser(db.get().users.find((x) => x.id === u.id)!);
    logAction(u.id, u.name, "Sesión", "Inicio de sesión");
    return { ok: true };
  }

  function logout() {
    if (user) logAction(user.id, user.name, "Sesión", "Cierre de sesión");
    sessionStorage.removeItem(SESSION_KEY);
    setUser(null);
  }

  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

/* ---- Permisos por rol ---- */
export type Module =
  | "dashboard"
  | "pos"
  | "caja"
  | "stock"
  | "stockConsulta"
  | "clientes"
  | "proveedores"
  | "finanzas"
  | "reportes"
  | "importacion"
  | "usuarios"
  | "configuracion"
  | "auditoria";

export const PERMS: Record<Role, Module[]> = {
  dueño: [
    "dashboard", "pos", "caja", "stock", "clientes", "proveedores",
    "finanzas", "reportes", "importacion", "usuarios", "configuracion", "auditoria",
  ],
  admin: ["dashboard", "pos", "caja", "stock", "clientes", "proveedores", "finanzas", "reportes"],
  vendedor: ["pos", "stockConsulta", "clientes"],
};

export function can(role: Role | undefined, mod: Module): boolean {
  if (!role) return false;
  return PERMS[role].includes(mod);
}
