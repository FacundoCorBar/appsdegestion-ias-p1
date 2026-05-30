import { useState } from "react";
import { UserCog, Plus, Pencil, Trash2, KeyRound, Power } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, hashPassword, type User, type Role } from "../lib/db";
import { fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Input, Select, Modal, Badge, Th, Td } from "../components/ui";

const roleLabel: Record<Role, string> = { dueño: "Dueño", admin: "Administrador", vendedor: "Vendedor" };
const roleColor: Record<Role, string> = { dueño: "violet", admin: "blue", vendedor: "green" };

export default function Usuarios() {
  const data = useDB();
  const { user } = useAuth();
  const [form, setForm] = useState<(Partial<User> & { plainPassword?: string }) | null>(null);
  const [pwUser, setPwUser] = useState<User | null>(null);
  const [newPw, setNewPw] = useState("");

  const owners = data.users.filter((u) => u.role === "dueño" && u.active);

  const save = () => {
    if (!form || !form.username?.trim() || !form.name?.trim()) { alert("Completá usuario y nombre"); return; }
    const isNew = !form.id;
    if (isNew && !form.plainPassword) { alert("Ingresá una contraseña"); return; }
    if (data.users.some((u) => u.username.toLowerCase() === form.username!.toLowerCase() && u.id !== form.id)) { alert("Ese nombre de usuario ya existe"); return; }
    db.update((d) => {
      if (isNew) {
        d.users.push({ id: uid(), username: form.username!, password: hashPassword(form.plainPassword!), name: form.name!, role: form.role as Role, active: true, lastLogin: null, createdAt: new Date().toISOString() });
      } else {
        const u = d.users.find((x) => x.id === form.id)!;
        u.username = form.username!; u.name = form.name!; u.role = form.role as Role;
      }
    });
    logAction(user!.id, user!.name, "Usuario", `${isNew ? "Alta" : "Edición"} de usuario: ${form.username}`);
    setForm(null);
  };

  const toggle = (u: User) => {
    if (u.role === "dueño" && u.active && owners.length === 1) { alert("Debe existir al menos un Dueño activo"); return; }
    db.update((d) => { const t = d.users.find((x) => x.id === u.id)!; t.active = !t.active; });
    logAction(user!.id, user!.name, "Usuario", `${u.active ? "Desactivación" : "Activación"} de ${u.username}`);
  };

  const del = (u: User) => {
    if (u.role === "dueño" && owners.length === 1) { alert("No se puede eliminar el único Dueño"); return; }
    if (u.id === user!.id) { alert("No podés eliminar tu propio usuario"); return; }
    if (!confirm(`¿Eliminar a ${u.username}?`)) return;
    db.update((d) => { d.users = d.users.filter((x) => x.id !== u.id); });
    logAction(user!.id, user!.name, "Usuario", `Eliminación de usuario: ${u.username}`);
  };

  const changePw = () => {
    if (!pwUser || newPw.length < 3) { alert("La contraseña debe tener al menos 3 caracteres"); return; }
    db.update((d) => { d.users.find((x) => x.id === pwUser.id)!.password = hashPassword(newPw); });
    logAction(user!.id, user!.name, "Usuario", `Cambio de contraseña de ${pwUser.username}`);
    setPwUser(null); setNewPw("");
  };

  return (
    <div>
      <PageHeader title="Usuarios" subtitle="Gestión de accesos y permisos" icon={<UserCog size={22} />}
        actions={<Button onClick={() => setForm({ role: "vendedor", plainPassword: "" })}><Plus size={16} /> Nuevo usuario</Button>} />

      <Card className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Usuario</Th><Th>Nombre</Th><Th>Rol</Th><Th>Estado</Th><Th>Último ingreso</Th><Th></Th></tr></thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td className="font-semibold">{u.username}</Td>
                <Td>{u.name}</Td>
                <Td><Badge color={roleColor[u.role]}>{roleLabel[u.role]}</Badge></Td>
                <Td>{u.active ? <Badge color="green">Activo</Badge> : <Badge color="red">Inactivo</Badge>}</Td>
                <Td className="text-sm text-slate-500">{fmtDateTime(u.lastLogin)}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    <button onClick={() => toggle(u)} title="Activar/Desactivar" className="rounded p-1.5 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10"><Power size={16} /></button>
                    <button onClick={() => setPwUser(u)} title="Cambiar contraseña" className="rounded p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10"><KeyRound size={16} /></button>
                    <button onClick={() => setForm(u)} className="rounded p-1.5 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"><Pencil size={16} /></button>
                    <button onClick={() => del(u)} className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 size={16} /></button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Editar usuario" : "Nuevo usuario"}>
        {form && (
          <div className="space-y-4">
            <Input label="Nombre completo" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="Nombre de usuario" value={form.username ?? ""} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            <Select label="Rol" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="vendedor">Vendedor</option><option value="admin">Administrador</option><option value="dueño">Dueño</option>
            </Select>
            {!form.id && <Input label="Contraseña" type="text" value={form.plainPassword ?? ""} onChange={(e) => setForm({ ...form, plainPassword: e.target.value })} />}
            <Button className="w-full" onClick={save}>Guardar</Button>
          </div>
        )}
      </Modal>

      <Modal open={!!pwUser} onClose={() => setPwUser(null)} title={`Cambiar contraseña · ${pwUser?.username}`}>
        <div className="space-y-4">
          <Input label="Nueva contraseña" type="text" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoFocus />
          <Button className="w-full" onClick={changePw}><KeyRound size={16} /> Actualizar contraseña</Button>
        </div>
      </Modal>
    </div>
  );
}
