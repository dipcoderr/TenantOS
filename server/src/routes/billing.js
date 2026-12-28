import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireFeature } from '../middleware/rbacGuard.js';
import { getMasterDb } from '../db/masterConnection.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { env } from '../config/env.js';
import { createPlanCheckoutSession, isStripeConfigured } from '../services/stripeService.js';
import { runUsageSyncOnce } from '../jobs/usageSyncCron.js';

const router = Router();

router.use(authenticate);

const PLAN_CONFIG = {
  starter: { label: 'Starter', monthlyPriceUsd: 49, seatLimit: 10, apiQuota: 25000 },
  growth: { label: 'Growth', monthlyPriceUsd: 199, seatLimit: 25, apiQuota: 100000 },
  enterprise: { label: 'Enterprise', monthlyPriceUsd: 799, seatLimit: 250, apiQuota: 1000000 },
};

/**
 * GET /api/billing
 * Metered billing overview including unsynced API usage delta, Stripe sync history, and cron schedule.
 */
router.get(
  '/',
  requireFeature('meteredBilling'),
  requirePermission('billing', 'read'),
  async (req, res, next) => {
    try {
      const Tenant = getTenantModel(getMasterDb());
      const [freshTenant, activeUsers, projectCount] = await Promise.all([
        Tenant.findById(req.tenant._id).lean(),
        req.tenantModels.User.countDocuments({ status: 'active' }),
        req.tenantModels.Project.countDocuments(),
      ]);

      const billing = freshTenant?.billing || {};
      const plan = PLAN_CONFIG[billing.plan] || PLAN_CONFIG.growth;

      res.json({
        stripeConfigured: isStripeConfigured(),
        cronSchedule: env.usageSyncCron,
        billing: {
          plan: billing.plan || 'growth',
          planLabel: plan.label,
          monthlyPriceUsd: plan.monthlyPriceUsd,
          status: billing.status || 'active',
          stripeCustomerId: billing.stripeCustomerId || `cus_sandbox_${req.tenant.subdomain}`,
          stripeMeterEventName: billing.stripeMeterEventName || env.stripeMeterEventName,
          lastUsageSyncAt: billing.lastUsageSyncAt || null,
          usage: {
            seatsUsed: activeUsers,
            seatLimit: billing.monthlySeatLimit || plan.seatLimit,
            apiCallsUsed: billing.currentPeriodApiCalls || 0,
            apiQuota: billing.monthlyApiQuota || plan.apiQuota,
            pendingUsageToSync: billing.pendingUsageToSync || 0,
            lastSyncedApiCalls: billing.lastSyncedApiCalls || 0,
            projectsCount: projectCount,
          },
          usageSyncHistory: [...(billing.usageSyncHistory || [])].reverse(),
        },
        plans: PLAN_CONFIG,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/billing/sync-usage
 * Manually triggers the metered usage sync job for this tenant (guarded by billing:edit).
 */
router.post(
  '/sync-usage',
  requireFeature('meteredBilling'),
  requirePermission('billing', 'edit'),
  async (req, res, next) => {
    try {
      const summary = await runUsageSyncOnce({
        tenantId: req.tenant._id,
        triggeredBy: req.user.email,
      });
      res.json(summary);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/billing/checkout
 * Starts a Stripe Checkout Session for a plan change when live keys are configured.
 */
router.post(
  '/checkout',
  requireFeature('meteredBilling'),
  requirePermission('billing', 'edit'),
  async (req, res, next) => {
    try {
      const planKey = String(req.body?.plan || '').toLowerCase();
      const plan = PLAN_CONFIG[planKey];
      if (!plan) {
        return res.status(400).json({ error: 'Invalid plan selected.', code: 'INVALID_PLAN' });
      }

      const session = await createPlanCheckoutSession({
        tenant: req.tenant,
        planKey,
        planConfig: plan,
        userEmail: req.user.email,
      });

      res.json({ checkout: session });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/billing/plan
 * Requires granular permission "billing:edit" ("Can Edit Billing").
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
        stripeMode: isStripeConfigured() ? 'stripe-live' : 'sandbox-simulated',
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
