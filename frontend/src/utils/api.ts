// Central API helper — reads base URL from env so it works both locally and in production.
// In development: VITE_API_URL is not set so it falls back to localhost:5000
// In production (Vercel): set VITE_API_URL=https://your-render-app.onrender.com

const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Throws a plain Error with the server's error message when the response is not ok,
// so callers can catch it the same way for both network errors and API errors.
async function parseResponse<T>(r: Response): Promise<T> {
  const data = await r.json() as T & { error?: string };
  if (!r.ok) {
    throw new Error((data as { error?: string }).error ?? `Request failed (${r.status})`);
  }
  return data;
}

export const api = {
  get: <T = unknown>(path: string): Promise<T> =>
    fetch(`${BASE_URL}${path}`, { headers: getAuthHeaders() }).then(r => parseResponse<T>(r)),

  post: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
    }).then(r => parseResponse<T>(r)),

  put: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
    }).then(r => parseResponse<T>(r)),

  delete: <T = unknown>(path: string): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }).then(r => parseResponse<T>(r)),

  // Public post — no auth header (used for request-college)
  publicPost: <T = unknown>(path: string, body: unknown): Promise<T> =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(r => parseResponse<T>(r)),

  // Multipart form upload — Bearer token but NO Content-Type (browser sets multipart boundary)
  postForm: <T = unknown>(path: string, formData: FormData): Promise<T> => {
    const token = localStorage.getItem('token');
    return fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    }).then(r => parseResponse<T>(r));
  },
};

export default BASE_URL;
