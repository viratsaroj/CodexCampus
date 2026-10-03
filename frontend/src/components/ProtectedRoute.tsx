import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';

const ProtectedRoute = () => {
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
    }
  }, [token]);

  if (!token) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
