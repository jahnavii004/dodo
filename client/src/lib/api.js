const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5005/api/v1';

export function getToken() {
  return localStorage.getItem('qa_access_token') || '';
}

export function setToken(token) {
  if (token) localStorage.setItem('qa_access_token', token);
  else localStorage.removeItem('qa_access_token');
}

export async function apiRequest(path, { method = 'GET', body, isFormData = false, headers = {} } = {}) {
  const token = getToken();
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: reqHeaders,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.text();
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(json?.error?.message || `Request failed (${res.status})`);
    err.code = json?.error?.code || 'REQUEST_ERROR';
    err.status = res.status;
    err.details = json?.error?.details;
    throw err;
  }

  return json.data;
}

export const SERVER_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, '');
