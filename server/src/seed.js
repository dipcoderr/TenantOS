import bcrypt from 'bcryptjs';
import { env, buildTenantDbUri } from './config/env.js';
import { connectMasterDb, closeMasterDb } from './db/masterConnection.js';
import { tenantConnectionPool } from './db/tenantConnectionPool.js';
import { getTenantModel } from './models/master/Tenant.js';
import { getSecurityEventModel } from './models/master/SecurityEvent.js';
import { getTenantModels } from './models/tenant/schemas.js';
import { DEFAULT_ROLES } from './rbac/permissions.js';

const DEMO_PASSWORD = 'Password123!';

const SEED_TENANTS = [
  {
    name: 'Acme Cloud Corp',
    subdomain: 'acme',
    dbName: 'tenantos_acme',
    branding: {
      companyName: 'Acme Cloud Corp',
      tagline: 'SOC2-Isolated Infrastructure Operations',
      logoInitials: 'AC',
      logoUrl: '',
      primaryColor: '#2563EB',
      primaryHover: '#1D4ED8',
      accentColor: '#0F172A',
      surfaceTint: '#EFF6FF',
      themeMode: 'light',
    },
    featureFlags: {
      customRoles: true,
      auditLogs: true,
      advancedAnalytics: true,
      ssoSaml: true,
      meteredBilling: true,
      apiWebhooks: true,
    },
    billing: {
      plan: 'enterprise',
      status: 'active',
      stripeCustomerId: 'cus_sandbox_acme',
      monthlySeatLimit: 250,
      monthlyApiQuota: 1000000,
      currentPeriodApiCalls: 14820,
      pendingUsageToSync: 142,
      lastSyncedApiCalls: 14678,
      lastUsageSyncAt: new Date(Date.now() - 1000 * 60 * 14),
      usageSyncHistory: [
        {
          syncedAt: new Date(Date.now() - 1000 * 60 * 14),
          quantity: 318,
          mode: 'sandbox-simulated',
          stripeEventId: 'evt_sim_acme_01',
          status: 'succeeded',
        },
      ],
    },
    customRoles: [
      {
        name: 'Billing Auditor',
        slug: 'billing-auditor',
        description: 'Can inspect billing usage, audit logs, and projects without mutating infrastructure.',
        isSystem: false,
        permissions: [
          { resource: 'projects', action: 'read', label: 'Can View Projects' },
          { resource: 'billing', action: 'read', label: 'Can View Billing & Usage' },
          { resource: 'billing', action: 'edit', label: 'Can Edit Billing' },
          { resource: 'audit', action: 'read', label: 'Can View Security Audit Logs' },
        ],
      },
    ],
    users: [
      { name: 'Alex Rivera', email: 'alex@shared.dev', roleSlug: 'admin', title: 'VP Engineering (Admin here)' },
      { name: 'Maya Patel', email: 'maya@acme.com', roleSlug: 'manager', title: 'Engineering Manager' },
      { name: 'Sam Brooks', email: 'sam@acme.com', roleSlug: 'billing-auditor', title: 'Finance Lead' },
      { name: 'Liam Chen', email: 'liam@acme.com', roleSlug: 'viewer', title: 'Security Observer' },
    ],
    projects: [
      {
        name: 'Zero-Trust Gateway',
        key: 'ZTG',
        description: 'Edge proxy verifying tenant JWT claims and subdomain routing.',
        status: 'active',
        classification: 'soc2-restricted',
        budgetCents: 18500000,
        tasksCount: 34,
      },
      {
        name: 'Acme Enterprise Data Lake',
        key: 'ADL',
        description: 'Dedicated analytics warehouse strictly inside tenantos_acme.',
        status: 'active',
        classification: 'confidential',
        budgetCents: 12000000,
        tasksCount: 21,
      },
      {
        name: 'Q1 SOC2 Type II Audit',
        key: 'SOC',
        description: 'Quarterly access control review and key rotation schedule.',
        status: 'planning',
        classification: 'soc2-restricted',
        budgetCents: 4500000,
        tasksCount: 12,
      },
    ],
  },
  {
    name: 'Nova BioLabs',
    subdomain: 'nova',
    dbName: 'tenantos_nova',
    branding: {
      companyName: 'Nova BioLabs',
      tagline: 'Genomic Research & Clinical Collaboration',
      logoInitials: 'NB',
      logoUrl: '',
      primaryColor: '#059669',
      primaryHover: '#047857',
      accentColor: '#064E3B',
      surfaceTint: '#ECFDF5',
      themeMode: 'light',
    },
    featureFlags: {
      customRoles: true,
      auditLogs: true,
      advancedAnalytics: false,
      ssoSaml: false,
      meteredBilling: true,
      apiWebhooks: false,
    },
    billing: {
      plan: 'growth',
      status: 'active',
      stripeCustomerId: 'cus_sandbox_nova',
      monthlySeatLimit: 25,
      monthlyApiQuota: 100000,
      currentPeriodApiCalls: 3940,
      pendingUsageToSync: 54,
      lastSyncedApiCalls: 3886,
      lastUsageSyncAt: new Date(Date.now() - 1000 * 60 * 14),
      usageSyncHistory: [
        {
          syncedAt: new Date(Date.now() - 1000 * 60 * 14),
          quantity: 112,
          mode: 'sandbox-simulated',
          stripeEventId: 'evt_sim_nova_01',
          status: 'succeeded',
        },
      ],
    },
    customRoles: [
      {
        name: 'Lab Researcher',
        slug: 'lab-researcher',
        description: 'Can view and create clinical project records, but cannot manage billing or roles.',
        isSystem: false,
        permissions: [
          { resource: 'projects', action: 'read', label: 'Can View Projects' },
          { resource: 'projects', action: 'create', label: 'Can Create Projects' },
          { resource: 'projects', action: 'edit', label: 'Can Edit Projects' },
          { resource: 'branding', action: 'read', label: 'Can View Brand Settings' },
        ],
      },
    ],
    users: [
      { name: 'Dr. Elena Rostova', email: 'elena@nova.bio', roleSlug: 'admin', title: 'Chief Science Officer' },
      { name: 'Alex Rivera', email: 'alex@shared.dev', roleSlug: 'viewer', title: 'External Advisor (Viewer here)' },
      { name: 'Jordan Lee', email: 'jordan@nova.bio', roleSlug: 'lab-researcher', title: 'Senior Researcher' },
    ],
    projects: [
      {
        name: 'Protein Folding Pipeline v4',
        key: 'PFP',
        description: 'Confidential Nova BioLabs molecular modeling pipeline.',
        status: 'active',
        classification: 'confidential',
        budgetCents: 9800000,
        tasksCount: 18,
      },
      {
        name: 'Clinical Trial Cohort B',
        key: 'CTB',
        description: 'Encrypted patient cohort metadata isolated to tenantos_nova.',
        status: 'active',
        classification: 'soc2-restricted',
        budgetCents: 24000000,
        tasksCount: 29,
      },
    ],
  },
];

