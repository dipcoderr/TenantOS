import { env } from './config/env.js';
import { connectMasterDb, closeMasterDb } from './db/masterConnection.js';
import { tenantConnectionPool } from './db/tenantConnectionPool.js';
import { startUsageSyncCron, stopUsageSyncCron } from './jobs/usageSyncCron.js';
import { createApp } from './app.js';

async function start() {
  await connectMasterDb();
  console.log(`[TenantOS] Connected to Master DB: ${env.masterMongoUri}`);

  startUsageSyncCron();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[TenantOS] API listening on http://localhost:${env.port}`);
    console.log(`[TenantOS] Wildcard base domains: ${env.baseDomains.join(', ')}`);
  });

  const shutdown = async () => {
    console.log('\n[TenantOS] Shutting down gracefully...');
    stopUsageSyncCron();
    server.close();
    await tenantConnectionPool.closeAll();
    await closeMasterDb();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[TenantOS] Failed to start server:', err);
  process.exit(1);
});
