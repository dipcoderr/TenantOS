import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getMasterDb } from '../db/masterConnection.js';
import { tenantConnectionPool } from '../db/tenantConnectionPool.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { getSecurityEventModel } from '../models/master/SecurityEvent.js';
import { getTenantModels } from '../models/tenant/schemas.js';
import { DEFAULT_ROLES } from '../rbac/permissions.js';
import { env, buildTenantDbUri, RESERVED_SUBDOMAINS } from '../config/env.js';

const router = Router();

/**
 * Lists active tenant workspaces (safe metadata only — never DB URIs) for the landing page switcher.
 */
router.get('/tenants', async (_req, res, next) => {
  try {
    const Tenant = getTenantModel(getMasterDb());
    const tenants = await Tenant.find({ status: 'active' })
      .select('name subdomain dbName isolationStrategy branding featureFlags billing.plan createdAt')
      .sort({ name: 1 })
      .lean();

    res.json({ tenants });
  } catch (err) {
    next(err);
  }
});

/**
 * Provisions a brand new isolated tenant workspace with its own MongoDB database,
 * default RBAC roles (Admin, Manager, Viewer), and initial admin user.
 */
router.post('/tenants', async (req, res, next) => {
  try {
    const {
      name,
      subdomain: rawSubdomain,
      primaryColor = '#2563EB',
      accentColor = '#0F172A',
      tagline = 'Enterprise Workspace',
      adminName,
      adminEmail,
      adminPassword,
    } = req.body || {};

    const subdomain = String(rawSubdomain || '').trim().toLowerCase();
    if (!name || !subdomain || !adminName || !adminEmail || !adminPassword) {
      return res.status(400).json({
        error: 'name, subdomain, adminName, adminEmail, and adminPassword are required.',
        code: 'MISSING_FIELDS',
      });
    }

    if (!/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(subdomain) || RESERVED_SUBDOMAINS.has(subdomain)) {
      return res.status(400).json({
        error: 'Invalid or reserved subdomain.',
        code: 'INVALID_SUBDOMAIN',
      });
    }

    const Tenant = getTenantModel(getMasterDb());
    const existing = await Tenant.findOne({ subdomain });
    if (existing) {
      return res.status(409).json({
        error: `Subdomain "${subdomain}" is already taken.`,
        code: 'SUBDOMAIN_EXISTS',
      });
    }

    const dbName = `tenantos_${subdomain.replace(/-/g, '_')}`;
    const dbUri = buildTenantDbUri(env.defaultTenantMongoBase, dbName);
    const initials = name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const tenant = await Tenant.create({
      name: name.trim(),
      subdomain,
      dbName,
      dbUri,
      branding: {
        companyName: name.trim(),
        tagline,
        logoInitials: initials || 'TO',
        primaryColor,
        primaryHover: primaryColor,
        accentColor,
        surfaceTint: '#F1F5F9',
        themeMode: 'light',
      },
    });

    // Provision isolated tenant database with default roles and first Admin user
    const tenantWithUri = await Tenant.findById(tenant._id).select('+dbUri');
    const tenantConn = await tenantConnectionPool.getConnection(tenantWithUri);
    const { Role, User, AuditLog } = getTenantModels(tenantConn);

    const createdRoles = await Role.insertMany(DEFAULT_ROLES);
    const adminRole = createdRoles.find((r) => r.slug === 'admin');
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    const adminUser = await User.create({
      name: adminName.trim(),
      email: adminEmail.trim().toLowerCase(),
      passwordHash,
      roleId: adminRole._id,
      title: 'Workspace Owner',
      status: 'active',
    });

    await AuditLog.create({
      actorEmail: adminUser.email,
      actorRole: adminRole.name,
      actorId: adminUser._id.toString(),
      action: 'provision',
      resource: 'tenant',
      outcome: 'system',
      summary: `Provisioned isolated database "${dbName}" for workspace "${subdomain}".`,
    });

    const safeTenant = tenant.toObject();
    delete safeTenant.dbUri;

    res.status(201).json({
      tenant: safeTenant,
      admin: {
        id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminRole.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Pool health and recent cross-tenant security events (demo/diagnostic view).
 */
router.get('/diagnostics', async (_req, res, next) => {
  try {
    const SecurityEvent = getSecurityEventModel(getMasterDb());
    const recentEvents = await SecurityEvent.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({
      pool: tenantConnectionPool.getStats(),
      recentSecurityEvents: recentEvents,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