export async function runSeed() {
  const masterDb = await connectMasterDb();
  const Tenant = getTenantModel(masterDb);
  const SecurityEvent = getSecurityEventModel(masterDb);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await SecurityEvent.deleteMany({});

  for (const cfg of SEED_TENANTS) {
    const dbUri = buildTenantDbUri(env.defaultTenantMongoBase, cfg.dbName);
    const tenant = await Tenant.findOneAndUpdate(
      { subdomain: cfg.subdomain },
      {
        $set: {
          name: cfg.name,
          subdomain: cfg.subdomain,
          dbName: cfg.dbName,
          dbUri,
          isolationStrategy: 'database-per-tenant',
          status: 'active',
          branding: cfg.branding,
          featureFlags: cfg.featureFlags,
          billing: cfg.billing,
        },
      },
      { upsert: true, new: true }
    );

    const tenantWithUri = await Tenant.findById(tenant._id).select('+dbUri');
    const conn = await tenantConnectionPool.getConnection(tenantWithUri);
    const { Role, User, Project, Invite, AuditLog } = getTenantModels(conn);

    // Clean tenant collections for deterministic re-seeding
    await Promise.all([
      Role.deleteMany({}),
      User.deleteMany({}),
      Project.deleteMany({}),
      Invite.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);

    const rolesToInsert = [...DEFAULT_ROLES, ...(cfg.customRoles || [])];
    const createdRoles = await Role.insertMany(rolesToInsert);
    const roleMap = new Map(createdRoles.map((r) => [r.slug, r]));

    const createdUsers = [];
    for (const u of cfg.users) {
      const role = roleMap.get(u.roleSlug);
      const user = await User.create({
        name: u.name,
        email: u.email,
        passwordHash,
        roleId: role._id,
        title: u.title,
        status: 'active',
      });
      createdUsers.push(user);
    }

    const owner = createdUsers[0];
    await Project.insertMany(
      cfg.projects.map((p) => ({
        ...p,
        ownerId: owner._id,
      }))
    );

    await AuditLog.create({
      actorEmail: 'system@tenantos.io',
      actorRole: 'System',
      action: 'seed',
      resource: 'tenant',
      outcome: 'system',
      summary: `Initialized isolated database "${cfg.dbName}" with ${createdRoles.length} roles, ${createdUsers.length} users, and ${cfg.projects.length} projects.`,
    });

    console.log(`[Seed] Ready: ${cfg.subdomain} -> DB "${cfg.dbName}" (${createdUsers.length} users, ${cfg.projects.length} projects)`);
  }

  console.log(`\n[Seed] Complete! Demo password for all seeded users: ${DEMO_PASSWORD}`);
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  runSeed()
    .then(async () => {
      await tenantConnectionPool.closeAll();
      await closeMasterDb();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Failed:', err);
      await tenantConnectionPool.closeAll();
      await closeMasterDb();
      process.exit(1);
    });
}
