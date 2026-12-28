import { evaluatePermission } from '../rbac/engine.js';

/**
 * Guards an Express route with dynamic Subject -> Action -> Resource verification.
 */
export function requirePermission(resource, action) {
  return async (req, res, next) => {
    const decision = evaluatePermission(req.role, resource, action);

    if (!decision.allowed) {
      await req.tenantModels.AuditLog.create({
        actorEmail: req.user?.email || 'unknown',
        actorRole: req.role?.name || 'none',
        actorId: req.user?._id?.toString() || '',
        action,
        resource,
        outcome: 'denied',
        summary: `RBAC denied ${req.user?.email} (${req.role?.name}) from "${resource}:${action}" on ${req.method} ${req.originalUrl}`,
        ip: req.ip || '',
      }).catch(() => {});

      return res.status(403).json({
        error: decision.reason,
        code: 'RBAC_FORBIDDEN',
        requiredPermission: `${resource}:${action}`,
        currentRole: req.role?.name || null,
      });
    }

    req.matchedPermission = decision.matchedRule;
    return next();
  };
}

/**
 * Guards an Express route by tenant-level feature flag.
 */
export function requireFeature(flagName) {
  return (req, res, next) => {
    const enabled = Boolean(req.tenant?.featureFlags?.[flagName]);
    if (!enabled) {
      return res.status(403).json({
        error: `Feature "${flagName}" is disabled for workspace "${req.tenant?.subdomain}".`,
        code: 'FEATURE_DISABLED',
        featureFlag: flagName,
      });
    }
    return next();
  };
}
