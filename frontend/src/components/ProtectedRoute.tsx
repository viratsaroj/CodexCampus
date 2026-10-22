import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getValidToken } from '../utils/api';

const ProtectedRoute = () => {
  const token = getValidToken();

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
