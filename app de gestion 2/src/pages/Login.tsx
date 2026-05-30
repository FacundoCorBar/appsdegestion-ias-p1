import { useState } from "react";
import { Store, LogIn, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useDB } from "../lib/store";
import { Button } from "../components/ui";

export default function Login() {
  const { login } = useAuth();
  const data = useDB();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = login(username, password);
    if (!res.ok) setError(res.error ?? "Error");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
            <Store size={32} />
          </div>
          <h1 className="text-3xl font-bold">{data.settings.businessName}</h1>
          <p className="text-indigo-100">Sistema de Gestión Comercial</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-8 shadow-2xl">
          <h2 className="text-xl font-bold text-slate-900">Iniciar sesión</h2>
          {error && <div className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700">{error}</div>}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">Usuario</label>
            <input
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              placeholder="usuario"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-600">Contraseña</label>
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                placeholder="••••••"
              />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-2.5 text-slate-400">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <Button type="submit" className="w-full py-2.5">
            <LogIn size={18} /> Entrar
          </Button>
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
            <p className="font-semibold text-slate-600">Usuarios de prueba (contraseña: <b>admin</b>)</p>
            <p>👑 dueño · 🛡️ admin · 🛒 vendedor</p>
          </div>
        </form>
      </div>
    </div>
  );
}
