'use client';
// ================================================================
// CodexCampus — Auth Store (Zustand)
// Session token is an HttpOnly cookie set by the backend.
// This store persists the user profile in localStorage (non-sensitive)
// and writes a readable cc_access=1 cookie so Next.js middleware can
// detect auth without reading the HttpOnly token.
// The raw JWT is intentionally NOT stored in localStorage.
// ================================================================
import { create } from 'zustand';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (user: User) => void;
  clearAuth: () => void;
  hydrate: () => void;
}

/** Write a lightweight readable cookie so Next.js middleware can detect auth.
 *  This is NOT a security token — the backend still validates the JWT cookie.
 *  Value is "1" so the middleware only checks presence, not content. */
function setAccessCookie() {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toUTCString();
  document.cookie = `cc_access=1; path=/; expires=${expires}; SameSite=Lax`;
}

function clearAccessCookie() {
  if (typeof document === 'undefined') return;
  document.cookie = 'cc_access=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
}

/** Read user profile synchronously from localStorage so the initial state
 *  already reflects the persisted session before any component renders. */
function getInitialAuth(): Pick<AuthState, 'user' | 'isAuthenticated'> {
  if (typeof window === 'undefined') return { user: null, isAuthenticated: false };
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return { user: null, isAuthenticated: false };
    const user = JSON.parse(raw) as User;
    setAccessCookie();
    return { user, isAuthenticated: true };
  } catch {
    localStorage.removeItem('user');
    clearAccessCookie();
    return { user: null, isAuthenticated: false };
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  ...getInitialAuth(),

  setAuth: (user) => {
    if (typeof window !== 'undefined') {
      // Store only the non-sensitive user profile, NOT the JWT
      localStorage.setItem('user', JSON.stringify(user));
      setAccessCookie();
    }
    set({ user, isAuthenticated: true });
  },

  clearAuth: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user');
      // Also clear the legacy token key in case it was left over from an old session
      localStorage.removeItem('token');
      clearAccessCookie();
    }
    set({ user: null, isAuthenticated: false });
  },

  hydrate: () => {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem('user');
    if (!raw) return;
    try {
      const user = JSON.parse(raw) as User;
      setAccessCookie();
      set({ user, isAuthenticated: true });
    } catch {
      localStorage.removeItem('user');
      clearAccessCookie();
    }
  },
}));
