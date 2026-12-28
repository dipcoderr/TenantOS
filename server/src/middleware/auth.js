import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getMasterDb } from '../db/masterConnection.js';
import { getSecurityEventModel } from '../models/master/SecurityEvent.js';
import { serializePermissions } from '../rbac/engine.js';

export function signTenantJwt({ user, tenant, role }) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
      tenantId: tenant._id.toString(),
      subdomain: tenant.subdomain,
      dbName: tenant.dbName,
      roleId: role._id.toString(),
      roleSlug: role.slug,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
      issuer: 'tenantos',
      audience: tenant.subdomain,
    }
  );
}

/**
 * Verifies the Bearer JWT AND enforces strict cryptographic tenant binding.
 * Any attempt to reuse Tenant A's JWT against Tenant B's subdomain/DB is blocked with 403
 * and recorded in BOTH the master SecurityEvent log and the target tenant's AuditLog.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication token required.',
        code: 'AUTH_REQUIRED',
      });
    }

    const token = authHeader.slice(7).trim();
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { issuer: 'tenantos' });
    } catch (err) {
      return res.status(401).json({
        error: 'Invalid or expired authentication token.',
        code: 'TOKEN_INVALID',
      });
    }

    const reqTenantId = req.tenant._id.toString();
    const tenantMismatch =
      payload.tenantId !== reqTenantId ||
      payload.subdomain !== req.tenant.subdomain ||
      payload.dbName !== req.tenant.dbName ||
      payload.aud !== req.tenant.subdomain;

    if (tenantMismatch) {
      const reason = `Blocked cross-tenant JWT reuse: token bound to "${payload.subdomain}" (${payload.dbName}) attempted access on "${req.tenant.subdomain}" (${req.tenant.dbName}).`;

      // Record in master security log
      const SecurityEvent = getSecurityEventModel(getMasterDb());
      await SecurityEvent.create({
        type: 'CROSS_TENANT_ACCESS_BLOCKED',
        severity: 'critical',
        targetSubdomain: req.tenant.subdomain,
        tokenSubdomain: payload.subdomain || 'unknown',
        actorEmail: payload.email || 'unknown',
        ip: req.ip || '',
        path: req.originalUrl,
        method: req.method,
        reason,
      }).catch(() => {});

      // Record in target tenant's isolated audit log
      await req.tenantModels.AuditLog.create({
        actorEmail: payload.email || 'unknown',
        actorRole: payload.roleSlug || 'foreign-tenant',
        actorId: payload.sub || '',
        action: 'access',
        resource: 'tenant-boundary',
        outcome: 'denied',
        summary: reason,
        ip: req.ip || '',
        metadata: {
          tokenSubdomain: payload.subdomain,
          targetSubdomain: req.tenant.subdomain,
          path: req.originalUrl,
          method: req.method,
        },
      }).catch(() => {});

      return res.status(403).json({
        error: 'Cross-tenant access denied. Token does not belong to this workspace.',
        code: 'TENANT_MISMATCH',
        detail: {
          tokenTenant: payload.subdomain,
          targetTenant: req.tenant.subdomain,
        },
      });
    }

    // Load live user and role from THIS tenant's isolated database only
    const user = await req.tenantModels.User.findById(payload.sub);
    if (!user || user.status !== 'active') {
      return res.status(401).json({
        error: 'User account not found or inactive in this tenant workspace.',
        code: 'USER_INACTIVE',
      });
    }

    const role = await req.tenantModels.Role.findById(user.roleId);
    if (!role) {
      return res.status(403).json({
        error: 'Assigned role no longer exists in this tenant workspace.',
        code: 'ROLE_MISSING',
      });
    }

    req.auth = payload;
    req.user = user;
    req.role = role;
    req.permissions = serializePermissions(role);

    return next();
  } catch (err) {
    return next(err);
  }
}
