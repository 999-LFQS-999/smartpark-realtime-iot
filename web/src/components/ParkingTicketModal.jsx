import { Printer, X, QrCode } from 'lucide-react';
import { formatCurrency } from '../core/parkingEngine.js';

export default function ParkingTicketModal({ record, tariffs, onClose }) {
  if (!record) return null;
  const currency = tariffs?.moneda || 'Bs.';
  const isExit = Boolean(record.horaSalida);

  return (
    <div className="sp-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ticket Térmico SmartPark">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
        <div className="sp-ticket-paper sp-ticket-print-area">
          <div style={{ textAlign: 'center', borderBottom: '1px dashed #9CA3AF', paddingBottom: '10px', marginBottom: '10px' }}>
            <div style={{ fontWeight: 800, fontSize: '14px' }}>{tariffs?.nombreParqueo || 'SmartPark Vision'}</div>
            <div style={{ fontWeight: 700, marginTop: '4px' }}>
              {isExit ? 'COMPROBANTE DE SALIDA' : 'TICKET DE INGRESO QR'}
            </div>
            <div>Código QR: <strong>{record.ticketCode}</strong></div>
          </div>

          <div style={{ fontSize: '12px', lineHeight: 1.6, marginBottom: '10px' }}>
            <div><strong>Placa LPR:</strong> {record.placa}</div>
            <div><strong>Cajón Asignado:</strong> #{record.cajonId || 'Cola'}</div>
            <div><strong>Ingreso:</strong> {new Date(record.horaEntrada).toLocaleString()}</div>
            {isExit && (
              <>
                <div><strong>Salida:</strong> {new Date(record.horaSalida).toLocaleString()}</div>
                <div><strong>Duración:</strong> {record.duracionMinutos} min</div>
                <div><strong>Método:</strong> {record.metodoPago} {record.esVip ? '(Abonado VIP)' : ''}</div>
              </>
            )}
          </div>

          {isExit && (
            <div style={{ borderTop: '1px dashed #9CA3AF', borderBottom: '1px dashed #9CA3AF', padding: '8px 0', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '15px' }}>
              <span>TOTAL COBRADO:</span>
              <span>{formatCurrency(record.costoTotal, currency)}</span>
            </div>
          )}

          <div style={{ textAlign: 'center' }}>
            <QrCode size={62} style={{ margin: '0 auto 6px' }} />
            <div style={{ fontSize: '11px', fontWeight: 700 }}>{record.ticketCode}</div>
            <div style={{ fontSize: '10.5px', color: '#4B5563', marginTop: '4px' }}>
              {isExit ? '¡Buen viaje!' : 'Presente este QR o su placa al salir.'}
            </div>
          </div>
        </div>

        <div className="sp-no-print" style={{ display: 'flex', gap: '10px' }}>
          <button type="button" className="sp-btn sp-btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Imprimir 80mm / PDF
          </button>
          <button type="button" className="sp-btn" onClick={onClose}>
            <X size={15} /> Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
