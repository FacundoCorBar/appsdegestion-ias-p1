import { useMemo, useState } from "react";
import { Wallet, Plus, Minus, Lock, Unlock, History, FileDown } from "lucide-react";
import { db, audit } from "@/db/database";
import { useSession } from "@/store/session";
import { money, fmtDateTime } from "@/utils/format";
import { Card, PageHeader, Button, Input, Modal, Badge, EmptyState, Label, Select, Textarea } from "@/components/ui";
import toast from "react-hot-toast";
import { exportTablePDF } from "@/utils/pdf";

export default function Cash() {
  const user = useSession((s) => s.user)!;
  const [refresh, setRefresh] = useState(0);
  const [showOpen, setShowOpen] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [showMov, setShowMov] = useState<"in" | "out" | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [openAmount, setOpenAmount] = useState("");
  const [countedAmount, setCountedAmount] = useState("");
  const [closeNotes, setCloseNotes] = useState("");
  const [movAmount, setMovAmount] = useState("");
  const [movDesc, setMovDesc] = useState("");
  const [movMethod, setMovMethod] = useState<"efectivo" | "tarjeta" | "transferencia">("efectivo");

  const session = useMemo(
    () => db.findOne("cash_sessions", (s) => s.status === "open"),
    [refresh]
  );

  const movements = useMemo(
    () => session ? db.find("cash_movements", (m) => m.session_id === session.id) : [],
    [session, refresh]
  );

  const totals = useMemo(() => {
    if (!session) return null;
    let cash = session.opening_amount;
    let card = 0;
    let transfer = 0;
    let extraIn = 0;
    let extraOut = 0;
    movements.forEach((m) => {
      if (m.type === "venta") {
        if (m.method === "efectivo") cash += m.amount;
        else if (m.method === "tarjeta") card += m.amount;
        else if (m.method === "transferencia") transfer += m.amount;
      } else if (m.type === "entrada") {
        cash += m.amount;
        extraIn += m.amount;
      } else if (m.type === "salida") {
        cash -= m.amount;
        extraOut += m.amount;
      }
    });
    return { expectedCash: cash, card, transfer, extraIn, extraOut, total: cash + card + transfer };
  }, [session, movements]);

  const allSessions = useMemo(
    () => db.all("cash_sessions").sort((a, b) => b.opened_at.localeCompare(a.opened_at)),
    [refresh]
  );

  const openSession = () => {
    const amt = parseFloat(openAmount);
    if (isNaN(amt) || amt < 0) {
      toast.error("Monto inválido");
      return;
    }
    const existing = db.findOne("cash_sessions", (s) => s.status === "open");
    if (existing) {
      toast.error("Ya hay una caja abierta");
      return;
    }
    const s = db.insert("cash_sessions", {
      opening_amount: amt,
      opened_at: new Date().toISOString(),
      opened_by: user.id,
      opened_by_name: user.full_name,
      status: "open",
      closed_at: null,
      counted_amount: null,
      difference: null,
      notes: null,
    });
    audit(user.id, user.username, "CAJA_ABIERTA", `Apertura con ${money(amt)} - Sesión #${s.id}`);
    toast.success("Caja abierta");
    setOpenAmount("");
    setShowOpen(false);
    setRefresh((r) => r + 1);
  };

  const closeSession = () => {
    if (!session || !totals) return;
    const counted = parseFloat(countedAmount);
    if (isNaN(counted) || counted < 0) {
      toast.error("Monto contado inválido");
      return;
    }
    const diff = counted - totals.expectedCash;
    db.update("cash_sessions", session.id, {
      status: "closed",
      closed_at: new Date().toISOString(),
      closed_by: user.id,
      closed_by_name: user.full_name,
      counted_amount: counted,
      expected_cash: totals.expectedCash,
      total_card: totals.card,
      total_transfer: totals.transfer,
      difference: diff,
      notes: closeNotes,
    });
    audit(user.id, user.username, "CAJA_CERRADA",
      `Cierre sesión #${session.id}. Esperado: ${money(totals.expectedCash)}, Contado: ${money(counted)}, Diferencia: ${money(diff)}`);
    toast.success("Caja cerrada");
    setCountedAmount("");
    setCloseNotes("");
    setShowClose(false);
    setRefresh((r) => r + 1);
  };

  const addMovement = () => {
    if (!session || !showMov) return;
    const amt = parseFloat(movAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error("Monto inválido");
      return;
    }
    if (!movDesc.trim()) {
      toast.error("Ingresá un motivo");
      return;
    }
    const type = showMov === "in" ? "entrada" : "salida";
    db.insert("cash_movements", {
      session_id: session.id,
      type,
      method: movMethod,
      amount: amt,
      description: movDesc.trim(),
      sale_id: null,
      user_id: user.id,
      created_at: new Date().toISOString(),
    });
    audit(user.id, user.username, type === "entrada" ? "CAJA_ENTRADA" : "CAJA_SALIDA",
      `${money(amt)} - ${movDesc}`);
    toast.success(type === "entrada" ? "Entrada registrada" : "Salida registrada");
    setMovAmount("");
    setMovDesc("");
    setShowMov(null);
    setRefresh((r) => r + 1);
  };

  const exportSession = (s: any) => {
    const movs = db.find("cash_movements", (m) => m.session_id === s.id);
    exportTablePDF(
      `Cierre de Caja - Sesión #${s.id}`,
      ["Fecha/Hora", "Tipo", "Método", "Descripción", "Monto"],
      [
        ["Apertura", "—", "—", `Por ${s.opened_by_name}`, money(s.opening_amount)],
        ...movs.map((m) => [
          fmtDateTime(m.created_at),
          m.type,
          m.method,
          m.description,
          (m.type === "salida" ? "-" : "") + money(m.amount),
        ]),
        ["", "", "", "Efectivo esperado", money(s.expected_cash || 0)],
        ["", "", "", "Efectivo contado", money(s.counted_amount || 0)],
        ["", "", "", "Diferencia", money(s.difference || 0)],
      ],
      `caja-${s.id}`
    );
  };

  return (
    <div className="p-6">
      <PageHeader
        title="Caja Diaria"
        subtitle="Apertura, cierre y movimientos del día"
        actions={
          <Button variant="secondary" onClick={() => setShowHistory(true)}>
            <History className="h-4 w-4" /> Historial
          </Button>
        }
      />

      {!session ? (
        <Card className="p-12 text-center">
          <Wallet className="h-16 w-16 mx-auto text-slate-300 mb-4" />
          <h3 className="text-lg font-semibold mb-2">No hay caja abierta</h3>
          <p className="text-slate-500 mb-6">Abrí la caja para empezar a operar</p>
          <Button onClick={() => setShowOpen(true)} size="lg">
            <Unlock className="h-4 w-4" /> Abrir caja
          </Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card className="p-4">
              <div className="text-xs text-slate-500 uppercase">Monto inicial</div>
              <div className="text-xl font-bold mt-1">{money(session.opening_amount)}</div>
              <div className="text-xs text-slate-400 mt-1">Abierta {fmtDateTime(session.opened_at)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500 uppercase">Efectivo esperado</div>
              <div className="text-xl font-bold mt-1 text-emerald-600">{money(totals!.expectedCash)}</div>
              <div className="text-xs text-slate-400 mt-1">
                +{money(totals!.extraIn)} / -{money(totals!.extraOut)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500 uppercase">Tarjeta</div>
              <div className="text-xl font-bold mt-1 text-blue-600">{money(totals!.card)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500 uppercase">Transferencia</div>
              <div className="text-xl font-bold mt-1 text-violet-600">{money(totals!.transfer)}</div>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            <Button variant="success" onClick={() => setShowMov("in")}>
              <Plus className="h-4 w-4" /> Entrada de efectivo
            </Button>
            <Button variant="danger" onClick={() => setShowMov("out")}>
              <Minus className="h-4 w-4" /> Salida de efectivo
            </Button>
            <Button variant="primary" onClick={() => { setCountedAmount(totals!.expectedCash.toFixed(2)); setShowClose(true); }}>
              <Lock className="h-4 w-4" /> Cerrar caja
            </Button>
          </div>

          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-semibold">
              Movimientos del día ({movements.length})
            </div>
            {movements.length === 0 ? (
              <EmptyState icon={Wallet} title="Sin movimientos aún" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                    <tr>
                      <th className="px-4 py-2 font-medium">Hora</th>
                      <th className="px-4 py-2 font-medium">Tipo</th>
                      <th className="px-4 py-2 font-medium">Método</th>
                      <th className="px-4 py-2 font-medium">Descripción</th>
                      <th className="px-4 py-2 font-medium text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...movements].reverse().map((m) => (
                      <tr key={m.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-4 py-2 text-slate-500">
                          {new Date(m.created_at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td className="px-4 py-2">
                          <Badge color={m.type === "venta" ? "green" : m.type === "entrada" ? "blue" : "red"}>
                            {m.type}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 capitalize">{m.method}</td>
                        <td className="px-4 py-2">{m.description}</td>
                        <td className={`px-4 py-2 text-right font-semibold ${m.type === "salida" ? "text-rose-600" : "text-emerald-600"}`}>
                          {m.type === "salida" ? "-" : "+"}{money(m.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Open modal */}
      <Modal open={showOpen} onClose={() => setShowOpen(false)} title="Abrir caja" size="sm">
        <Label>Monto inicial en efectivo</Label>
        <Input
          type="number"
          value={openAmount}
          onChange={(e) => setOpenAmount(e.target.value)}
          placeholder="0.00"
          autoFocus
        />
        <div className="flex gap-2 mt-4">
          <Button variant="secondary" className="flex-1" onClick={() => setShowOpen(false)}>Cancelar</Button>
          <Button variant="success" className="flex-1" onClick={openSession}>Abrir</Button>
        </div>
      </Modal>

      {/* Movement modal */}
      <Modal open={showMov !== null} onClose={() => setShowMov(null)}
        title={showMov === "in" ? "Entrada de efectivo" : "Salida de efectivo"} size="sm">
        <div className="space-y-3">
          <div>
            <Label>Monto</Label>
            <Input type="number" value={movAmount} onChange={(e) => setMovAmount(e.target.value)} autoFocus />
          </div>
          <div>
            <Label>Método</Label>
            <Select value={movMethod} onChange={(e) => setMovMethod(e.target.value as any)}>
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </Select>
          </div>
          <div>
            <Label>Motivo / Descripción</Label>
            <Input value={movDesc} onChange={(e) => setMovDesc(e.target.value)} placeholder="Ej: Pago a proveedor" />
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowMov(null)}>Cancelar</Button>
            <Button variant={showMov === "in" ? "success" : "danger"} className="flex-1" onClick={addMovement}>
              Registrar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Close modal */}
      <Modal open={showClose} onClose={() => setShowClose(false)} title="Cerrar caja" size="md">
        {totals && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg text-sm">
              <div>Efectivo esperado:</div><div className="text-right font-semibold">{money(totals.expectedCash)}</div>
              <div>Tarjeta:</div><div className="text-right">{money(totals.card)}</div>
              <div>Transferencia:</div><div className="text-right">{money(totals.transfer)}</div>
            </div>
            <div>
              <Label>Efectivo contado</Label>
              <Input type="number" value={countedAmount} onChange={(e) => setCountedAmount(e.target.value)} />
            </div>
            {countedAmount && (
              <div className={`text-sm font-semibold p-2 rounded-lg ${
                parseFloat(countedAmount) === totals.expectedCash
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}>
                Diferencia: {money(parseFloat(countedAmount) - totals.expectedCash)}
              </div>
            )}
            <div>
              <Label>Observaciones</Label>
              <Textarea value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} rows={2} />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" className="flex-1" onClick={() => setShowClose(false)}>Cancelar</Button>
              <Button variant="primary" className="flex-1" onClick={closeSession}>Cerrar caja</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* History modal */}
      <Modal open={showHistory} onClose={() => setShowHistory(false)} title="Historial de cajas" size="xl">
        {allSessions.length === 0 ? (
          <EmptyState icon={History} title="Sin historial" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-left">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Apertura</th>
                  <th className="px-3 py-2">Cierre</th>
                  <th className="px-3 py-2">Inicial</th>
                  <th className="px-3 py-2">Contado</th>
                  <th className="px-3 py-2">Diferencia</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {allSessions.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-3 py-2">{s.id}</td>
                    <td className="px-3 py-2">{fmtDateTime(s.opened_at)}</td>
                    <td className="px-3 py-2">{s.closed_at ? fmtDateTime(s.closed_at) : "—"}</td>
                    <td className="px-3 py-2">{money(s.opening_amount)}</td>
                    <td className="px-3 py-2">{s.counted_amount != null ? money(s.counted_amount) : "—"}</td>
                    <td className={`px-3 py-2 ${s.difference < 0 ? "text-rose-600" : s.difference > 0 ? "text-amber-600" : ""}`}>
                      {s.difference != null ? money(s.difference) : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <Badge color={s.status === "open" ? "amber" : "green"}>
                        {s.status === "open" ? "Abierta" : "Cerrada"}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      {s.status === "closed" && (
                        <Button size="sm" variant="ghost" onClick={() => exportSession(s)}>
                          <FileDown className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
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
