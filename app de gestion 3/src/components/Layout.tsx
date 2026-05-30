import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Receipt,
  UserCog,
  Settings,
  LogOut,
  Store,
} from "lucide-react";
import type { ReactNode } from "react";
import { useApp } from "../context/AppContext";
import { cn } from "../utils/cn";

const NAV = [
  { to: "/", icon: LayoutDashboard, label: "Panel" },
  { to: "/pos", icon: ShoppingCart, label: "Punto de venta" },
  { to: "/products", icon: Package, label: "Productos" },
  { to: "/customers", icon: Users, label: "Clientes" },
  { to: "/sales", icon: Receipt, label: "Ventas" },
  { to: "/users", icon: UserCog, label: "Usuarios", adminOnly: true },
  { to: "/settings", icon: Settings, label: "Configuración" },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { currentUser, logout, settings } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{settings.businessName}</p>
            <p className="text-xs text-slate-500">Sistema POS</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV.filter((n) => !n.adminOnly || currentUser?.role === "admin").map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 rounded-lg bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold text-slate-900">{currentUser?.name}</p>
            <p className="text-xs capitalize text-slate-500">{currentUser?.role}</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
