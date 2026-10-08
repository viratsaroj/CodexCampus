import { Navigate, Outlet } from 'react-router-dom';

/**
 * AdminRoute — only allows superadmin role.
 * Any other authenticated user is silently redirected to /.
 * Unauthenticated users are also redirected to /.
 */
const AdminRoute = () => {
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
