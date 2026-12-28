import cron from 'node-cron';
import { env } from '../config/env.js';
import { getMasterDb } from '../db/masterConnection.js';
import { tenantConnectionPool } from '../db/tenantConnectionPool.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { getTenantModels } from '../models/tenant/schemas.js';
import { reportMeteredApiUsage } from '../services/stripeService.js';

let scheduledTask = null;
let isRunning = false;

/**
 * Syncs unsynced metered API call deltas for one tenant or all active tenants.
 * Uses atomic decrement so concurrent API requests arriving during sync are never lost.
 */
export async function runUsageSyncOnce({ tenantId = null, triggeredBy = 'cron' } = {}) {
  const masterDb = getMasterDb();
  const Tenant = getTenantModel(masterDb);

  const filter = {
    status: 'active',
    'featureFlags.meteredBilling': true,
    'billing.pendingUsageToSync': { $gt: 0 },
  };
  if (tenantId) {
    filter._id = tenantId;
  }

  const tenants = await Tenant.find(filter).select('+dbUri');
  const results = [];

  for (const tenant of tenants) {
    const quantity = tenant.billing?.pendingUsageToSync || 0;
    if (quantity <= 0) continue;

    const idempotencyKey = `tenantos-usage-${tenant.subdomain}-${Date.now()}-${quantity}`;
    try {
      const report = await reportMeteredApiUsage({
        tenant,
        quantity,
        idempotencyKey,
      });

      const syncedAt = new Date();
      await Tenant.updateOne(
        { _id: tenant._id },
        {
          $inc: {
            'billing.pendingUsageToSync': -quantity,
            'billing.lastSyncedApiCalls': quantity,
          },
          $set: {
            'billing.lastUsageSyncAt': syncedAt,
            'billing.stripeCustomerId': tenant.billing?.stripeCustomerId || report.customerId,
          },
          $push: {
            'billing.usageSyncHistory': {
              $each: [
                {
                  syncedAt,
                  quantity,
                  mode: report.mode,
                  stripeEventId: report.stripeEventId,
                  status: 'succeeded',
                },
              ],
              $slice: -20,
            },
          },
        }
      );

      // Write sync confirmation into the tenant's isolated AuditLog
      const tenantConn = await tenantConnectionPool.getConnection(tenant);
      const { AuditLog } = getTenantModels(tenantConn);
      await AuditLog.create({
        actorEmail: triggeredBy === 'cron' ? 'billing-cron@tenantos.io' : triggeredBy,
        actorRole: triggeredBy === 'cron' ? 'System' : 'Admin',
        action: 'sync-usage',
        resource: 'billing',
        outcome: 'system',
        summary: `Synced ${quantity} metered API call(s) to Stripe (${report.mode}, event ${report.stripeEventId}).`,
        metadata: { quantity, mode: report.mode, stripeEventId: report.stripeEventId, triggeredBy },
      }).catch(() => {});

      results.push({
        subdomain: tenant.subdomain,
        quantity,
        status: 'succeeded',
        mode: report.mode,
        stripeEventId: report.stripeEventId,
        syncedAt: syncedAt.toISOString(),
      });
    } catch (err) {
      await Tenant.updateOne(
        { _id: tenant._id },
        {
          $push: {
            'billing.usageSyncHistory': {
              $each: [
                {
                  syncedAt: new Date(),
                  quantity,
                  mode: 'stripe-live',
                  status: 'failed',
                  error: err.message,
                },
              ],
              $slice: -20,
            },
          },
        }
      ).catch(() => {});

      results.push({
        subdomain: tenant.subdomain,
        quantity,
        status: 'failed',
        error: err.message,
      });
    }
  }

  return {
    schedule: env.usageSyncCron,
    triggeredBy,
    processedTenants: results.length,
    results,
  };
}

export function startUsageSyncCron() {
  if (scheduledTask) return scheduledTask;

  const schedule = cron.validate(env.usageSyncCron) ? env.usageSyncCron : '*/15 * * * *';
  scheduledTask = cron.schedule(schedule, async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      const summary = await runUsageSyncOnce({ triggeredBy: 'cron' });
      if (summary.processedTenants > 0) {
        console.log(`[BillingCron] Synced metered usage for ${summary.processedTenants} tenant(s).`);
      }
    } catch (err) {
      console.error('[BillingCron] Usage sync failed:', err.message);
    } finally {
      isRunning = false;
    }
  });

  console.log(`[BillingCron] Scheduled metered usage sync with cron "${schedule}"`);
  return scheduledTask;
}

export function stopUsageSyncCron() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}
