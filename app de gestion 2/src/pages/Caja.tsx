import { useState } from "react";
import { Wallet, ArrowDownCircle, ArrowUpCircle, Lock, Unlock, History, FileDown } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { db, logAction, uid, type CashRegister, type PaymentMethod } from "../lib/db";
import { money, fmtDateTime } from "../lib/format";
import { Card, PageHeader, Button, Input, Select, Modal, Badge, StatCard, Th, Td, EmptyState } from "../components/ui";
import { getOpenRegister, expectedCash } from "../lib/selectors";
import { exportPDF } from "../lib/export";

export default function Caja() {
  const data = useDB();
  const { user } = useAuth();
  const reg = getOpenRegister(data);
  const [openModal, setOpenModal] = useState(false);
  const [moveModal, setMoveModal] = useState<null | "ingreso" | "egreso">(null);
  const [closeModal, setCloseModal] = useState(false);
  const [historyReg, setHistoryReg] = useState<CashRegister | null>(null);

  const [openAmount, setOpenAmount] = useState("");
  const [mvAmount, setMvAmount] = useState("");
  const [mvReason, setMvReason] = useState("");
  const [mvMethod, setMvMethod] = useState<PaymentMethod>("efectivo");
  const [countedAmount, setCountedAmount] = useState("");
  const [closeNotes, setCloseNotes] = useState("");

  const doOpen = () => {
    const amount = parseFloat(openAmount) || 0;
    db.update((d) => {
      d.cashRegisters.unshift({
        id: uid(), openDate: new Date().toISOString(), openedBy: user!.id, openedByName: user!.name,
        openAmount: amount, closeDate: null, closedBy: "", closedByName: "", countedAmount: 0,
        expectedAmount: 0, difference: 0, notes: "", status: "abierta", movements: [],
      });
    });
    logAction(user!.id, user!.name, "Caja", `Apertura de caja con ${money(amount)}`);
    setOpenAmount(""); setOpenModal(false);
  };

  const doMove = () => {
    if (!reg || !moveModal) return;
    const amount = parseFloat(mvAmount) || 0;
    if (amount <= 0 || !mvReason.trim()) { alert("Completá monto y motivo"); return; }
    db.update((d) => {
      const r = d.cashRegisters.find((c) => c.id === reg.id)!;
      r.movements.push({ id: uid(), type: moveModal, amount, method: mvMethod, reason: mvReason, date: new Date().toISOString(), userId: user!.id, userName: user!.name });
    });
    logAction(user!.id, user!.name, "Caja", `${moveModal === "ingreso" ? "Ingreso" : "Egreso"} de ${money(amount)} (${mvReason})`);
    setMvAmount(""); setMvReason(""); setMoveModal(null);
  };

  const doClose = () => {
    if (!reg) return;
    const counted = parseFloat(countedAmount) || 0;
    const expected = expectedCash(reg);
    db.update((d) => {
      const r = d.cashRegisters.find((c) => c.id === reg.id)!;
      r.status = "cerrada"; r.closeDate = new Date().toISOString(); r.closedBy = user!.id;
      r.closedByName = user!.name; r.countedAmount = counted; r.expectedAmount = expected;
      r.difference = counted - expected; r.notes = closeNotes;
    });
    logAction(user!.id, user!.name, "Caja", `Cierre de caja. Esperado ${money(expected)}, contado ${money(counted)}, dif ${money(counted - expected)}`);
    setCountedAmount(""); setCloseNotes(""); setCloseModal(false);
  };

  const closed = data.cashRegisters.filter((c) => c.status === "cerrada");

  const totalsByMethod = (r: CashRegister) => {
    const t: Record<string, number> = { efectivo: 0, tarjeta: 0, transferencia: 0 };
    r.movements.filter((m) => m.type === "venta").forEach((m) => { t[m.method] += m.amount; });
    return t;
  };

  return (
    <div>
      <PageHeader
        title="Caja Diaria" subtitle="Apertura, movimientos y cierre de caja" icon={<Wallet size={22} />}
        actions={!reg ? <Button onClick={() => setOpenModal(true)}><Unlock size={16} /> Abrir caja</Button> : <Button variant="danger" onClick={() => setCloseModal(true)}><Lock size={16} /> Cerrar caja</Button>}
      />

      {reg ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Monto inicial" value={money(reg.openAmount)} icon={<Wallet size={20} />} color="indigo" />
            <StatCard label="Ventas efectivo" value={money(totalsByMethod(reg).efectivo)} icon={<ArrowDownCircle size={20} />} color="emerald" />
            <StatCard label="Tarjeta + Transf." value={money(totalsByMethod(reg).tarjeta + totalsByMethod(reg).transferencia)} icon={<ArrowDownCircle size={20} />} color="blue" />
            <StatCard label="Efectivo esperado" value={money(expectedCash(reg))} icon={<Wallet size={20} />} color="amber" hint={`Abierta ${fmtDateTime(reg.openDate)}`} />
          </div>

          <div className="mt-4 flex gap-2">
            <Button variant="success" onClick={() => setMoveModal("ingreso")}><ArrowDownCircle size={16} /> Registrar ingreso</Button>
            <Button variant="danger" onClick={() => setMoveModal("egreso")}><ArrowUpCircle size={16} /> Registrar egreso</Button>
          </div>

          <Card className="mt-4 overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 font-bold dark:border-slate-700">Movimientos del día</div>
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Hora</Th><Th>Tipo</Th><Th>Motivo</Th><Th>Método</Th><Th className="text-right">Monto</Th></tr></thead>
              <tbody>
                {reg.movements.length === 0 && <tr><td colSpan={5}><EmptyState icon={<History size={40} />} title="Sin movimientos aún" /></td></tr>}
                {[...reg.movements].reverse().map((m) => (
                  <tr key={m.id} className="border-t border-slate-100 dark:border-slate-700/50">
                    <Td>{fmtDateTime(m.date).split(" ")[1]}</Td>
                    <Td><Badge color={m.type === "egreso" ? "red" : m.type === "venta" ? "indigo" : "green"}>{m.type}</Badge></Td>
                    <Td>{m.reason}</Td>
                    <Td className="capitalize">{m.method}</Td>
                    <Td className={`text-right font-semibold ${m.type === "egreso" ? "text-red-600" : "text-emerald-600"}`}>{m.type === "egreso" ? "-" : "+"}{money(m.amount)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : (
        <Card><EmptyState icon={<Wallet size={48} />} title="No hay caja abierta" subtitle="Abrí la caja con el monto inicial en efectivo para comenzar a operar." /></Card>
      )}

      {/* Historial */}
      <h3 className="mb-3 mt-8 flex items-center gap-2 font-bold text-slate-900 dark:text-white"><History size={18} /> Historial de cierres</h3>
      <Card className="overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Apertura</Th><Th>Cierre</Th><Th>Cerró</Th><Th className="text-right">Esperado</Th><Th className="text-right">Contado</Th><Th className="text-right">Diferencia</Th><Th></Th></tr></thead>
          <tbody>
            {closed.length === 0 && <tr><td colSpan={7}><EmptyState icon={<History size={40} />} title="Sin cierres registrados" /></td></tr>}
            {closed.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 dark:border-slate-700/50">
                <Td>{fmtDateTime(c.openDate)}</Td>
                <Td>{fmtDateTime(c.closeDate)}</Td>
                <Td>{c.closedByName}</Td>
                <Td className="text-right">{money(c.expectedAmount)}</Td>
                <Td className="text-right">{money(c.countedAmount)}</Td>
                <Td className={`text-right font-semibold ${c.difference === 0 ? "text-slate-500" : c.difference > 0 ? "text-emerald-600" : "text-red-600"}`}>{money(c.difference)}</Td>
                <Td><button onClick={() => setHistoryReg(c)} className="text-xs font-semibold text-indigo-500 hover:underline">Ver</button></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Modales */}
      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Abrir caja">
        <div className="space-y-4">
          <Input label="Monto inicial en efectivo" type="number" value={openAmount} onChange={(e) => setOpenAmount(e.target.value)} autoFocus />
          <Button className="w-full" onClick={doOpen}><Unlock size={16} /> Abrir caja</Button>
        </div>
      </Modal>

      <Modal open={!!moveModal} onClose={() => setMoveModal(null)} title={moveModal === "ingreso" ? "Registrar ingreso" : "Registrar egreso"}>
        <div className="space-y-4">
          <Input label="Monto" type="number" value={mvAmount} onChange={(e) => setMvAmount(e.target.value)} autoFocus />
          <Input label="Motivo" value={mvReason} onChange={(e) => setMvReason(e.target.value)} placeholder="Ej: pago a proveedor, retiro del dueño" />
          <Select label="Método" value={mvMethod} onChange={(e) => setMvMethod(e.target.value as PaymentMethod)}>
            <option value="efectivo">Efectivo</option><option value="tarjeta">Tarjeta</option><option value="transferencia">Transferencia</option>
          </Select>
          <Button className="w-full" onClick={doMove}>Confirmar</Button>
        </div>
      </Modal>

      <Modal open={closeModal} onClose={() => setCloseModal(false)} title="Cerrar caja">
        {reg && (
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-700/40">
              <div className="flex justify-between"><span className="text-slate-500">Efectivo esperado</span><span className="font-bold">{money(expectedCash(reg))}</span></div>
            </div>
            <Input label="Efectivo contado" type="number" value={countedAmount} onChange={(e) => setCountedAmount(e.target.value)} autoFocus />
            {countedAmount && (
              <div className={`rounded-lg p-3 text-sm font-semibold ${(parseFloat(countedAmount) - expectedCash(reg)) === 0 ? "bg-slate-100 text-slate-600 dark:bg-slate-700" : (parseFloat(countedAmount) - expectedCash(reg)) > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                Diferencia: {money(parseFloat(countedAmount) - expectedCash(reg))}
              </div>
            )}
            <Input label="Observaciones" value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} />
            <Button variant="danger" className="w-full" onClick={doClose}><Lock size={16} /> Cerrar caja</Button>
          </div>
        )}
      </Modal>

      <Modal open={!!historyReg} onClose={() => setHistoryReg(null)} title="Detalle de cierre" wide>
        {historyReg && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><p className="text-slate-400">Inicial</p><p className="font-bold">{money(historyReg.openAmount)}</p></div>
              <div><p className="text-slate-400">Esperado</p><p className="font-bold">{money(historyReg.expectedAmount)}</p></div>
              <div><p className="text-slate-400">Contado</p><p className="font-bold">{money(historyReg.countedAmount)}</p></div>
              <div><p className="text-slate-400">Diferencia</p><p className="font-bold">{money(historyReg.difference)}</p></div>
            </div>
            {historyReg.notes && <p className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-700/40">📝 {historyReg.notes}</p>}
            <Button variant="secondary" onClick={() => exportPDF(
              "Cierre de caja", ["Hora", "Tipo", "Motivo", "Método", "Monto"],
              historyReg.movements.map((m) => [fmtDateTime(m.date), m.type, m.reason, m.method, money(m.amount)]),
              "cierre-caja", [`Apertura: ${fmtDateTime(historyReg.openDate)} - Cierre: ${fmtDateTime(historyReg.closeDate)}`, `Esperado ${money(historyReg.expectedAmount)} / Contado ${money(historyReg.countedAmount)} / Dif ${money(historyReg.difference)}`],
            )}><FileDown size={16} /> Exportar PDF</Button>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-700/30"><tr><Th>Hora</Th><Th>Tipo</Th><Th>Motivo</Th><Th className="text-right">Monto</Th></tr></thead>
              <tbody>
                {historyReg.movements.map((m) => (
                  <tr key={m.id} className="border-t border-slate-100 dark:border-slate-700/50">
                    <Td>{fmtDateTime(m.date).split(" ")[1]}</Td><Td>{m.type}</Td><Td>{m.reason}</Td>
                    <Td className={`text-right ${m.type === "egreso" ? "text-red-600" : "text-emerald-600"}`}>{money(m.amount)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
