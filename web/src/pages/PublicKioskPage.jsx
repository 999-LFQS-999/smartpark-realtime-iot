import { Link } from 'react-router-dom';
import { useParking } from '../context/ParkingContext.jsx';
import { buildWhatsAppSupportUrl, formatCurrency } from '../core/parkingEngine.js';
import { ArrowLeft, Car, AlertTriangle, MessageCircle, Sun, Moon, Clock } from 'lucide-react';

export default function PublicKioskPage() {
  const { state, theme, toggleTheme } = useParking();
  const { slots, tariffs, hardware } = state;
  const freeCount = slots.filter((s) => s.estado === 'libre').length;
  const currency = tariffs?.moneda || 'Bs.';
  const danger = hardware.humoMq2 >= hardware.umbralHumo || hardware.tempC >= 50;

  const waVipUrl = buildWhatsAppSupportUrl(
    tariffs?.whatsappPhone,
    `Hola *${tariffs?.nombreParqueo}*, quisiera información para contratar un Pase Mensual VIP de estacionamiento.`
  );

  return (
    <div className="sp-page">
      <header className="sp-topbar">
        <div className="sp-topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Link to="/" className="sp-btn" style={{ padding: '6px 10px', background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.3)' }}>
              <ArrowLeft size={15} /> Vitrina
            </Link>
            <span className="sp-brand">
              {tariffs?.nombreParqueo} · <span style={{ color: '#00E5FF' }}>Kiosko Público LED</span>
            </span>
          </div>
          <button
            type="button"
            className="sp-btn"
            onClick={toggleTheme}
            style={{ padding: '6px 10px', background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.3)' }}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <main className="sp-container">
        {danger && (
          <div className="sp-card" style={{ marginBottom: '20px', borderColor: 'var(--danger)', background: 'rgba(255, 82, 82, 0.14)', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '12px', fontWeight: 700 }}>
            <AlertTriangle size={22} />
            ALERTA AMBIENTAL ACTIVA (Sensor MQ-2: {hardware.humoMq2} ppm · Temp: {hardware.tempC}°C). Siga indicaciones de seguridad.
          </div>
        )}

        <div className="sp-grid-2" style={{ marginBottom: '24px' }}>
          <section className="sp-card" style={{ textAlign: 'center', padding: '30px 20px', background: 'linear-gradient(135deg, #060B14 0%, #0F172A 100%)', color: '#F8FAFC', borderColor: freeCount > 0 ? '#00E676' : '#FF5252' }}>
            <div style={{ fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#94A3B8' }}>
              Disponibilidad en Tiempo Real
            </div>
            <div style={{ fontSize: '72px', fontWeight: 800, lineHeight: 1.05, margin: '8px 0', color: freeCount > 0 ? '#00E676' : '#FF5252' }}>
              {freeCount} / {slots.length}
            </div>
            <div style={{ fontSize: '18px', fontWeight: 700 }}>
              {freeCount > 0 ? 'ESPACIOS LIBRES · PUEDE INGRESAR' : 'PARQUEO COMPLETO · ESPERE TURNO'}
            </div>
          </section>

          <section className="sp-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} /> Tarifario Vigente
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '13.5px' }}>
                <div>Tarifa por minuto: <strong>{formatCurrency(tariffs.tarifaMinuto, currency)}</strong></div>
                <div>Tarifa mínima: <strong>{formatCurrency(tariffs.tarifaMinima, currency)}</strong></div>
                <div>Tiempo de gracia: <strong>{tariffs.minutosGracia} min (Gratis)</strong></div>
                <div>Plana nocturna: <strong>{formatCurrency(tariffs.tarifaNocturna, currency)}</strong></div>
              </div>
            </div>
            <a href={waVipUrl} target="_blank" rel="noreferrer" className="sp-btn sp-btn-whatsapp">
              <MessageCircle size={16} /> Consultar Pase Mensual VIP por WhatsApp
            </a>
          </section>
        </div>

        <section className="sp-card">
          <h2 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>Estado Individual por Cajón (Sensores Ultrasónicos)</h2>
          <div className="sp-grid-3">
            {slots.map((slot) => {
              const free = slot.estado === 'libre';
              return (
                <div
                  key={slot.id}
                  style={{
                    border: `2px solid ${free ? 'var(--success)' : 'var(--danger)'}`,
                    borderRadius: '12px',
                    padding: '16px',
                    background: free ? 'rgba(0, 230, 118, 0.06)' : 'rgba(255, 82, 82, 0.06)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <strong>{slot.nombre}</strong>
                    <span className="sp-pill" style={{ background: free ? 'rgba(0,230,118,0.18)' : 'rgba(255,82,82,0.18)', color: free ? 'var(--success)' : 'var(--danger)' }}>
                      {free ? 'LIBRE' : 'OCUPADO'}
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Car size={15} /> {free ? `Sensor despejado (${slot.distanciaCm} cm)` : 'Espacio en uso'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
