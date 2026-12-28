import { handleSchedule } from '@vercel/schedules';
import { connectMasterDb } from '../src/db/masterConnection.js';
import { runUsageSyncOnce } from '../src/jobs/usageSyncCron.js';

/**
 * Private Vercel Schedule function (replaces in-process node-cron on Vercel).
 * Runs every 15 minutes to sync unsynced per-tenant API usage deltas to Stripe.
 */
export const POST = handleSchedule(async (metadata) => {
  await connectMasterDb();
  const summary = await runUsageSyncOnce({
    triggeredBy: `vercel-schedule:${metadata.name}:${metadata.executionId}`,
  });
  console.log(
    `[BillingSchedule] ${metadata.name} (${metadata.executionId}) processed ${summary.processedTenants} tenant(s).`
  );
});
