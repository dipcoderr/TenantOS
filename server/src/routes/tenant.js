import { Router } from 'express';
import { getMasterDb } from '../db/masterConnection.js';
import { tenantConnectionPool } from '../db/tenantConnectionPool.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbacGuard.js';

const router = Router();

/**
 * GET /api/tenant/branding
 * Public endpoint for React ThemeContext to hydrate tenant logo, colors, and login screen branding
 * before the user logs in.
 */
router.get('/branding', (req, res) => {
  res.json({
    tenant: {
      id: req.tenant._id.toString(),
      name: req.tenant.name,
      subdomain: req.tenant.subdomain,
      branding: req.tenant.branding,
      featureFlags: req.tenant.featureFlags,
      isolationStrategy: req.tenant.isolationStrategy,
      status: req.tenant.status,
    },
    resolutionSource: req.tenantResolutionSource,
  });
});

/**
 * GET /api/tenant/context
 * Authenticated workspace summary showing active database isolation proof and connection stats.
 */
router.get('/context', authenticate, async (req, res, next) => {
  try {
    const [projectCount, userCount, roleCount, inviteCount, auditCount] = await Promise.all([
      req.tenantModels.Project.countDocuments(),
      req.tenantModels.User.countDocuments(),
      req.tenantModels.Role.countDocuments(),
      req.tenantModels.Invite.countDocuments({ status: 'pending' }),
      req.tenantModels.AuditLog.countDocuments(),
    ]);

    res.json({
      tenant: req.tenant,
      resolutionSource: req.tenantResolutionSource,
      database: {
        name: req.tenantDb.name,
        readyState: req.tenantDb.readyState,
        isolationStrategy: req.tenant.isolationStrategy,
      },
      counts: {
        projects: projectCount,
        users: userCount,
        roles: roleCount,
        pendingInvites: inviteCount,
        auditLogs: auditCount,
      },
      pool: {
        activeTenantCount: tenantConnectionPool.getStats().activeTenantCount,
        maxTenants: tenantConnectionPool.getStats().maxTenants,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/tenant/branding
 * Updates white-label branding configuration (primary color, tagline, logo URL, theme mode).
 */
router.put(
  '/branding',
  authenticate,
  requirePermission('branding', 'edit'),
  async (req, res, next) => {
    try {
      const allowed = [
        'companyName',
        'tagline',
        'logoUrl',
        'logoInitials',
        'primaryColor',
        'primaryHover',
        'accentColor',
        'surfaceTint',
        'themeMode',
      ];

      const update = {};
      for (const field of allowed) {
        if (req.body[field] !== undefined) {
          update[`branding.${field}`] = req.body[field];
        }
      }

      if (update['branding.companyName']) {
        update.name = String(update['branding.companyName']).trim();
      }

      const Tenant = getTenantModel(getMasterDb());
      const updated = await Tenant.findByIdAndUpdate(
        req.tenant._id,
        { $set: update },
        { new: true, runValidators: true }
      );

      await req.tenantModels.AuditLog.create({
        actorEmail: req.user.email,
        actorRole: req.role.name,
        actorId: req.user._id.toString(),
        action: 'edit',
        resource: 'branding',
        outcome: 'allowed',
        summary: `Updated white-label branding for "${req.tenant.subdomain}".`,
        ip: req.ip || '',
        metadata: { fields: Object.keys(update) },
      }).catch(() => {});

      res.json({ branding: updated.branding, name: updated.name });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/tenant/features
 * Toggles workspace-level feature flags dynamically.
 */
router.put(
  '/features',
  authenticate,
  requirePermission('features', 'edit'),
  async (req, res, next) => {
    try {
      const allowedFlags = [
        'customRoles',
        'auditLogs',
        'advancedAnalytics',
        'ssoSaml',
        'meteredBilling',
        'apiWebhooks',
      ];

      const update = {};
      for (const flag of allowedFlags) {
        if (typeof req.body[flag] === 'boolean') {
          update[`featureFlags.${flag}`] = req.body[flag];
        }
      }

      const Tenant = getTenantModel(getMasterDb());
      const updated = await Tenant.findByIdAndUpdate(
        req.tenant._id,
        { $set: update },
        { new: true }
      );

      await req.tenantModels.AuditLog.create({
        actorEmail: req.user.email,
        actorRole: req.role.name,
        actorId: req.user._id.toString(),
        action: 'edit',
        resource: 'features',
        outcome: 'allowed',
        summary: `Updated feature flags: ${Object.entries(req.body)
          .filter(([k]) => allowedFlags.includes(k))
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}.`,
        ip: req.ip || '',
      }).catch(() => {});

      res.json({ featureFlags: updated.featureFlags });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
