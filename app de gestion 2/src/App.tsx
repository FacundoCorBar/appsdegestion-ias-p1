import { useEffect } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth, can, type Module } from "./lib/auth";
import { useDB } from "./lib/store";
import { db } from "./lib/db";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import POS from "./pages/POS";
import Caja from "./pages/Caja";
import Stock from "./pages/Stock";
import StockConsulta from "./pages/StockConsulta";
import Clientes from "./pages/Clientes";
import Proveedores from "./pages/Proveedores";
import Finanzas from "./pages/Finanzas";
import Reportes from "./pages/Reportes";
import Importacion from "./pages/Importacion";
import Usuarios from "./pages/Usuarios";
import Configuracion from "./pages/Configuracion";
import Auditoria from "./pages/Auditoria";

function Guard({ mod, children }: { mod: Module; children: React.ReactNode }) {
  const { user } = useAuth();
  if (!can(user?.role, mod)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function Home() {
  const { user } = useAuth();
  // Vendedor no tiene dashboard -> va al POS
  if (!can(user?.role, "dashboard")) return <Navigate to="/pos" replace />;
  return <Dashboard />;
}

function Shell() {
  const { user } = useAuth();
  const data = useDB();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", data.settings.theme === "dark");
  }, [data.settings.theme]);

  // Backup automático cada 24hs (snapshot local)
  useEffect(() => {
    if (!user) return;
    const check = () => {
      const last = db.get().settings.lastBackup;
      const stale = !last || Date.now() - new Date(last).getTime() > 24 * 3600 * 1000;
      if (stale) {
        localStorage.setItem("gestor_backup_auto", db.export());
        db.update((d) => { d.settings.lastBackup = new Date().toISOString(); });
      }
    };
    check();
    const id = setInterval(check, 3600 * 1000);
    return () => clearInterval(id);
  }, [user]);

  if (!user) return <Login />;

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/pos" element={<Guard mod="pos"><POS /></Guard>} />
        <Route path="/caja" element={<Guard mod="caja"><Caja /></Guard>} />
        <Route path="/stock" element={<Guard mod="stock"><Stock /></Guard>} />
        <Route path="/consulta" element={<Guard mod="stockConsulta"><StockConsulta /></Guard>} />
        <Route path="/clientes" element={<Guard mod="clientes"><Clientes /></Guard>} />
        <Route path="/proveedores" element={<Guard mod="proveedores"><Proveedores /></Guard>} />
        <Route path="/finanzas" element={<Guard mod="finanzas"><Finanzas /></Guard>} />
        <Route path="/reportes" element={<Guard mod="reportes"><Reportes /></Guard>} />
        <Route path="/importacion" element={<Guard mod="importacion"><Importacion /></Guard>} />
        <Route path="/usuarios" element={<Guard mod="usuarios"><Usuarios /></Guard>} />
        <Route path="/configuracion" element={<Guard mod="configuracion"><Configuracion /></Guard>} />
        <Route path="/auditoria" element={<Guard mod="auditoria"><Auditoria /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </AuthProvider>
  );
}
