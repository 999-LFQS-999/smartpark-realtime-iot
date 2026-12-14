import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES, ROLE_ORDER, getDefaultRouteForRole } from '../core/rbac.js';
import { KeyRound, ShieldAlert, ArrowLeft, Sparkles } from 'lucide-react';

export default function LoginPage() {
  const { isShowcase, loginWithCredentials, loginWithRole } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await loginWithCredentials(username, password);
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Credenciales inválidas.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuick = async (rk) => {
    const user = await loginWithRole(rk);
    navigate(getDefaultRouteForRole(user.role), { replace: true });
  };

  return (
    <div className="sp-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div className="sp-card" style={{ width: '100%', maxWidth: '450px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <Link to="/" className="sp-btn" style={{ padding: '6px 10px', fontSize: '12.5px' }}>
            <ArrowLeft size={14} /> Portada
          </Link>
          <span className="sp-pill" style={{ background: 'rgba(0, 229, 255, 0.14)', color: '#00E5FF' }}>
            {isShowcase ? 'Modo Vitrina' : 'Modo Producción'}
          </span>
        </div>

        <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '4px' }}>SmartPark Vision</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '13.5px', marginBottom: '20px' }}>
          Inicia sesión con tu rol operativo o administrativo.
        </p>

        {error && (
          <div className="sp-card" style={{ marginBottom: '14px', padding: '10px', borderColor: 'var(--danger)', color: 'var(--danger)', display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px' }}>
            <ShieldAlert size={16} /> <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input className="sp-input" placeholder="Usuario (admin, operador, finanzas)" value={username} onChange={(e) => setUsername(e.target.value)} required />
          <input type="password" className="sp-input" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required={!isShowcase} />
          <button type="submit" className="sp-btn sp-btn-primary" disabled={loading}>
            <KeyRound size={15} /> {loading ? 'Validando...' : 'Ingresar'}
          </button>
        </form>

        {isShowcase && (
          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', gap: '6px', alignItems: 'center' }}>
              <Sparkles size={14} /> Acceso rápido Demo:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {ROLE_ORDER.map((rk) => (
                <button key={rk} type="button" className="sp-btn" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => handleQuick(rk)}>
                  {ROLES[rk].shortLabel}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
