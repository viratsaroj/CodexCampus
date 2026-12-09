// ================================================================
// CodexCampus — API Client
// Works in browser only ("use client" components).
// Auth strategy: HttpOnly cookie (cc_token) for new sessions +
//   localStorage Bearer token for legacy sessions.
// ================================================================

export const BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

/** Returns stored JWT only if valid and unexpired.
 *  NOTE: The JWT is no longer stored in localStorage for new sessions —
 *  it lives in the HttpOnly cc_token cookie.  This function is kept for
 *  backwards compatibility with any legacy session that still has the token
 *  in localStorage.  It returns null for all new sessions. */
export function getValidToken(): string | null {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1])) as { exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem('token');
      return null;
    }
    return token;
  } catch {
    localStorage.removeItem('token');
    return null;
  }
}

function handleAuthExpiry(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.dispatchEvent(new CustomEvent('open-login-modal'));
}

const getAuthHeaders = (): Record<string, string> => {
  const token = getValidToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

async function parseResponse<T>(r: Response): Promise<T> {
  const data = (await r.json()) as T & { error?: string };
  if (!r.ok) {
    if (r.status === 401) handleAuthExpiry();
    throw new Error(
      (data as { error?: string }).error ?? `Request failed (${r.status})`
    );
  }
  return data;
}

export const api = {
  get: <T = unknown>(path: string): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    }).then((r) => parseResponse<T>(r)),

  post: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
      credentials: 'include',
    }).then((r) => parseResponse<T>(r)),

  put: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
      credentials: 'include',
    }).then((r) => parseResponse<T>(r)),

  delete: <T = unknown>(path: string): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include',
    }).then((r) => parseResponse<T>(r)),

  publicPost: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'include',
    }).then((r) => parseResponse<T>(r)),

  postForm: <T = unknown>(path: string, formData: FormData): Promise<T> => {
    const token = getValidToken();
    return fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
      credentials: 'include',
    }).then((r) => parseResponse<T>(r));
  },
};

export default BASE_URL;
