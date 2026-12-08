import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getValidToken } from '../utils/api';

const ProtectedRoute = () => {
  // getValidToken() clears any expired legacy tokens as a side-effect.
  // For new sessions (HttpOnly cookie), token is null but user is in localStorage.
  getValidToken();
  const isLoggedIn = !!localStorage.getItem('user');

  useEffect(() => {
    if (!isLoggedIn) {
      window.dispatchEvent(new CustomEvent('open-login-modal'));
    }
  }, [isLoggedIn]);

  if (!isLoggedIn) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
