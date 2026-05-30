import { useMemo, useState } from "react";
import { ScrollText, FileDown, FileSpreadsheet } from "lucide-react";
import { useDB } from "../lib/store";
import { fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Select, Input, Th, Td, EmptyState, Badge } from "../components/ui";
import { exportPDF, exportExcel } from "../lib/export";

export default function Auditoria() {
  const data = useDB();
  const [type, setType] = useState("");
  const [userId, setUserId] = useState("");
  const [date, setDate] = useState("");

  const types = Array.from(new Set(data.audit.map((a) => a.type)));

  const rows = useMemo(() => data.audit.filter((a) =>
    (!type || a.type === type) &&
    (!userId || a.userId === userId) &&
    (!date || new Date(a.date).toDateString() === new Date(date + "T00:00").toDateString()),
  ), [data.audit, type, userId, date]);

  const colorFor = (t: string) =>
    t.includes("cancel") || t.includes("Elim") ? "red" : t === "Venta" ? "green" : t === "Sesión" ? "blue" : t === "Caja" ? "amber" : "slate";

  return (
    <div>
      <PageHeader title="Auditoría" subtitle="Registro cronológico de todas las acciones del sistema" icon={<ScrollText size={22} />}
        actions={
          <>
            <Button variant="secondary" onClick={() => exportExcel(rows.map((r) => ({ Fecha: fmtDateTime(r.date), Usuario: r.userName, Tipo: r.type, Detalle: r.detail })), "auditoria")}><FileSpreadsheet size={16} /> Excel</Button>
            <Button variant="secondary" onClick={() => exportPDF("Registro de auditoría", ["Fecha", "Usuario", "Tipo", "Detalle"], rows.map((r) => [fmtDateTime(r.date), r.userName, r.type, r.detail]), "auditoria")}><FileDown size={16} /> PDF</Button>
          </>
        } />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Select label="Tipo de acción" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Todos los tipos</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Select label="Usuario" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Todos los usuarios</option>{data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </Select>
        <Input label="Fecha" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Fecha y hora</Th><Th>Usuario</Th><Th>Tipo</Th><Th>Detalle</Th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4}><EmptyState icon={<ScrollText size={40} />} title="Sin registros" subtitle="No hay acciones que coincidan con los filtros." /></td></tr>}
            {rows.slice(0, 300).map((a) => (
              <tr key={a.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td className="whitespace-nowrap text-slate-500">{fmtDateTime(a.date)}</Td>
                <Td className="font-medium">{a.userName}</Td>
                <Td><Badge color={colorFor(a.type)}>{a.type}</Badge></Td>
                <Td>{a.detail}</Td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length > 300 && <p className="p-3 text-center text-xs text-slate-400">Mostrando primeros 300 de {rows.length} registros. Usá filtros o exportá para ver todo.</p>}
      </Card>
    </div>
  );
}
