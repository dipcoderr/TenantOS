import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectMasterDb, closeMasterDb } from '../db/masterConnection.js';
import { tenantConnectionPool } from '../db/tenantConnectionPool.js';
import { runSeed } from '../seed.js';
import { runUsageSyncOnce } from '../jobs/usageSyncCron.js';

const DEMO_PASSWORD = 'Password123!';

describe('TenantOS Multi-Tenant Isolation & RBAC Security Audit', () => {
  let app;
  let acmeAdminToken;
  let novaAdminToken;
  let alexInNovaToken;
  let acmeProjectId;

  before(async () => {
    await connectMasterDb();
    await runSeed();
    app = createApp();
  });

  after(async () => {
    await tenantConnectionPool.closeAll();
    await closeMasterDb();
  });

  it('Week 1: resolves tenants dynamically from wildcard subdomains', async () => {
    const acmeRes = await request(app)
      .get('/api/tenant/branding')
      .set('Host', 'acme.tenantos.com');
    assert.equal(acmeRes.status, 200);
    assert.equal(acmeRes.body.tenant.subdomain, 'acme');
    assert.equal(acmeRes.body.tenant.branding.primaryColor, '#2563EB');
    assert.equal(acmeRes.body.resolutionSource, 'subdomain');

    const novaRes = await request(app)
      .get('/api/tenant/branding')
      .set('Host', 'nova.tenantos.com');
    assert.equal(novaRes.status, 200);
    assert.equal(novaRes.body.tenant.subdomain, 'nova');
    assert.equal(novaRes.body.tenant.branding.primaryColor, '#059669');
    assert.equal(novaRes.body.resolutionSource, 'subdomain');

    // Never leaks DB URI in branding or platform API
    assert.equal(acmeRes.body.tenant.dbUri, undefined);
  });

  it('Week 1: rejects unknown subdomains cleanly', async () => {
    const res = await request(app)
      .get('/api/tenant/branding')
      .set('Host', 'nonexistent.tenantos.com');
    assert.equal(res.status, 404);
    assert.equal(res.body.code, 'TENANT_NOT_FOUND');
  });

  it('Week 2: authenticates same email with DIFFERENT roles across isolated tenant DBs', async () => {
    // alex@shared.dev is Admin in Acme
    const acmeLogin = await request(app)
      .post('/api/auth/login')
      .set('Host', 'acme.tenantos.com')
      .send({ email: 'alex@shared.dev', password: DEMO_PASSWORD });
    assert.equal(acmeLogin.status, 200);
    assert.equal(acmeLogin.body.user.role.slug, 'admin');
    assert.equal(acmeLogin.body.user.tenant.dbName, 'tenantos_acme');
    acmeAdminToken = acmeLogin.body.token;

    // alex@shared.dev is Viewer in Nova
    const novaLogin = await request(app)
      .post('/api/auth/login')
      .set('Host', 'nova.tenantos.com')
      .send({ email: 'alex@shared.dev', password: DEMO_PASSWORD });
    assert.equal(novaLogin.status, 200);
    assert.equal(novaLogin.body.user.role.slug, 'viewer');
    assert.equal(novaLogin.body.user.tenant.dbName, 'tenantos_nova');
    alexInNovaToken = novaLogin.body.token;

    // Elena is Admin in Nova
    const elenaLogin = await request(app)
      .post('/api/auth/login')
      .set('Host', 'nova.tenantos.com')
      .send({ email: 'elena@nova.bio', password: DEMO_PASSWORD });
    assert.equal(elenaLogin.status, 200);
    novaAdminToken = elenaLogin.body.token;
  });

  it('Week 2: physically isolates project data between tenantos_acme and tenantos_nova', async () => {
    const acmeProjects = await request(app)
      .get('/api/projects')
      .set('Host', 'acme.tenantos.com')
      .set('Authorization', `Bearer ${acmeAdminToken}`);
    assert.equal(acmeProjects.status, 200);
    assert.equal(acmeProjects.body.database, 'tenantos_acme');
    assert.ok(acmeProjects.body.projects.some((p) => p.key === 'ZTG'));
    assert.ok(!acmeProjects.body.projects.some((p) => p.key === 'PFP'));
    acmeProjectId = acmeProjects.body.projects[0].id;

    const novaProjects = await request(app)
      .get('/api/projects')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${novaAdminToken}`);
    assert.equal(novaProjects.status, 200);
    assert.equal(novaProjects.body.database, 'tenantos_nova');
    assert.ok(novaProjects.body.projects.some((p) => p.key === 'PFP'));
    assert.ok(!novaProjects.body.projects.some((p) => p.key === 'ZTG'));
  });

  it('MID-PROJECT SECURITY AUDIT: blocks Tenant A JWT from accessing Tenant B data', async () => {
    const crossTenantAttempt = await request(app)
      .get('/api/projects')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${acmeAdminToken}`);
    assert.equal(crossTenantAttempt.status, 403);
    assert.equal(crossTenantAttempt.body.code, 'TENANT_MISMATCH');

    // Also block header spoofing when Host subdomain is nova.tenantos.com
    const spoofAttempt = await request(app)
      .get('/api/projects')
      .set('Host', 'nova.tenantos.com')
      .set('X-Tenant-Subdomain', 'acme')
      .set('Authorization', `Bearer ${acmeAdminToken}`);
    assert.equal(spoofAttempt.status, 403);
    assert.equal(spoofAttempt.body.code, 'TENANT_MISMATCH');

    // Verify Nova cannot mutate an Acme project ID even with a valid Nova Admin token
    const crossIdDelete = await request(app)
      .delete(`/api/projects/${acmeProjectId}`)
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${novaAdminToken}`);
    assert.equal(crossIdDelete.status, 404);

    // Verify blocked cross-tenant event was written to Master SecurityEvent log
    const diag = await request(app).get('/api/platform/diagnostics');
    assert.equal(diag.status, 200);
    assert.ok(
      diag.body.recentSecurityEvents.some((e) => e.type === 'CROSS_TENANT_ACCESS_BLOCKED')
    );
  });

  it('Week 3: enforces dynamic RBAC permissions (Viewer blocked from mutations & billing edit)', async () => {
    // Alex (Viewer in Nova) CAN read projects
    const readRes = await request(app)
      .get('/api/projects')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${alexInNovaToken}`);
    assert.equal(readRes.status, 200);

    // Alex (Viewer in Nova) CANNOT create a project
    const createRes = await request(app)
      .post('/api/projects')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${alexInNovaToken}`)
      .send({ name: 'Unauthorized Project', key: 'UNAUTH' });
    assert.equal(createRes.status, 403);
    assert.equal(createRes.body.code, 'RBAC_FORBIDDEN');
    assert.equal(createRes.body.requiredPermission, 'projects:create');

    // Alex (Viewer in Nova) CANNOT edit billing
    const billingRes = await request(app)
      .put('/api/billing/plan')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${alexInNovaToken}`)
      .send({ plan: 'enterprise' });
    assert.equal(billingRes.status, 403);
    assert.equal(billingRes.body.code, 'RBAC_FORBIDDEN');

    // Alex (Admin in Acme) CAN edit billing in Acme
    const acmeBillingRes = await request(app)
      .put('/api/billing/plan')
      .set('Host', 'acme.tenantos.com')
      .set('Authorization', `Bearer ${acmeAdminToken}`)
      .send({ plan: 'enterprise' });
    assert.equal(acmeBillingRes.status, 200);
  });

  it('Week 3: respects dynamic tenant feature flags', async () => {
    // Nova disables customRoles
    const disableRes = await request(app)
      .put('/api/tenant/features')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${novaAdminToken}`)
      .send({ customRoles: false });
    assert.equal(disableRes.status, 200);
    assert.equal(disableRes.body.featureFlags.customRoles, false);

    // Creating a custom role while flag is false is blocked
    const roleBlocked = await request(app)
      .post('/api/rbac/roles')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${novaAdminToken}`)
      .send({ name: 'Temp Role', permissions: ['projects:read'] });
    assert.equal(roleBlocked.status, 403);
    assert.equal(roleBlocked.body.code, 'FEATURE_DISABLED');

    // Re-enable customRoles
    await request(app)
      .put('/api/tenant/features')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${novaAdminToken}`)
      .send({ customRoles: true });
  });

  it('Week 4: tracks metered API usage per tenant and syncs via cron job (RBAC guarded)', async () => {
    // Viewer in Nova is blocked from manually triggering billing usage sync
    const viewerSync = await request(app)
      .post('/api/billing/sync-usage')
      .set('Host', 'nova.tenantos.com')
      .set('Authorization', `Bearer ${alexInNovaToken}`);
    assert.equal(viewerSync.status, 403);
    assert.equal(viewerSync.body.code, 'RBAC_FORBIDDEN');

    // Inspect Acme billing before sync — should have unsynced API usage delta > 0
    const beforeBilling = await request(app)
      .get('/api/billing')
      .set('Host', 'acme.tenantos.com')
      .set('Authorization', `Bearer ${acmeAdminToken}`);
    assert.equal(beforeBilling.status, 200);
    assert.ok(beforeBilling.body.billing.usage.pendingUsageToSync > 0);
    assert.ok(beforeBilling.body.cronSchedule);

    // Run the Node.js cron sync handler directly
    const cronSummary = await runUsageSyncOnce({ triggeredBy: 'cron' });
    assert.ok(cronSummary.processedTenants >= 2);
    assert.ok(cronSummary.results.every((r) => r.status === 'succeeded'));

    // Verify usage sync history was recorded
    const afterBilling = await request(app)
      .get('/api/billing')
      .set('Host', 'acme.tenantos.com')
      .set('Authorization', `Bearer ${acmeAdminToken}`);
    assert.equal(afterBilling.status, 200);
    assert.ok(afterBilling.body.billing.usageSyncHistory.length >= 2);
    assert.ok(afterBilling.body.billing.lastUsageSyncAt);

    // Manual sync trigger works for Acme Admin
    const manualSync = await request(app)
      .post('/api/billing/sync-usage')
      .set('Host', 'acme.tenantos.com')
      .set('Authorization', `Bearer ${acmeAdminToken}`);
    assert.equal(manualSync.status, 200);
  });
});
