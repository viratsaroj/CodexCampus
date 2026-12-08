import { Navigate, Outlet } from 'react-router-dom';
import { getValidToken } from '../utils/api';

/**
 * AdminRoute — only allows superadmin role.
 * Any other authenticated user is silently redirected to /.
 * Unauthenticated users are also redirected to /.
 *
 * Auth is dual-mode:
 *   - Legacy sessions: JWT in localStorage (getValidToken returns it)
 *   - New sessions: HttpOnly cookie (getValidToken returns null, but user
 *     object is still in localStorage from login response)
 * We accept either — if the user object says superadmin we let them through.
 * The actual API calls are protected server-side by requireSuperAdmin middleware.
 */
const AdminRoute = () => {
  // getValidToken() clears expired legacy tokens; ignore null for cookie sessions
  getValidToken();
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
