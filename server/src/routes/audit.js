import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireFeature } from '../middleware/rbacGuard.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requireFeature('auditLogs'),
  requirePermission('audit', 'read'),
  async (req, res, next) => {
    try {
      const limit = Math.min(Number(req.query.limit || 50), 200);
      const outcome = req.query.outcome;
      const query = outcome ? { outcome } : {};

      const logs = await req.tenantModels.AuditLog.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      res.json({
        database: req.tenantDb.name,
        logs: logs.map((l) => ({ ...l, id: l._id.toString() })),
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
