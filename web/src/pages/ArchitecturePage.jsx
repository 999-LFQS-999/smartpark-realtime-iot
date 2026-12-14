import { Link } from 'react-router-dom';
import { ROLES, ROLE_ORDER } from '../core/rbac.js';
import { ArrowLeft, Cpu, Radio, ShieldCheck, Container } from 'lucide-react';

export default function ArchitecturePage() {
  return (
    <div className="sp-page">
      <header className="sp-topbar">
        <div className="sp-topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Link to="/" className="sp-btn" style={{ padding: '6px 10px', background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.3)' }}>
              <ArrowLeft size={15} /> Volver
            </Link>
            <span className="sp-brand">Arquitectura <span style={{ color: '#00E5FF' }}>SmartPark Vision v2.0</span></span>
          </div>
          <Link to="/kiosko" className="sp-btn sp-btn-whatsapp" style={{ padding: '7px 14px' }}>Kiosko LED</Link>
        </div>
      </header>

      <main className="sp-container">
        <div className="sp-grid-3" style={{ marginBottom: '22px' }}>
          <div className="sp-card">
            <Radio size={22} style={{ color: '#00E5FF', marginBottom: '8px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>1. Nodos Edge Autónomos</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              <strong>ESP32</strong> controla servos de barreras con máquina de estados no bloqueante <code>millis()</code> y
              portal cautivo NVS; <strong>Arduino Uno</strong> lee sensores ultrasónicos HC-SR04, humo MQ-2 y temperatura LM35 vía USB Serial.
            </p>
          </div>
          <div className="sp-card">
            <Cpu size={22} style={{ color: '#00E676', marginBottom: '8px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>2. Servidor Central FastAPI + LPR</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Centraliza <strong>RapidOCR PP-OCRv4</strong> + Levenshtein (&le; 1), tickets QR de respaldo (<code>SP-...</code>),
              SQLite WAL, WebSockets en vivo, autenticación JWT HS256 y bitácora <code>audit_logs</code>.
            </p>
          </div>
          <div className="sp-card">
            <Container size={22} style={{ color: '#A855F7', marginBottom: '8px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>3. Dual-Mode: Render + Docker</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              En <code>VITE_APP_MODE=showcase</code> despliega en <strong>Render.com</strong> como Static Site instantáneo; en
              instalación física corre el contenedor completo API + WebSockets + SPA vía <code>docker compose up -d</code>.
            </p>
          </div>
        </div>

        <section className="sp-card">
          <h2 style={{ fontSize: '19px', fontWeight: 800, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={19} /> Matriz Oficial de Roles y Permisos (RBAC)
          </h2>
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>Rol</th>
                  <th>Workspace</th>
                  <th>Autorizado</th>
                  <th>Bloqueado (UI + API 403)</th>
                </tr>
              </thead>
              <tbody>
                {ROLE_ORDER.map((rk) => {
                  const r = ROLES[rk];
                  return (
                    <tr key={rk}>
                      <td><strong>{r.label}</strong></td>
                      <td><code>{r.workspace}</code></td>
                      <td>{r.canList.join(' · ')}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{r.cannotList.join(' · ')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
