import { useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ShoppingCart, Wallet, Boxes, Search, Users, Truck,
  TrendingUp, BarChart3, Upload, UserCog, Settings, ScrollText, Bell,
  Sun, Moon, LogOut, Store,
} from "lucide-react";
import { useAuth, can, type Module } from "../lib/auth";
import { useDB } from "../lib/store";
import { db, logAction } from "../lib/db";
import { getAlerts } from "../lib/selectors";
import { cn } from "../utils/cn";

interface NavItem { to: string; label: string; icon: ReactNode; mod: Module; color: string; }

const NAV: NavItem[] = [
  { to: "/", label: "Inicio", icon: <LayoutDashboard size={20} />, mod: "dashboard", color: "text-indigo-500" },
  { to: "/pos", label: "Punto de Venta", icon: <ShoppingCart size={20} />, mod: "pos", color: "text-emerald-500" },
  { to: "/caja", label: "Caja Diaria", icon: <Wallet size={20} />, mod: "caja", color: "text-amber-500" },
  { to: "/stock", label: "Stock", icon: <Boxes size={20} />, mod: "stock", color: "text-blue-500" },
  { to: "/consulta", label: "Consultar Stock", icon: <Search size={20} />, mod: "stockConsulta", color: "text-blue-500" },
  { to: "/clientes", label: "Clientes", icon: <Users size={20} />, mod: "clientes", color: "text-rose-500" },
  { to: "/proveedores", label: "Proveedores", icon: <Truck size={20} />, mod: "proveedores", color: "text-orange-500" },
  { to: "/finanzas", label: "Finanzas", icon: <TrendingUp size={20} />, mod: "finanzas", color: "text-emerald-500" },
  { to: "/reportes", label: "Reportes", icon: <BarChart3 size={20} />, mod: "reportes", color: "text-violet-500" },
  { to: "/importacion", label: "Importar Stock", icon: <Upload size={20} />, mod: "importacion", color: "text-cyan-500" },
  { to: "/usuarios", label: "Usuarios", icon: <UserCog size={20} />, mod: "usuarios", color: "text-fuchsia-500" },
  { to: "/auditoria", label: "Auditoría", icon: <ScrollText size={20} />, mod: "auditoria", color: "text-slate-500" },
  { to: "/configuracion", label: "Configuración", icon: <Settings size={20} />, mod: "configuracion", color: "text-slate-500" },
];

const ROLE_LABEL: Record<string, string> = { dueño: "Dueño", admin: "Administrador", vendedor: "Vendedor" };

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const data = useDB();
  const navigate = useNavigate();
  const [showAlerts, setShowAlerts] = useState(false);
  const alerts = getAlerts(data);
  const items = NAV.filter((n) => can(user?.role, n.mod));

  const toggleTheme = () => {
    db.update((d) => { d.settings.theme = d.settings.theme === "dark" ? "light" : "dark"; });
    document.documentElement.classList.toggle("dark", db.get().settings.theme === "dark");
  };

  const markViewed = (id: string) => {
    db.update((d) => { if (!d.viewedAlerts.includes(id)) d.viewedAlerts.push(id); });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg">
            <Store size={22} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{data.settings.businessName}</p>
            <p className="text-xs text-slate-400">Gestión Comercial</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/"}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  isActive
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700",
                )
              }
            >
              <span className={n.color}>{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3 dark:border-slate-700">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              {user?.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="text-xs text-slate-400">{ROLE_LABEL[user?.role ?? ""]}</p>
            </div>
            <button onClick={() => { logout(); navigate("/"); }} title="Cerrar sesión" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-end gap-2 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-700 dark:bg-slate-800">
          <button onClick={toggleTheme} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700" title="Cambiar tema">
            {data.settings.theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <div className="relative">
            <button onClick={() => setShowAlerts((s) => !s)} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700" title="Alertas">
              <Bell size={20} />
              {alerts.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {alerts.length}
                </span>
              )}
            </button>
            {showAlerts && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
                <div className="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">Alertas activas</div>
                <div className="max-h-80 overflow-y-auto">
                  {alerts.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-400">Sin alertas pendientes 🎉</p>}
                  {alerts.map((a) => (
                    <div key={a.id} className="flex items-start gap-2 border-b border-slate-100 px-4 py-3 text-sm last:border-0 dark:border-slate-700/50">
                      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", a.severity === "red" ? "bg-red-500" : a.severity === "amber" ? "bg-amber-500" : "bg-blue-500")} />
                      <span className="flex-1 text-slate-600 dark:text-slate-300">{a.text}</span>
                      <button onClick={() => markViewed(a.id)} className="text-xs font-semibold text-indigo-500 hover:underline">Visto</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

export { logAction };
