import { useState } from "react";
import bcrypt from "bcryptjs";
import { Store, User, Lock, LogIn } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import toast from "react-hot-toast";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const setUser = useSession((s) => s.setUser);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      toast.error("Ingresá usuario y contraseña");
      return;
    }
    setLoading(true);
    try {
      const u = db.findOne(
        "users",
        (r) => r.username.toLowerCase() === username.trim().toLowerCase()
      );
      if (!u) {
        toast.error("Usuario o contraseña incorrectos");
        return;
      }
      if (!u.active) {
        toast.error("Usuario inactivo. Contactá al dueño.");
        return;
      }
      const ok = bcrypt.compareSync(password, u.password_hash);
      if (!ok) {
        toast.error("Usuario o contraseña incorrectos");
        return;
      }
      db.update("users", u.id, { last_login: new Date().toISOString() });
      audit(u.id, u.username, "LOGIN", "Inicio de sesión");
      setUser({
        id: u.id,
        username: u.username,
        full_name: u.full_name,
        role: u.role,
      });
      toast.success(`Bienvenido ${u.full_name}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg mb-4">
              <Store className="h-9 w-9 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">GestionPro</h1>
            <p className="text-slate-500 text-sm mt-1">Sistema de gestión comercial</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Usuario
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="admin"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-semibold py-2.5 rounded-lg shadow-md flex items-center justify-center gap-2 disabled:opacity-60 transition"
            >
              <LogIn className="h-4 w-4" />
              {loading ? "Ingresando..." : "Iniciar sesión"}
            </button>
          </form>

          <div className="mt-6 p-3 bg-slate-50 rounded-lg text-xs text-slate-600">
            <p className="font-semibold mb-1">Acceso inicial:</p>
            <p>Usuario: <code className="bg-white px-1.5 py-0.5 rounded">admin</code></p>
            <p>Contraseña: <code className="bg-white px-1.5 py-0.5 rounded">admin</code></p>
            <p className="mt-1 text-slate-500">Cambialo desde Usuarios después de ingresar.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
