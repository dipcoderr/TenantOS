const BASE_DOMAINS = ['tenantos.com', 'tenantos.local', 'lvh.me', 'localhost'];
const PAAS_HOST_SUFFIXES = ['.vercel.app', '.onrender.com', '.netlify.app'];
const RESERVED = new Set(['www', 'api', 'admin', 'app', 'platform', 'master', 'static', 'cdn', 'mail', 'docs']);

/**
 * Reads `window.location.host` to resolve the active tenant subdomain.
 * Examples:
 *  - acme.tenantos.com:443 -> { subdomain: "acme", source: "host" }
 *  - nova.lvh.me:5173      -> { subdomain: "nova", source: "host" }
 *  - acme.localhost:5173   -> { subdomain: "acme", source: "host" }
 *  - tenantos.vercel.app?tenant=acme -> { subdomain: "acme", source: "query" } (PaaS fallback)
 */
export function resolveCurrentTenantHost() {
  const host = window.location.hostname.toLowerCase();
  const isPaasHost = PAAS_HOST_SUFFIXES.some((s) => host.endsWith(s));

  if (host && !isPaasHost && !/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host !== '::1') {
    for (const base of BASE_DOMAINS) {
      if (host === base) break;
      const suffix = `.${base}`;
      if (host.endsWith(suffix)) {
        const sub = host.slice(0, -suffix.length);
        if (sub && !sub.includes('.') && !RESERVED.has(sub)) {
          return { subdomain: sub, source: 'host', isWildcardSubdomain: true, host: window.location.host };
        }
      }
    }

    const parts = host.split('.');
    if (parts.length >= 3 && !RESERVED.has(parts[0])) {
      return { subdomain: parts[0], source: 'host', isWildcardSubdomain: true, host: window.location.host };
    }
  }

  // Local dev convenience when accessed on bare localhost/127.0.0.1
  const params = new URLSearchParams(window.location.search);
  const queryTenant = params.get('tenant')?.trim().toLowerCase();
  if (queryTenant) {
    sessionStorage.setItem('tenantos_dev_subdomain', queryTenant);
    return { subdomain: queryTenant, source: 'query', isWildcardSubdomain: false, host: window.location.host };
  }

  const stored = sessionStorage.getItem('tenantos_dev_subdomain');
  if (stored) {
    return { subdomain: stored, source: 'session', isWildcardSubdomain: false, host: window.location.host };
  }

  return { subdomain: null, source: 'none', isWildcardSubdomain: false, host: window.location.host };
}

export function clearDevTenant() {
  sessionStorage.removeItem('tenantos_dev_subdomain');
}

export function buildTenantUrl(subdomain, path = '/') {
  const { protocol, port, hostname } = window.location;
  const portSuffix = port ? `:${port}` : '';
  const lower = hostname.toLowerCase();

  if (lower.endsWith('.lvh.me') || lower === 'lvh.me') {
    return `${protocol}//${subdomain}.lvh.me${portSuffix}${path}`;
  }
  if (lower.endsWith('.tenantos.local') || lower === 'tenantos.local') {
    return `${protocol}//${subdomain}.tenantos.local${portSuffix}${path}`;
  }
  if (lower.endsWith('.tenantos.com') || lower === 'tenantos.com') {
    return `${protocol}//${subdomain}.tenantos.com${portSuffix}${path}`;
  }
  // On bare localhost, support query fallback so users can click right into a workspace without editing /etc/hosts
  return `${protocol}//${hostname}${portSuffix}${path}?tenant=${encodeURIComponent(subdomain)}`;
}
