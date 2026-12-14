import { useMemo, useState } from 'react';
import WorkspaceShell from '../components/WorkspaceShell.jsx';
import ParkingTicketModal from '../components/ParkingTicketModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useParking } from '../context/ParkingContext.jsx';
import { formatCurrency } from '../core/parkingEngine.js';
import {
  Camera,
  LogIn,
  LogOut as ExitIcon,
  QrCode,
  ShieldAlert,
  LockOpen,
  Lock,
  Printer,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

export default function OperatorWorkspace() {
  const { user } = useAuth();
  const { state, openShift, closeShift, registerEntry, registerExit, manualBarrier } = useParking();
  const currency = state.tariffs?.moneda || 'Bs.';

  const [entryPlate, setEntryPlate] = useState('');
  const [exitInput, setExitInput] = useState('');
  const [exitByQr, setExitByQr] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Efectivo');
  const [barrierGate, setBarrierGate] = useState('entrada');
  const [barrierReason, setBarrierReason] = useState('');
  const [openingAmt, setOpeningAmt] = useState('250');
  const [declaredAmt, setDeclaredAmt] = useState('');
  const [showClose, setShowClose] = useState(false);
  const [ticketModal, setTicketModal] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const openShiftRow = useMemo(
    () => state.shifts.find((s) => s.estado === 'ABIERTO' && (s.usuario === user?.username || user?.role === 'admin')),
    [state.shifts, user]
  );

  const activeRecords = useMemo(() => state.records.filter((r) => !r.horaSalida), [state.records]);

  const handleEntry = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const rec = await registerEntry(entryPlate);
      setEntryPlate('');
      setTicketModal(rec);
      setFeedback({ type: 'ok', text: `Ingreso registrado (${rec.placa} → Cajón 0${rec.cajonId}, QR ${rec.ticketCode}).` });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleExit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    try {
      const { record, matchInfo } = await registerExit({ identifier: exitInput, byQr: exitByQr, metodoPago: paymentMethod });
      setExitInput('');
      setTicketModal(record);
      setFeedback({
        type: 'ok',
        text: `Salida liquidada (${record.placa}, coincidencia ${matchInfo}): ${formatCurrency(record.costoTotal, currency)}`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleBarrier = async (action) => {
    setFeedback({ type: '', text: '' });
    try {
      await manualBarrier(barrierGate, action, barrierReason);
      setBarrierReason('');
      setFeedback({ type: 'ok', text: `Orden ESP32 enviada: barrera ${barrierGate} → ${action}. Evento auditado.` });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleOpenShift = async (e) => {
    e.preventDefault();
    try {
      await openShift(openingAmt);
      setFeedback({ type: 'ok', text: 'Turno de caseta abierto correctamente.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleCloseShift = async (e) => {
    e.preventDefault();
    try {
      await closeShift(openShiftRow.id, declaredAmt);
      setShowClose(false);
      setDeclaredAmt('');
      setFeedback({ type: 'ok', text: 'Turno cerrado y conciliado en auditoría.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  return (
    <WorkspaceShell
      title="Caseta de Operación LPR & Cobro"
      subtitle="Control de accesos por cámara LPR (con tolerancia Levenshtein), tickets QR de respaldo, barreras ESP32 y arqueo de turno."
      badgeText={openShiftRow ? `Turno #${openShiftRow.id} Abierto` : 'Sin Turno Abierto'}
    >
      <div className="sp-card" style={{ marginBottom: '18px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        {openShiftRow ? (
          <>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="sp-pill" style={{ background: 'rgba(0,230,118,0.16)', color: 'var(--success)' }}>
                <LockOpen size={14} /> Turno #{openShiftRow.id} · Efectivo esperado: {formatCurrency(openShiftRow.efectivoEsperado, currency)}
              </span>
              <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                QR: {formatCurrency(openShiftRow.totalQr, currency)} · Tarjeta: {formatCurrency(openShiftRow.totalTarjeta, currency)}
              </span>
            </div>
            <button type="button" className="sp-btn sp-btn-danger" onClick={() => setShowClose(true)}>
              <Lock size={14} /> Cerrar Turno
            </button>
          </>
        ) : (
          <form onSubmit={handleOpenShift} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, color: 'var(--warning)' }}>Abrir turno de caseta:</span>
            <input type="number" min="0" step="1" className="sp-input" style={{ width: '130px' }} value={openingAmt} onChange={(e) => setOpeningAmt(e.target.value)} />
            <button type="submit" className="sp-btn sp-btn-primary"><LockOpen size={14} /> Abrir Caja</button>
          </form>
        )}
      </div>

      {feedback.text && (
        <div
          className="sp-card"
          style={{
            marginBottom: '18px',
            borderColor: feedback.type === 'err' ? 'var(--danger)' : 'var(--success)',
            color: feedback.type === 'err' ? 'var(--danger)' : 'var(--success)',
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            fontWeight: 600,
          }}
        >
          {feedback.type === 'err' ? <ShieldAlert size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="sp-grid-3" style={{ marginBottom: '22px' }}>
        <section className="sp-card">
          <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Camera size={17} /> Ingreso LPR / Manual
          </h2>
          <form onSubmit={handleEntry} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input className="sp-input" placeholder="Placa (ej. 5892-KLP o 1023-BCA VIP)" value={entryPlate} onChange={(e) => setEntryPlate(e.target.value)} required />
            <button type="submit" className="sp-btn sp-btn-primary">
              <LogIn size={15} /> Registrar Ingreso + Ticket QR
            </button>
            <button
              type="button"
              className="sp-btn"
              style={{ fontSize: '12px' }}
              onClick={() => setEntryPlate('1023-BCA')}
            >
              <Sparkles size={13} /> Demo: Cargar placa VIP (1023-BCA)
            </button>
          </form>
        </section>

        <section className="sp-card">
          <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <ExitIcon size={17} /> Salida por Placa LPR o Ticket QR
          </h2>
          <form onSubmit={handleExit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className={`sp-btn ${!exitByQr ? 'sp-btn-primary' : ''}`} style={{ flex: 1, padding: '6px' }} onClick={() => setExitByQr(false)}>
                Placa / OCR
              </button>
              <button type="button" className={`sp-btn ${exitByQr ? 'sp-btn-primary' : ''}`} style={{ flex: 1, padding: '6px' }} onClick={() => setExitByQr(true)}>
                <QrCode size={14} /> Código QR
              </button>
            </div>
            <input
              className="sp-input"
              placeholder={exitByQr ? 'Código SP-0101-...' : 'Placa leída (ej. 4021-XRF prueba Levenshtein)'}
              value={exitInput}
              onChange={(e) => setExitInput(e.target.value)}
              required
            />
            <select className="sp-select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="Efectivo">Efectivo</option>
              <option value="QR">QR Simple</option>
              <option value="Tarjeta">Tarjeta</option>
            </select>
            <button type="submit" className="sp-btn sp-btn-primary">Liquidar Salida</button>
            {!exitByQr && (
              <button type="button" className="sp-btn" style={{ fontSize: '12px' }} onClick={() => setExitInput('4021-XRF')}>
                <Sparkles size={13} /> Demo OCR difuso: 4021-XRF → 4021-XRT
              </button>
            )}
          </form>
        </section>

        <section className="sp-card">
          <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <ShieldAlert size={17} /> Barrera Manual ESP32 (Auditada)
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <select className="sp-select" value={barrierGate} onChange={(e) => setBarrierGate(e.target.value)}>
              <option value="entrada">Barrera de Entrada ({state.hardware.barreraEntrada})</option>
              <option value="salida">Barrera de Salida ({state.hardware.barreraSalida})</option>
            </select>
            <input
              className="sp-input"
              placeholder="Motivo obligatorio (mín. 5 caracteres)"
              value={barrierReason}
              onChange={(e) => setBarrierReason(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="sp-btn sp-btn-primary" style={{ flex: 1 }} onClick={() => handleBarrier('abrir')}>Abrir</button>
              <button type="button" className="sp-btn" style={{ flex: 1 }} onClick={() => handleBarrier('cerrar')}>Cerrar</button>
            </div>
          </div>
        </section>
      </div>

      <section className="sp-card">
        <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '12px' }}>Vehículos Activos en Parqueo ({activeRecords.length})</h2>
        <div className="sp-table-wrap">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Ticket QR</th>
                <th>Placa</th>
                <th>Cajón</th>
                <th>Ingreso</th>
                <th>Tipo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {activeRecords.map((r) => (
                <tr key={r.id}>
                  <td><code>{r.ticketCode}</code></td>
                  <td><strong>{r.placa}</strong></td>
                  <td>Cajón #{r.cajonId}</td>
                  <td style={{ fontSize: '12px' }}>{new Date(r.horaEntrada).toLocaleString()}</td>
                  <td>
                    <span className="sp-pill" style={{ fontSize: '11px', background: r.esVip ? 'rgba(168,85,247,0.16)' : 'rgba(0,229,255,0.12)', color: r.esVip ? '#A855F7' : 'var(--primary-hover)' }}>
                      {r.esVip ? 'VIP Mensual' : 'Tarifa Regular'}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="sp-btn" style={{ padding: '5px 10px', fontSize: '12px' }} onClick={() => setTicketModal(r)}>
                      <Printer size={13} /> Ticket QR
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showClose && openShiftRow && (
        <div className="sp-modal-backdrop" role="dialog" aria-modal="true">
          <div className="sp-card" style={{ width: '100%', maxWidth: '400px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '6px' }}>Cerrar Turno #{openShiftRow.id}</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Efectivo esperado: <strong>{formatCurrency(openShiftRow.efectivoEsperado, currency)}</strong>
            </p>
            <form onSubmit={handleCloseShift} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input type="number" step="0.5" min="0" className="sp-input" placeholder="Efectivo contado" value={declaredAmt} onChange={(e) => setDeclaredAmt(e.target.value)} required />
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button type="button" className="sp-btn" onClick={() => setShowClose(false)}>Cancelar</button>
                <button type="submit" className="sp-btn sp-btn-danger">Confirmar Cierre</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ParkingTicketModal record={ticketModal} tariffs={state.tariffs} onClose={() => setTicketModal(null)} />
    </WorkspaceShell>
  );
}
