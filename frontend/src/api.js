const API_BASE = import.meta.env.VITE_API_BASE || '/api';

const TOKEN_KEY = 'pulsecrm_access_token';
const REFRESH_KEY = 'pulsecrm_refresh_token';

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setTokens(access, refresh) {
  if (access) localStorage.setItem(TOKEN_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function refreshAccessToken() {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;
  try {
    const resp = await fetch(`${API_BASE}/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (data.access) {
      localStorage.setItem(TOKEN_KEY, data.access);
      return data.access;
    }
    return null;
  } catch {
    return null;
  }
}

export async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let resp = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (resp.status === 401 && token && !options._retried) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiRequest(path, {
        ...options,
        _retried: true,
        headers: { ...headers, Authorization: `Bearer ${nextToken}` },
      });
    }
    clearTokens();
  }

  const contentType = resp.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await resp.json() : null;

  if (!resp.ok) {
    const message =
      data?.detail ||
      data?.error ||
      (typeof data === 'object' && data !== null ? Object.values(data).flat().join(' ') : '') ||
      `Request failed (${resp.status})`;
    const error = new Error(message);
    error.status = resp.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const crmApi = {
  login: (username, password) =>
    apiRequest('/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (username, password, password2) =>
    apiRequest('/auth/register/', {
      method: 'POST',
      body: JSON.stringify({ username, password, password2 }),
    }),
  me: () => apiRequest('/auth/me/'),
  users: () => apiRequest('/auth/users/'),
  dashboard: () => apiRequest('/dashboard/'),

  customers: (params = '') => apiRequest(`/customers/${params}`),
  customerDossier: (id) => apiRequest(`/customers/${id}/dossier/`),
  createCustomer: (payload) =>
    apiRequest('/customers/', { method: 'POST', body: JSON.stringify(payload) }),
  updateCustomer: (id, payload) =>
    apiRequest(`/customers/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCustomer: (id) =>
    apiRequest(`/customers/${id}/`, { method: 'DELETE' }),

  leads: (params = '') => apiRequest(`/leads/${params}`),
  createLead: (payload) =>
    apiRequest('/leads/', { method: 'POST', body: JSON.stringify(payload) }),
  updateLead: (id, payload) =>
    apiRequest(`/leads/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteLead: (id) =>
    apiRequest(`/leads/${id}/`, { method: 'DELETE' }),

  followups: () => apiRequest('/followups/'),
  createFollowUp: (payload) =>
    apiRequest('/followups/', { method: 'POST', body: JSON.stringify(payload) }),
  updateFollowUp: (id, payload) =>
    apiRequest(`/followups/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteFollowUp: (id) =>
    apiRequest(`/followups/${id}/`, { method: 'DELETE' }),

  sendEmail: (payload) =>
    apiRequest('/email/send/', { method: 'POST', body: JSON.stringify(payload) }),

  agentChat: (message, threadId) =>
    apiRequest('/agent/chat/', {
      method: 'POST',
      body: JSON.stringify({ message, thread_id: threadId }),
    }),
  agentReset: () =>
    apiRequest('/agent/reset/', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
