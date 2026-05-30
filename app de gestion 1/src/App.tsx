import { useEffect, useMemo, useState } from "react";
import { Toaster } from "react-hot-toast";
import { db } from "@/db/database";
import { seedIfEmpty } from "@/db/seed";
import { useSession } from "@/store/session";
import { getAlerts } from "@/utils/alerts";
import Login from "@/components/Login";
import Layout from "@/components/Layout";
import Home from "@/pages/Home";
import POS from "@/pages/POS";
import Cash from "@/pages/Cash";
import Stock from "@/pages/Stock";
import StockView from "@/pages/StockView";
import Customers from "@/pages/Customers";
import Suppliers from "@/pages/Suppliers";
import Finance from "@/pages/Finance";
import Reports from "@/pages/Reports";
import Import from "@/pages/Import";
import Users from "@/pages/Users";
import Audit from "@/pages/Audit";
import Settings from "@/pages/Settings";

// Seed on first load
seedIfEmpty();

export default function App() {
  const user = useSession((s) => s.user);
  const [page, setPage] = useState("home");
  const [refresh, setRefresh] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const cfg = db.findOne("settings", (r) => r.key === "config");
    return (cfg?.theme as "light" | "dark") || "light";
  });

  // Apply theme
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    const cfg = db.findOne("settings", (r) => r.key === "config");
    if (cfg) db.update("settings", cfg.id, { theme: next });
  };

  // Compute alerts (excluding ones marked as seen)
  const alerts = useMemo(() => {
    if (!user) return [];
    const all = getAlerts();
    const seen = db.find("alerts_seen", (s) => s.user_id === user.id);
    const seenKeys = new Set(seen.map((s) => s.key + "_" + s.seen_at.split("T")[0]));
    const today = new Date().toISOString().split("T")[0];
    return all.filter((a) => !seenKeys.has(a.key + "_" + today));
  }, [user, page, refresh]);

  // Auto-redirect vendedor away from forbidden pages
  useEffect(() => {
    if (!user) return;
    if (user.role === "vendedor") {
      const allowed = ["home", "pos", "stock-view", "customers"];
      if (!allowed.includes(page)) setPage("home");
    } else if (user.role === "admin") {
      const forbidden = ["import", "users", "audit", "settings", "stock-view"];
      if (forbidden.includes(page)) setPage("home");
    } else if (user.role === "dueno") {
      if (page === "stock-view") setPage("stock");
    }
  }, [user, page]);

  if (!user) return (<><Toaster position="top-right" /><Login /></>);

  const render = () => {
    switch (page) {
      case "home": return <Home setPage={setPage} alerts={alerts} />;
      case "pos": return <POS />;
      case "cash": return <Cash />;
      case "stock": return <Stock />;
      case "stock-view": return <StockView />;
      case "customers": return <Customers />;
      case "suppliers": return <Suppliers />;
      case "finance": return <Finance />;
      case "reports": return <Reports />;
      case "import": return <Import />;
      case "users": return <Users />;
      case "audit": return <Audit />;
      case "settings": return <Settings onConfigChange={() => setRefresh(r => r + 1)} />;
      default: return <Home setPage={setPage} alerts={alerts} />;
    }
  };

  return (
    <>
      <Toaster position="top-right" toastOptions={{
        style: { fontSize: 14 }
      }} />
      <Layout page={page} setPage={setPage} alerts={alerts} onToggleTheme={toggleTheme} theme={theme}>
        {render()}
      </Layout>
    </>
  );
}
