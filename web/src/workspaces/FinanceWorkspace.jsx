import { useMemo } from 'react';
import WorkspaceShell from '../components/WorkspaceShell.jsx';
import { useParking } from '../context/ParkingContext.jsx';
import { formatCurrency } from '../core/parkingEngine.js';
import { Calculator, Download, Lock } from 'lucide-react';

export default function FinanceWorkspace() {
  const { state } = useParking();
  const currency = state.tariffs?.moneda || 'Bs.';

  const metrics = useMemo(() => {
    const paid = state.records.filter((r) => r.pagado);
    const total = paid.reduce((s, r) => s + Number(r.costoTotal || 0), 0);
    const cash = paid.filter((r) => r.metodoPago === 'Efectivo').reduce((s, r) => s + Number(r.costoTotal || 0), 0);
    const qr = paid.filter((r) => r.metodoPago === 'QR').reduce((s, r) => s + Number(r.costoTotal || 0), 0);
    const card = paid.filter((r) => r.metodoPago === 'Tarjeta').reduce((s, r) => s + Number(r.costoTotal || 0), 0);
    return { total, cash, qr, card, exitsCount: paid.length };
  }, [state.records]);

  const handleExportCsv = () => {
    const headers = ['ID', 'TicketQR', 'Placa', 'DuracionMin', 'MetodoPago', 'CostoTotal', 'VIP'];
    const rows = state.records.filter((r) => r.pagado).map((r) => [
      r.id,
      r.ticketCode,
      r.placa,
      r.duracionMinutos,
      r.metodoPago,
      r.costoTotal,
      r.esVip ? 'SI' : 'NO',
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recaudacion_smartpark.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <WorkspaceShell
      title="Finanzas & Conciliación de Turnos"
      subtitle="Auditoria contable de ingresos por método de pago y cierres de caja (sin permisos para accionar barreras ni alterar tarifas)."
      badgeText="Solo Lectura"
    >
      <div className="sp-grid-4" style={{ marginBottom: '22px' }}>
        <div className="sp-card">
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Recaudación Total</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--primary-hover)' }}>{formatCurrency(metrics.total, currency)}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{metrics.exitsCount} liquidaciones</div>
        </div>
        <div className="sp-card">
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Efectivo en Caja</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--success)' }}>{formatCurrency(metrics.cash, currency)}</div>
        </div>
        <div className="sp-card">
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Pagos QR / Tarjeta</div>
          <div style={{ fontSize: '24px', fontWeight: 800 }}>{formatCurrency(metrics.qr + metrics.card, currency)}</div>
        </div>
        <div className="sp-card">
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Abonados VIP Activos</div>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#A855F7' }}>{state.vipPasses.length}</div>
        </div>
      </div>

      <section className="sp-card" style={{ marginBottom: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 800, display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Calculator size={18} /> Arqueos de Turnos por Operador
          </h2>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span className="sp-pill" style={{ background: 'rgba(148,163,184,0.14)', color: 'var(--text-muted)', fontSize: '11.5px' }}>
              <Lock size={12} /> Solo Lectura
            </span>
            <button type="button" className="sp-btn ps-btn-primary sp-btn-primary" onClick={handleExportCsv}>
              <Download size={14} /> Exportar CSV
            </button>
          </div>
        </div>

        <div className="sp-table-wrap">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Turno</th>
                <th>Operador</th>
                <th>Inicial</th>
                <th>Efectivo Esperado</th>
                <th>Declarado</th>
                <th>QR / Tarjeta</th>
                <th>Diferencia</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {state.shifts.map((s) => (
                <tr key={s.id}>
                  <td><code>#{s.id}</code></td>
                  <td>{s.operadorNombre}</td>
                  <td>{formatCurrency(s.montoInicial, currency)}</td>
                  <td>{formatCurrency(s.efectivoEsperado, currency)}</td>
                  <td>{s.efectivoDeclarado !== null ? formatCurrency(s.efectivoDeclarado, currency) : '—'}</td>
                  <td>{formatCurrency(Number(s.totalQr || 0) + Number(s.totalTarjeta || 0), currency)}</td>
                  <td style={{ fontWeight: 700, color: s.diferencia === 0 ? 'var(--success)' : 'var(--warning)' }}>
                    {s.diferencia !== null ? formatCurrency(s.diferencia, currency) : 'En curso'}
                  </td>
                  <td><code>{s.estado}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </WorkspaceShell>
  );
}
