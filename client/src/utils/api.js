import { resolveCurrentTenantHost } from './tenantHost';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getTokenKey(subdomain) {
  return `tenantos_jwt_${subdomain || 'global'}`;
}

export async function apiRequest(path, options = {}) {
  const tenantInfo = resolveCurrentTenantHost();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (tenantInfo.subdomain && !options.skipTenantHeader && !tenantInfo.isWildcardSubdomain) {
    headers['X-Tenant-Subdomain'] = tenantInfo.subdomain;
  }

  const token = options.token ?? localStorage.getItem(getTokenKey(tenantInfo.subdomain));
  if (token && !options.skipAuth) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    err.payload = data;
    throw err;
  }
  return data;
}
