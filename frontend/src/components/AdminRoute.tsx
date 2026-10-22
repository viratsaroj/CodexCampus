import { Navigate, Outlet } from 'react-router-dom';
import { getValidToken } from '../utils/api';

/**
 * AdminRoute — only allows superadmin role.
 * Any other authenticated user is silently redirected to /.
 * Unauthenticated users (including expired tokens) are also redirected to /.
 */
const AdminRoute = () => {
  // Validate the token first — expired tokens are cleared by getValidToken()
  const token = getValidToken();
  if (!token) return <Navigate to="/" replace />;
  try {
    const raw = localStorage.getItem('user');
    const user = raw ? JSON.parse(raw) : null;
    if (user?.role === 'superadmin') return <Outlet />;
  } catch {
    // parse failure → not superadmin
  }
  return <Navigate to="/" replace />;
};

export default AdminRoute;
