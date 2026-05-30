import { useEffect, useState } from "react";
import {
  Home, ShoppingCart, Wallet, Package, Eye, Users, Truck,
  TrendingUp, FileBarChart, Upload, Settings, LogOut, Bell,
  ShieldCheck, Menu, Store, Sun, Moon, ClipboardList
} from "lucide-react";
import { useSession, type Role } from "@/store/session";
import { db, audit } from "@/db/database";
import { getConfig } from "@/utils/format";
import toast from "react-hot-toast";

interface NavItem {
  id: string;
  label: string;
  icon: any;
  roles: Role[];
  color: string;
}

const NAV: NavItem[] = [
  { id: "home", label: "Inicio", icon: Home, roles: ["dueno", "admin", "vendedor"], color: "text-indigo-500" },
  { id: "pos", label: "Punto de Venta", icon: ShoppingCart, roles: ["dueno", "admin", "vendedor"], color: "text-emerald-500" },
  { id: "cash", label: "Caja Diaria", icon: Wallet, roles: ["dueno", "admin"], color: "text-amber-500" },
  { id: "stock", label: "Stock", icon: Package, roles: ["dueno", "admin"], color: "text-blue-500" },
  { id: "stock-view", label: "Consulta Stock", icon: Eye, roles: ["vendedor"], color: "text-blue-500" },
  { id: "customers", label: "Clientes", icon: Users, roles: ["dueno", "admin", "vendedor"], color: "text-pink-500" },
  { id: "suppliers", label: "Proveedores", icon: Truck, roles: ["dueno", "admin"], color: "text-orange-500" },
  { id: "finance", label: "Finanzas", icon: TrendingUp, roles: ["dueno", "admin"], color: "text-violet-500" },
  { id: "reports", label: "Reportes", icon: FileBarChart, roles: ["dueno", "admin"], color: "text-cyan-500" },
  { id: "import", label: "Importar Stock", icon: Upload, roles: ["dueno"], color: "text-teal-500" },
  { id: "users", label: "Usuarios", icon: Users, roles: ["dueno"], color: "text-rose-500" },
  { id: "audit", label: "Auditoría", icon: ShieldCheck, roles: ["dueno"], color: "text-slate-500" },
  { id: "settings", label: "Configuración", icon: Settings, roles: ["dueno"], color: "text-slate-500" },
];

interface LayoutProps {
  page: string;
  setPage: (p: string) => void;
  alerts: any[];
  children: React.ReactNode;
  onToggleTheme: () => void;
  theme: "light" | "dark";
}

export default function Layout({ page, setPage, alerts, children, onToggleTheme, theme }: LayoutProps) {
  const user = useSession((s) => s.user)!;
  const logout = useSession((s) => s.logout);
  const [collapsed, setCollapsed] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const cfg = getConfig();

  const items = NAV.filter((n) => n.roles.includes(user.role));

  const handleLogout = () => {
    audit(user.id, user.username, "LOGOUT", "Cierre de sesión");
    logout();
    toast.success("Sesión cerrada");
  };

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      // ensure logout on close — session is in memory so it auto-clears
      void e;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Sidebar */}
      <aside className={`${collapsed ? "w-16" : "w-64"} transition-all duration-200 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col no-print`}>
        <div className="h-16 flex items-center px-4 border-b border-slate-200 dark:border-slate-800">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center flex-shrink-0">
            <Store className="h-5 w-5 text-white" />
          </div>
          {!collapsed && (
            <div className="ml-3 overflow-hidden">
              <div className="font-bold text-sm truncate">{cfg.business_name || "GestionPro"}</div>
              <div className="text-[10px] text-slate-500 uppercase tracking-wider">Gestión Comercial</div>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {items.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
                title={collapsed ? item.label : ""}
              >
                <Icon className={`h-5 w-5 flex-shrink-0 ${active ? item.color : ""}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
            title={collapsed ? "Cerrar sesión" : ""}
          >
            <LogOut className="h-4 w-4 flex-shrink-0" />
            {!collapsed && "Cerrar sesión"}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="font-semibold text-sm">
                {NAV.find((n) => n.id === page)?.label || "Inicio"}
              </div>
              <div className="text-xs text-slate-500">
                {new Date().toLocaleDateString("es-AR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Cambiar tema"
            >
              {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setShowAlerts(!showAlerts)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 relative"
              >
                <Bell className="h-5 w-5" />
                {alerts.length > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {alerts.length}
                  </span>
                )}
              </button>
              {showAlerts && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 max-h-96 overflow-y-auto">
                  <div className="p-3 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm flex items-center justify-between">
                    <span>Alertas</span>
                    <button
                      onClick={() => {
                        alerts.forEach((a) =>
                          db.insert("alerts_seen", { key: a.key, user_id: user.id, seen_at: new Date().toISOString() })
                        );
                        setShowAlerts(false);
                        toast.success("Alertas marcadas como vistas");
                      }}
                      className="text-xs text-indigo-600 hover:underline font-normal"
                      disabled={alerts.length === 0}
                    >
                      Marcar todas
                    </button>
                  </div>
                  {alerts.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500">
                      <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      Sin alertas pendientes
                    </div>
                  ) : (
                    alerts.map((a, i) => (
                      <div key={i} className="p-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <div className="flex items-start gap-2">
                          <div className={`h-2 w-2 rounded-full mt-1.5 flex-shrink-0 ${
                            a.level === "danger" ? "bg-rose-500" : a.level === "warn" ? "bg-amber-500" : "bg-blue-500"
                          }`} />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium">{a.title}</div>
                            <div className="text-xs text-slate-500">{a.detail}</div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pl-3 border-l border-slate-200 dark:border-slate-800">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold">{user.full_name}</div>
                <div className="text-[10px] text-slate-500 uppercase">{user.role}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
