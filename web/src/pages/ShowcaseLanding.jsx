import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useParking } from '../context/ParkingContext.jsx';
import { ROLES, ROLE_ORDER } from '../core/rbac.js';
import {
  ShieldCheck,
  Monitor,
  Cpu,
  ArrowRight,
  CheckCircle2,
  Lock,
  Radio,
  ScanLine,
  Sun,
  Moon,
  LogIn,
} from 'lucide-react';

export default function ShowcaseLanding() {
  const { isShowcase, loginWithRole } = useAuth();
  const { theme, toggleTheme, state } = useParking();
  const navigate = useNavigate();

  const freeSlots = state.slots.filter((s) => s.estado === 'libre').length;

  const handleLaunchRole = async (roleId) => {
    await loginWithRole(roleId);
    navigate(ROLES[roleId].workspace);
  };

  return (
    <div className="sp-page">
      <header className="sp-topbar">
        <div className="sp-topbar-inner">
          <Link to="/" className="sp-brand">
            <span>Smart<span style={{ color: '#00E5FF' }}>Park</span> Vision</span>
            <span className="sp-pill" style={{ background: 'rgba(0, 229, 255, 0.14)', color: '#00E5FF', fontSize: '11px' }}>
              v2.0 IoT + LPR
            </span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <Link to="/kiosko" className="sp-btn sp-btn-whatsapp" style={{ padding: '8px 14px' }}>
              <Monitor size={15} /> Pantalla Kiosko LED ({freeSlots}/{state.slots.length} libres)
            </Link>
            <Link to="/arquitectura" className="sp-btn" style={{ background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.3)' }}>
              <Cpu size={15} /> Arquitectura Híbrida
            </Link>
            {!isShowcase && (
              <Link to="/login" className="sp-btn sp-btn-primary">
                <LogIn size={15} /> Iniciar Sesión
              </Link>
            )}
            <button
              type="button"
              className="sp-btn"
              onClick={toggleTheme}
              style={{ padding: '8px 10px', background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.3)' }}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      </header>

      <main className="sp-container">
        <section
          className="sp-card"
          style={{
            background: 'linear-gradient(135deg, #060B14 0%, #0F172A 55%, #064E3B 100%)',
            color: '#F8FAFC',
            borderColor: 'rgba(0, 229, 255, 0.3)',
            padding: '36px 28px',
            marginBottom: '28px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
            <span className="sp-pill" style={{ background: 'rgba(0, 229, 255, 0.16)', color: '#00E5FF' }}>
              <Radio size={14} /> Híbrida Edge (ESP32 + Arduino) + FastAPI Central
            </span>
            <span className="sp-pill" style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#34D399' }}>
              <ScanLine size={14} /> RapidOCR PP-OCRv4 + Levenshtein + Respaldo QR
            </span>
            <span className="sp-pill" style={{ background: 'rgba(236, 72, 153, 0.18)', color: '#F472B6' }}>
              <ShieldCheck size={14} /> RBAC Real + Arqueo de Caja + Abonados VIP
            </span>
          </div>

          <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', fontWeight: 800, lineHeight: 1.15, maxWidth: '880px' }}>
            Control Inteligente de Parqueo en Tiempo Real con <span style={{ color: '#00E5FF' }}>Barreras Autónomas IoT</span> y Ventanas por Rol
          </h1>
          <p style={{ color: '#CBD5E1', marginTop: '14px', maxWidth: '820px', fontSize: '15.5px', lineHeight: 1.65 }}>
            Los nodos <strong>ESP32 y Arduino Uno</strong> ejecutan control físico no bloqueante (servos, ultrasónicos HC-SR04 y
            sensores MQ-2/LM35) en el borde, mientras el núcleo <strong>FastAPI + SQLite WAL + WebSockets</strong> centraliza
            reconocimiento de placas (con tolerancia difusa Levenshtein &le; 1), tickets QR de respaldo, tarifas flexibles,
            turnos de caja y auditoría.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '24px' }}>
            <Link to="/kiosko" className="sp-btn sp-btn-whatsapp">
              <Monitor size={17} /> Ver Kiosko LED de Entrada
            </Link>
            <Link to="/arquitectura" className="sp-btn" style={{ background: 'rgba(255,255,255,0.08)', color: '#F8FAFC', borderColor: 'rgba(255,255,255,0.22)' }}>
              <Cpu size={16} /> Ver Arquitectura IoT y RBAC
            </Link>
          </div>
        </section>

        <section>
          <div style={{ marginBottom: '16px' }}>
            <h2 style={{ fontSize: '22px', fontWeight: 800 }}>
              {isShowcase ? 'Workspaces Desacoplados por Rol (Prueba en 1 Clic)' : 'Workspaces Operativos por Rol'}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '4px' }}>
              Cada perfil accede únicamente a su entorno con chunks independientes cargados bajo demanda (<code>React.lazy</code>).
            </p>
          </div>

          <div className="sp-grid-3">
            {ROLE_ORDER.map((rk) => {
              const role = ROLES[rk];
              return (
                <article key={rk} className="sp-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <span className="sp-pill" style={{ background: role.accentBg, color: role.color, borderColor: role.color }}>{role.shortLabel}</span>
                      <code style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{role.workspace}</code>
                    </div>
                    <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '6px' }}>{role.label}</h3>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '12px' }}>{role.summary}</p>
                    <div style={{ fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '10px' }}>
                      {role.canList.map((item) => (
                        <div key={item} style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                          <CheckCircle2 size={14} style={{ color: 'var(--success)', flexShrink: 0, marginTop: '2px' }} />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {role.cannotList.map((item) => (
                        <div key={item} style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                          <Lock size={13} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }} />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {isShowcase ? (
                    <button type="button" className="sp-btn sp-btn-primary" style={{ width: '100%' }} onClick={() => handleLaunchRole(rk)}>
                      Entrar como {role.shortLabel} <ArrowRight size={15} />
                    </button>
                  ) : (
                    <Link to="/login" className="sp-btn ps-btn-primary" style={{ width: '100%' }}>
                      Iniciar Sesión ({role.shortLabel}) <ArrowRight size={15} />
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
