import { env, RESERVED_SUBDOMAINS } from '../config/env.js';
import { getMasterDb } from '../db/masterConnection.js';
import { tenantConnectionPool } from '../db/tenantConnectionPool.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { getTenantModels } from '../models/tenant/schemas.js';

/**
 * Extracts tenant subdomain from HTTP Host header.
 * Examples:
 *  - company-a.tenantos.com       -> "company-a"
 *  - acme.tenantos.local:4000     -> "acme"
 *  - acme.lvh.me:5173             -> "acme"
 *  - acme.localhost:5173          -> "acme"
 *  - localhost:4000               -> null
 */
const PAAS_HOST_SUFFIXES = ['.onrender.com', '.vercel.app', '.netlify.app', '.railway.app'];

export function extractSubdomainFromHost(rawHost = '') {
  const host = String(rawHost).split(':')[0].trim().toLowerCase();
  if (!host || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host === '::1') {
    return null;
  }

  // Avoid treating default PaaS service hostnames (e.g. tenantos-api.onrender.com) as a tenant subdomain
  if (PAAS_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    return null;
  }

  for (const base of env.baseDomains) {
    if (host === base) return null;
    const suffix = `.${base}`;
    if (host.endsWith(suffix)) {
      const sub = host.slice(0, -suffix.length);
      // Only accept first-level tenant subdomains (reject nested foo.bar.tenantos.com or reserved names)
      if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) {
        return null;
      }
      return sub;
    }
  }

  // Fallback generic parsing for custom domains like acme.example.com
  const parts = host.split('.');
  if (parts.length >= 3) {
    const candidate = parts[0];
    if (!RESERVED_SUBDOMAINS.has(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Express middleware that resolves tenant context dynamically, fetches the tenant record
 * from the Master DB, acquires its isolated MongoDB connection pool handle, and attaches
 * `req.tenant`, `req.tenantDb`, and `req.tenantModels`.
 */
export async function resolveTenant(req, res, next) {
  try {
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || '';
    const hostSubdomain = extractSubdomainFromHost(hostHeader);

    let headerSubdomain = null;
    if (env.allowHeaderTenantFallback && req.headers['x-tenant-subdomain']) {
      headerSubdomain = String(req.headers['x-tenant-subdomain']).trim().toLowerCase();
    }

    // Security rule: If a real subdomain exists in the Host header, it ALWAYS wins over X-Tenant-Subdomain
    // so an attacker on tenant-b.tenantos.com cannot spoof X-Tenant-Subdomain: tenant-a.
    const subdomain = hostSubdomain || headerSubdomain;
    const resolutionSource = hostSubdomain ? 'subdomain' : headerSubdomain ? 'header' : 'none';

    if (!subdomain) {
      return res.status(400).json({
        error: 'Tenant subdomain could not be resolved from host.',
        code: 'TENANT_MISSING',
        hint: 'Access via <tenant>.lvh.me / <tenant>.tenantos.com or pass X-Tenant-Subdomain in local dev.',
      });
    }

    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain)) {
      return res.status(400).json({
        error: 'Invalid tenant subdomain format.',
        code: 'TENANT_INVALID',
      });
    }

    const masterDb = getMasterDb();
    const Tenant = getTenantModel(masterDb);

    // Include dbUri strictly server-side so the connection pool can route to dedicated clusters/DBs
    const tenant = await Tenant.findOne({ subdomain }).select('+dbUri');
    if (!tenant) {
      return res.status(404).json({
        error: `Workspace "${subdomain}" was not found.`,
        code: 'TENANT_NOT_FOUND',
      });
    }

    if (tenant.status !== 'active') {
      return res.status(403).json({
        error: `Workspace "${subdomain}" is currently ${tenant.status}.`,
        code: 'TENANT_INACTIVE',
      });
    }

    const tenantDb = await tenantConnectionPool.getConnection(tenant);
    const tenantModels = getTenantModels(tenantDb);

    // Strip dbUri before exposing tenant on req
    const safeTenant = tenant.toObject();
    delete safeTenant.dbUri;

    req.tenantDoc = tenant;
    req.tenant = safeTenant;
    req.tenantResolutionSource = resolutionSource;
    req.tenantDb = tenantDb;
    req.tenantModels = tenantModels;

    // Best-effort metered API call counter increment (both cumulative & unsynced delta for Stripe cron)
    Tenant.updateOne(
      { _id: tenant._id },
      {
        $inc: {
          'billing.currentPeriodApiCalls': 1,
          'billing.pendingUsageToSync': 1,
        },
      }
    ).catch(() => {});

    return next();
  } catch (err) {
    return next(err);
  }
}
