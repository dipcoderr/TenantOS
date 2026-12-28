import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireFeature } from '../middleware/rbacGuard.js';
import { getMasterDb } from '../db/masterConnection.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { env } from '../config/env.js';

const router = Router();

router.use(authenticate);

const PLAN_CONFIG = {
  starter: { label: 'Starter', monthlyPriceUsd: 49, seatLimit: 10, apiQuota: 25000 },
  growth: { label: 'Growth', monthlyPriceUsd: 199, seatLimit: 25, apiQuota: 100000 },
  enterprise: { label: 'Enterprise', monthlyPriceUsd: 799, seatLimit: 250, apiQuota: 1000000 },
};

/**
 * GET /api/billing
 * Metered billing overview (Stripe-ready scaffold for Week 4).
 */
router.get(
  '/',
  requireFeature('meteredBilling'),
  requirePermission('billing', 'read'),
  async (req, res, next) => {
    try {
      const [activeUsers, projectCount] = await Promise.all([
        req.tenantModels.User.countDocuments({ status: 'active' }),
        req.tenantModels.Project.countDocuments(),
      ]);

      const billing = req.tenant.billing || {};
      const plan = PLAN_CONFIG[billing.plan] || PLAN_CONFIG.growth;

      res.json({
        stripeConfigured: Boolean(env.stripeSecretKey),
        billing: {
          plan: billing.plan || 'growth',
          planLabel: plan.label,
          monthlyPriceUsd: plan.monthlyPriceUsd,
          status: billing.status || 'active',
          stripeCustomerId: billing.stripeCustomerId || 'not_connected',
          usage: {
            seatsUsed: activeUsers,
            seatLimit: billing.monthlySeatLimit || plan.seatLimit,
            apiCallsUsed: billing.currentPeriodApiCalls || 0,
            apiQuota: billing.monthlyApiQuota || plan.apiQuota,
            projectsCount: projectCount,
          },
        },
        plans: PLAN_CONFIG,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/billing/plan
 * Requires granular permission "billing:edit" ("Can Edit Billing").
 * Updates local plan tier and is ready to wire into Stripe Subscription APIs.
 */
router.put(
  '/plan',
  requireFeature('meteredBilling'),
  requirePermission('billing', 'edit'),
  async (req, res, next) => {
    try {
      const planKey = String(req.body?.plan || '').toLowerCase();
      const plan = PLAN_CONFIG[planKey];
      if (!plan) {
        return res.status(400).json({ error: 'Invalid plan selected.', code: 'INVALID_PLAN' });
      }

      const Tenant = getTenantModel(getMasterDb());
      const updated = await Tenant.findByIdAndUpdate(
        req.tenant._id,
        {
          $set: {
            'billing.plan': planKey,
            'billing.monthlySeatLimit': plan.seatLimit,
            'billing.monthlyApiQuota': plan.apiQuota,
          },
        },
        { new: true }
      );

      await req.tenantModels.AuditLog.create({
        actorEmail: req.user.email,
        actorRole: req.role.name,
        actorId: req.user._id.toString(),
        action: 'edit',
        resource: 'billing',
        outcome: 'allowed',
        summary: `Changed subscription plan to "${plan.label}" ($${plan.monthlyPriceUsd}/mo).`,
        ip: req.ip || '',
      }).catch(() => {});

      res.json({
        billing: updated.billing,
        stripeMode: env.stripeSecretKey ? 'live-configured' : 'sandbox-ready',
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
