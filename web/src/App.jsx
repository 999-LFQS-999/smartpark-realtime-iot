import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ShowcaseLanding from './pages/ShowcaseLanding.jsx';
import PublicKioskPage from './pages/PublicKioskPage.jsx';
import ArchitecturePage from './pages/ArchitecturePage.jsx';
import LoginPage from './pages/LoginPage.jsx';

const AdminWorkspace = lazy(() => import('./workspaces/AdminWorkspace.jsx'));
const OperatorWorkspace = lazy(() => import('./workspaces/OperatorWorkspace.jsx'));
const FinanceWorkspace = lazy(() => import('./workspaces/FinanceWorkspace.jsx'));

function FallbackView() {
  return (
    <div className="sp-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px' }}>
      <div className="sp-card" style={{ fontWeight: 600 }}>Cargando módulo del workspace...</div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<FallbackView />}>
        <Routes>
          <Route path="/" element={<ShowcaseLanding />} />
          <Route path="/kiosko" element={<PublicKioskPage />} />
          <Route path="/arquitectura" element={<ArchitecturePage />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute workspace="/admin">
                <AdminWorkspace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/operador"
            element={
              <ProtectedRoute workspace="/operador">
                <OperatorWorkspace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finanzas"
            element={
              <ProtectedRoute workspace="/finanzas">
                <FinanceWorkspace />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
