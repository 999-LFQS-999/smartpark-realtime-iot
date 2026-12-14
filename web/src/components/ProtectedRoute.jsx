import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { canAccessWorkspace, getDefaultRouteForRole } from '../core/rbac.js';

export default function ProtectedRoute({ workspace, children }) {
  const { user, isShowcase } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to={isShowcase ? '/' : '/login'} state={{ from: location.pathname }} replace />;
  }

  if (!canAccessWorkspace(user.role, workspace)) {
    return (
      <Navigate
        to={getDefaultRouteForRole(user.role)}
        state={{ deniedFrom: workspace, message: `Acceso denegado a ${workspace} para el rol "${user.role}".` }}
        replace
      />
    );
  }

  return children;
}
