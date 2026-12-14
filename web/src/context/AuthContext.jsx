import { createContext, useContext, useState } from 'react';
import { IS_SHOWCASE, demoAdapter, apiAdapter } from '../repositories/index.js';
import { canAccessWorkspace, getDefaultRouteForRole } from '../core/rbac.js';

const AUTH_KEY = 'smartpark_v2_active_user';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const storage = IS_SHOWCASE ? localStorage : sessionStorage;
      const saved = storage.getItem(AUTH_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const persistUser = (u) => {
    const storage = IS_SHOWCASE ? localStorage : sessionStorage;
    if (u) storage.setItem(AUTH_KEY, JSON.stringify(u));
    else storage.removeItem(AUTH_KEY);
    setUser(u);
  };

  const loginWithRole = async (role) => {
    if (!IS_SHOWCASE) throw new Error('Solo disponible en Modo Vitrina.');
    const res = await demoAdapter.login({ roleHint: role });
    persistUser(res.user);
    return res.user;
  };

  const loginWithCredentials = async (username, password) => {
    if (IS_SHOWCASE) {
      const res = await demoAdapter.login({ username });
      persistUser(res.user);
      return res.user;
    }
    const res = await apiAdapter.login({ username, password });
    persistUser(res.user);
    return res.user;
  };

  const logout = () => {
    if (!IS_SHOWCASE) apiAdapter.clearSession();
    persistUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isShowcase: IS_SHOWCASE,
        loginWithRole,
        loginWithCredentials,
        logout,
        canAccessWorkspace: (ws) => canAccessWorkspace(user?.role, ws),
        defaultRoute: getDefaultRouteForRole(user?.role),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
