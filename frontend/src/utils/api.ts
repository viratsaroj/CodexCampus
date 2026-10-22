// Central API helper — reads base URL from env so it works both locally and in production.
// In development: VITE_API_URL is not set so it falls back to localhost:5000
// In production (Vercel): set VITE_API_URL=https://your-render-app.onrender.com
//
// Auth strategy (dual-mode, fully backwards-compatible):
//   New sessions  — server sets an HttpOnly cookie (cc_token) on login/register.
//                   credentials:'include' makes the browser send it automatically.
//                   JS never touches it — immune to XSS token theft.
//   Legacy sessions — token may still be in localStorage from before this change.
//                   getValidToken() returns it and getAuthHeaders() attaches it as
//                   Bearer so the old code path keeps working until the next login.

const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

/**
 * Returns the stored JWT only if it exists and has not expired.
 * If it is expired (or malformed) the token + user are cleared from
 * localStorage immediately so the rest of the app sees a logged-out state.
 *
 * NOTE: with HttpOnly cookies this will return null for new sessions — that's
 * fine because credentials:'include' in every fetch call sends the cookie automatically.
 */
export function getValidToken(): string | null {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1])) as { exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      return null;
    }
    return token;
  } catch {
    // Malformed token — treat as absent
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return null;
  }
}

/** Clears auth state and fires the login modal event. */
function handleAuthExpiry(): void {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.dispatchEvent(new CustomEvent('open-login-modal'));
}

/**
 * Build Authorization header only when a localStorage token exists (legacy path).
 * New sessions rely on the HttpOnly cookie — no header needed.
 */
const getAuthHeaders = (): Record<string, string> => {
  const token = getValidToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Throws a plain Error with the server's error message when the response is not ok.
// A 401 from the server additionally clears stale credentials and fires the login modal.
async function parseResponse<T>(r: Response): Promise<T> {
  const data = await r.json() as T & { error?: string };
  if (!r.ok) {
    if (r.status === 401) {
      handleAuthExpiry();
    }
    throw new Error((data as { error?: string }).error ?? `Request failed (${r.status})`);
  }
  return data;
}

// credentials: 'include' is set on every request so the browser automatically
// attaches the HttpOnly cc_token cookie for authenticated routes.
export const api = {
  get: <T = unknown>(path: string): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    }).then(r => parseResponse<T>(r)),

  post: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
      credentials: 'include',
    }).then(r => parseResponse<T>(r)),

  put: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
      credentials: 'include',
    }).then(r => parseResponse<T>(r)),

  delete: <T = unknown>(path: string): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include',
    }).then(r => parseResponse<T>(r)),

  // Public post — no auth header (used for request-college)
  publicPost: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'include',
    }).then(r => parseResponse<T>(r)),

  // Multipart form upload — Bearer token but NO Content-Type (browser sets multipart boundary)
  postForm: <T = unknown>(path: string, formData: FormData): Promise<T> => {
    const token = getValidToken();
    return fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
      credentials: 'include',
    }).then(r => parseResponse<T>(r));
  },
};

export default BASE_URL;
