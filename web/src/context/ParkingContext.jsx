import { createContext, useContext, useEffect, useState } from 'react';
import { demoAdapter, IS_SHOWCASE } from '../repositories/index.js';
import { useAuth } from './AuthContext.jsx';

const THEME_KEY = 'smartpark_v2_theme';
const ParkingContext = createContext(null);

export function ParkingProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState(() => demoAdapter.getState());
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const runMutation = async (fn) => {
    if (!IS_SHOWCASE) throw new Error('Requiere backend FastAPI activo en producción.');
    const next = await fn();
    setState(next);
    return next;
  };

  const actions = {
    toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
    resetDemo: () => setState(demoAdapter.resetDemo()),
    openShift: (montoInicial) => runMutation(() => demoAdapter.openShift({ user, montoInicial })),
    closeShift: (shiftId, efectivoDeclarado) =>
      runMutation(() => demoAdapter.closeShift({ user, shiftId, efectivoDeclarado })),
    registerEntry: async (placa) => {
      const { state: next, record } = await demoAdapter.registerEntry({ user, placa });
      setState(next);
      return record;
    },
    registerExit: async (payload) => {
      const { state: next, record, matchInfo } = await demoAdapter.registerExit({ user, ...payload });
      setState(next);
      return { record, matchInfo };
    },
    manualBarrier: (gate, action, reason) =>
      runMutation(() => demoAdapter.manualBarrier({ user, gate, action, reason })),
    updateTariffs: (patch) => runMutation(() => demoAdapter.updateTariffs({ user, patch })),
    addVipPass: (payload) => runMutation(() => demoAdapter.addVipPass({ user, ...payload })),
    removeVipPass: (vipId) => runMutation(() => demoAdapter.removeVipPass({ user, vipId })),
    simulateTelemetry: (humoMq2, tempC) =>
      runMutation(() => demoAdapter.simulateTelemetry({ user, humoMq2, tempC })),
  };

  return (
    <ParkingContext.Provider value={{ state, theme, ...actions }}>
      {children}
    </ParkingContext.Provider>
  );
}

export function useParking() {
  const ctx = useContext(ParkingContext);
  if (!ctx) throw new Error('useParking must be used inside ParkingProvider');
  return ctx;
}
