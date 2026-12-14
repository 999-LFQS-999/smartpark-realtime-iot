import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useParking } from '../context/ParkingContext.jsx';
import { ROLES, ROLE_ORDER, canAccessWorkspace } from '../core/rbac.js';
import { ShieldCheck, RotateCcw, Sun, Moon, LogOut, Home, Cpu, Monitor } from 'lucide-react';

export default function WorkspaceShell({ title, subtitle, badgeText, children }) {
  const { user, isShowcase, loginWithRole, logout } = useAuth();
  const { theme, toggleTheme, resetDemo, state } = useParking();
  const location = useLocation();
  const navigate = useNavigate();

  const roleDef = ROLES[user?.role] || ROLES.admin;
  const visibleWorkspaces = ROLE_ORDER.map((r) => ROLES[r]).filter((def) =>
    canAccessWorkspace(user?.role, def.workspace)
  );

  const handleSwitch = async (nextRole) => {
    const u = await loginWithRole(nextRole);
    navigate(ROLES[u.role].workspace);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="sp-page">
      {isShowcase && (
        <div className="sp-showcase-ribbon sp-no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="sp-pill" style={{ background: 'rgba(0, 229, 255, 0.16)', color: '#00E5FF', borderColor: 'rgba(0, 229, 255, 0.35)' }}>
              <ShieldCheck size={14} /> MODO VITRINA INTERACTIVA (Render Demo)
            </span>
            <span style={{ color: '#CBD5E1' }}>Cambia de rol al instante para comprobar permisos y ventanas:</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <select
              aria-label="Cambiar rol demo"
              className="sp-select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: '12.5px', background: '#0F172A', color: '#F8FAFC', borderColor: '#334155' }}
              value={user?.role || ''}
              onChange={(e) => handleSwitch(e.target.value)}
            >
              {ROLE_ORDER.map((rk) => (
                <option key={rk} value={rk}>{ROLES[rk].label} ({ROLES[rk].workspace})</option>
              ))}
            </select>
            <button
              type="button"
              className="sp-btn"
              style={{ padding: '5px 10px', fontSize: '12px', background: '#1E293B', color: '#F8FAFC', borderColor: '#334155' }}
              onClick={resetDemo}
            >
              <RotateCcw size={13} /> Restaurar Demo
            </button>
          </div>
        </div>
      )}

      <header className="sp-topbar sp-no-print">
        <div className="sp-topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Link to="/" className="sp-brand">
              <span>Smart<span style={{ color: '#00E5FF' }}>Park</span> Vision</span>
            </Link>
            <span className="sp-pill" style={{ background: roleDef.accentBg, color: roleDef.color, borderColor: roleDef.color }}>
              {roleDef.shortLabel}
            </span>
            <span style={{ fontSize: '12px', color: '#94A3B8' }}>{state.tariffs?.nombreParqueo}</span>
          </div>

          <nav style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {visibleWorkspaces.map((ws) => {
              const active = location.pathname === ws.workspace;
              return (
                <Link
                  key={ws.workspace}
                  to={ws.workspace}
                  className="sp-btn"
                  style={{
                    padding: '6px 11px',
                    fontSize: '12.5px',
                    background: active ? 'rgba(0, 229, 255, 0.18)' : 'transparent',
                    color: active ? '#00E5FF' : '#CBD5E1',
                    borderColor: active ? '#00E5FF' : 'rgba(148, 163, 184, 0.25)',
                  }}
                >
                  {ws.shortLabel}
                </Link>
              );
            })}
            <Link to="/kiosko" className="sp-btn" style={{ padding: '6px 11px', fontSize: '12.5px', background: 'transparent', color: '#4ADE80', borderColor: 'rgba(0, 230, 118, 0.35)' }}>
              <Monitor size={14} /> Kiosko LED
            </Link>
            <Link to="/arquitectura" className="sp-btn" style={{ padding: '6px 11px', fontSize: '12.5px', background: 'transparent', color: '#CBD5E1', borderColor: 'rgba(148, 163, 184, 0.25)' }}>
              <Cpu size={14} /> Arquitectura
            </Link>
            <button
              type="button"
              className="sp-btn"
              onClick={toggleTheme}
              style={{ padding: '6px 10px', background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.25)' }}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <Link to="/" className="sp-btn" style={{ padding: '6px 10px', background: 'transparent', color: '#E2E8F0', borderColor: 'rgba(148, 163, 184, 0.25)' }}>
              <Home size={15} />
            </Link>
            <button type="button" className="sp-btn sp-btn-danger" onClick={handleLogout} style={{ padding: '6px 11px', fontSize: '12.5px' }}>
              <LogOut size={14} /> Salir
            </button>
          </nav>
        </div>
      </header>

      <main className="sp-container">
        {location.state?.deniedFrom && (
          <div className="sp-card sp-no-print" style={{ marginBottom: '18px', borderColor: 'var(--danger)', color: 'var(--danger)', fontWeight: 600 }}>
            {location.state.message}
          </div>
        )}

        <div className="sp-no-print" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px', marginBottom: '22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '26px', fontWeight: 800 }}>{title}</h1>
              {badgeText && <span className="sp-pill" style={{ background: roleDef.accentBg, color: roleDef.color }}>{badgeText}</span>}
            </div>
            {subtitle && <p style={{ color: 'var(--text-muted)', marginTop: '4px', fontSize: '14px' }}>{subtitle}</p>}
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Operador: <strong style={{ color: 'var(--text-main)' }}>{user?.name}</strong> (@{user?.username})
          </div>
        </div>

        {children}
      </main>
    </div>
  );
}
