import { useMemo, useState } from "react";
import bcrypt from "bcryptjs";
import { Plus, Edit2, Trash2, KeyRound, Power } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession, ROLE_LABEL, type Role } from "@/store/session";
import { fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Input, Modal, Badge, Label, Select, ConfirmDialog } from "@/components/ui";
import toast from "react-hot-toast";

interface UForm {
  username: string; full_name: string; role: Role; password: string;
}
const EMPTY: UForm = { username: "", full_name: "", role: "vendedor", password: "" };

export default function Users() {
  const me = useSession((s) => s.user)!;
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<UForm>(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [pwUser, setPwUser] = useState<any>(null);
  const [newPw, setNewPw] = useState("");
  const [toDelete, setToDelete] = useState<any>(null);

  const users = useMemo(
    () => db.all("users").sort((a, b) => a.username.localeCompare(b.username)),
    [refresh]
  );

  const openNew = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (u: any) => {
    setEditing(u);
    setForm({ username: u.username, full_name: u.full_name, role: u.role, password: "" });
    setShowForm(true);
  };

  const save = () => {
    if (!form.username.trim() || !form.full_name.trim()) {
      toast.error("Completá usuario y nombre");
      return;
    }
    const dup = db.findOne("users", (u) =>
      u.username.toLowerCase() === form.username.trim().toLowerCase()
      && (!editing || u.id !== editing.id)
    );
    if (dup) { toast.error("Ese usuario ya existe"); return; }

    if (editing) {
      db.update("users", editing.id, {
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        role: form.role,
      });
      audit(me.id, me.username, "USUARIO_MOD", `Modificado: ${form.username}`);
      toast.success("Usuario actualizado");
    } else {
      if (!form.password || form.password.length < 4) {
        toast.error("La contraseña debe tener al menos 4 caracteres");
        return;
      }
      db.insert("users", {
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        role: form.role,
        password_hash: bcrypt.hashSync(form.password, 8),
        active: 1,
        last_login: null,
        created_at: new Date().toISOString(),
      });
      audit(me.id, me.username, "USUARIO_NUEVO", `Creado: ${form.username} (${form.role})`);
      toast.success("Usuario creado");
    }
    setShowForm(false);
    setRefresh((r) => r + 1);
  };

  const changePw = () => {
    if (!pwUser) return;
    if (!newPw || newPw.length < 4) {
      toast.error("Mínimo 4 caracteres");
      return;
    }
    db.update("users", pwUser.id, { password_hash: bcrypt.hashSync(newPw, 8) });
    audit(me.id, me.username, "CAMBIO_PASSWORD", `De: ${pwUser.username}`);
    toast.success("Contraseña actualizada");
    setPwUser(null);
    setNewPw("");
  };

  const toggleActive = (u: any) => {
    if (u.role === "dueno" && u.active) {
      const otherActiveOwners = db.count("users", (x) => x.role === "dueno" && x.active && x.id !== u.id);
      if (otherActiveOwners === 0) {
        toast.error("Debe quedar al menos un Dueño activo");
        return;
      }
    }
    db.update("users", u.id, { active: u.active ? 0 : 1 });
    audit(me.id, me.username, u.active ? "USUARIO_DESACTIVAR" : "USUARIO_ACTIVAR", u.username);
    toast.success(u.active ? "Desactivado" : "Activado");
    setRefresh((r) => r + 1);
  };

  const doDelete = () => {
    if (!toDelete) return;
    if (toDelete.role === "dueno") {
      const others = db.count("users", (x) => x.role === "dueno" && x.id !== toDelete.id);
      if (others === 0) {
        toast.error("No se puede eliminar al único Dueño");
        return;
      }
    }
    if (toDelete.id === me.id) {
      toast.error("No podés eliminar tu propio usuario");
      return;
    }
    db.delete("users", toDelete.id);
    audit(me.id, me.username, "USUARIO_BAJA", toDelete.username);
    toast.success("Usuario eliminado");
    setRefresh((r) => r + 1);
  };

  return (
    <div className="p-6">
      <PageHeader
        title="Usuarios"
        subtitle={`${users.length} usuario(s)`}
        actions={<Button onClick={openNew}><Plus className="h-4 w-4" /> Nuevo</Button>}
      />

      <Card className="overflow-hidden">
        {users.length === 0 ? (
          <div className="text-center py-12 text-slate-500">Sin usuarios</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 text-left">
              <tr>
                <th className="px-3 py-2">Usuario</th>
                <th className="px-3 py-2">Nombre</th>
                <th className="px-3 py-2">Rol</th>
                <th className="px-3 py-2">Último ingreso</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="px-3 py-2 font-medium">{u.username}</td>
                  <td className="px-3 py-2">{u.full_name}</td>
                  <td className="px-3 py-2">
                    <Badge color={u.role === "dueno" ? "violet" : u.role === "admin" ? "blue" : "slate"}>
                      {ROLE_LABEL[u.role as Role]}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-slate-500 text-xs">
                    {u.last_login ? fmtDateTime(u.last_login) : "Nunca"}
                  </td>
                  <td className="px-3 py-2">
                    <Badge color={u.active ? "green" : "red"}>
                      {u.active ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setPwUser(u)} title="Cambiar contraseña">
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => toggleActive(u)} title={u.active ? "Desactivar" : "Activar"}>
                        <Power className={`h-3.5 w-3.5 ${u.active ? "text-emerald-600" : "text-slate-400"}`} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openEdit(u)}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setToDelete(u)}>
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal open={showForm} onClose={() => setShowForm(false)}
        title={editing ? "Editar usuario" : "Nuevo usuario"} size="md">
        <div className="space-y-3">
          <div><Label>Usuario *</Label>
            <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoFocus />
          </div>
          <div><Label>Nombre completo *</Label>
            <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div><Label>Rol</Label>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="vendedor">Vendedor</option>
              <option value="admin">Administrador</option>
              <option value="dueno">Dueño</option>
            </Select>
          </div>
          {!editing && (
            <div><Label>Contraseña *</Label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          )}
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowForm(false)}>Cancelar</Button>
            <Button className="flex-1" onClick={save}>Guardar</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!pwUser} onClose={() => setPwUser(null)} title={`Cambiar contraseña - ${pwUser?.username}`} size="sm">
        <Label>Nueva contraseña</Label>
        <Input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoFocus />
        <div className="flex gap-2 mt-4">
          <Button variant="secondary" className="flex-1" onClick={() => setPwUser(null)}>Cancelar</Button>
          <Button className="flex-1" onClick={changePw}>Cambiar</Button>
        </div>
      </Modal>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={doDelete}
        title="Eliminar usuario" message={`¿Eliminar "${toDelete?.username}"?`} danger />

    </div>
  );
}
