// Default: the API on the same machine that serves the web app, so the shop phone on the
// same Wi-Fi reaches it too (e.g. http://192.168.1.10:5173 -> http://192.168.1.10:8000/api).
// Production build (e.g. Vercel): the API is on the same site under /api.
const API_URL = import.meta.env.VITE_API_URL
    || (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:8000/api` : '/api');

export async function request(path, { method = 'GET', body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    const result = await response.json();

    if (!response.ok) {
        const error = new Error(result.error || 'Request failed');
        error.status = response.status;
        throw error;
    }

    return result;
}
