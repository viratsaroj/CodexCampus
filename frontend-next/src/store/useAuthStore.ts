'use client';
// ================================================================
// CodexCampus — Auth Store (Zustand)
// Replaces the old localStorage + window.location.reload() pattern
// ================================================================
import { create } from 'zustand';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string) => void;
  clearAuth: () => void;
  hydrate: () => void;
}

/** Write a lightweight readable cookie so Next.js middleware can detect auth.
 *  This is NOT a security token — the backend still validates the JWT.
 *  Value is "1" so the middleware only checks presence, not content. */
function setAccessCookie() {
  if (typeof document === 'undefined') return;
  // 7-day expiry, matches JWT lifetime
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `cc_access=1; path=/; expires=${expires}; SameSite=Lax`;
}

function clearAccessCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = 'cc_access=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
}

/** Read auth synchronously from localStorage so that the initial state
 *  already reflects the persisted session before any component renders.
 *  Falls back to null/false when running server-side or when no session exists. */
function getInitialAuth(): Pick<AuthState, 'user' | 'token' | 'isAuthenticated'> {
  if (typeof window === 'undefined') return { user: null, token: null, isAuthenticated: false };
  try {
    const token = localStorage.getItem('token');
    const raw = localStorage.getItem('user');
    if (!token || !raw) return { user: null, token: null, isAuthenticated: false };
    const payload = JSON.parse(atob(token.split('.')[1])) as { exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      clearAccessCookie();
      return { user: null, token: null, isAuthenticated: false };
    }
    const user = JSON.parse(raw) as User;
    // Ensure the access cookie is present on page refresh (e.g. after a hard reload)
    setAccessCookie();
    return { user, token, isAuthenticated: true };
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    clearAccessCookie();
    return { user: null, token: null, isAuthenticated: false };
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  ...getInitialAuth(),

  setAuth: (user, token) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      setAccessCookie();
    }
    set({ user, token, isAuthenticated: true });
  },

  clearAuth: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      clearAccessCookie();
    }
    set({ user: null, token: null, isAuthenticated: false });
  },

  hydrate: () => {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!raw || !token) return;
    try {
      // Validate token expiry
      const payload = JSON.parse(atob(token.split('.')[1])) as { exp?: number };
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        clearAccessCookie();
        return;
      }
      const user = JSON.parse(raw) as User;
      setAccessCookie();
      set({ user, token, isAuthenticated: true });
    } catch {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      clearAccessCookie();
    }
  },
}));
