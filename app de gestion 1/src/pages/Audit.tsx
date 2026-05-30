import { useMemo, useState } from "react";
import { FileDown, ShieldCheck } from "lucide-react";
import { db } from "@/db/database";
import { fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Input, EmptyState, Label, Select } from "@/components/ui";
import { exportTablePDF } from "@/utils/pdf";
import { exportToExcel } from "@/utils/excel";

export default function Audit() {
  const [filterUser, setFilterUser] = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [filterDate, setFilterDate] = useState("");

  const users = db.all("users");

  const logs = useMemo(() => {
    let list = db.all("audit_log");
    if (filterUser) list = list.filter((l) => l.username === filterUser);
    if (filterAction) list = list.filter((l) => l.action === filterAction);
    if (filterDate) list = list.filter((l) => l.created_at.startsWith(filterDate));
    return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [filterUser, filterAction, filterDate]);

  const actions = useMemo(() => {
    const set = new Set(db.all("audit_log").map((l) => l.action));
    return Array.from(set).sort();
  }, []);

  const exportPDF = () => {
    exportTablePDF("Registro de Auditoría", ["Fecha", "Usuario", "Acción", "Detalle"],
      logs.map((l) => [fmtDateTime(l.created_at), l.username, l.action, l.detail]),
      "auditoria");
  };

  const exportXLS = () => {
    exportToExcel(logs.map((l) => ({
      fecha: l.created_at, usuario: l.username, accion: l.action, detalle: l.detail
    })), "auditoria");
  };

  return (
    <div className="p-6">
      <PageHeader
        title="Auditoría"
        subtitle={`${logs.length} evento(s) registrado(s)`}
        actions={
          <>
            <Button variant="secondary" onClick={exportPDF}><FileDown className="h-4 w-4" /> PDF</Button>
            <Button variant="secondary" onClick={exportXLS}><FileDown className="h-4 w-4" /> Excel</Button>
          </>
        }
      />

      <Card className="p-4 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <Label>Usuario</Label>
            <Select value={filterUser} onChange={(e) => setFilterUser(e.target.value)}>
              <option value="">Todos</option>
              {users.map((u) => <option key={u.id} value={u.username}>{u.username}</option>)}
            </Select>
          </div>
          <div>
            <Label>Acción</Label>
            <Select value={filterAction} onChange={(e) => setFilterAction(e.target.value)}>
              <option value="">Todas</option>
              {actions.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
          </div>
          <div>
            <Label>Fecha</Label>
            <Input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {logs.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="Sin registros" />
        ) : (
          <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left sticky top-0">
                <tr>
                  <th className="px-3 py-2">Fecha / Hora</th>
                  <th className="px-3 py-2">Usuario</th>
                  <th className="px-3 py-2">Acción</th>
                  <th className="px-3 py-2">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-1.5 text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(l.created_at)}</td>
                    <td className="px-3 py-1.5">{l.username}</td>
                    <td className="px-3 py-1.5"><span className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{l.action}</span></td>
                    <td className="px-3 py-1.5 text-slate-700 dark:text-slate-300">{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
