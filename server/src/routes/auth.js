import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { authenticate, signTenantJwt } from '../middleware/auth.js';
import { serializePermissions } from '../rbac/engine.js';

const router = Router();

function formatUserPayload(user, role, tenant) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    title: user.title,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    role: role
      ? {
          id: role._id.toString(),
          name: role.name,
          slug: role.slug,
          description: role.description,
          isSystem: role.isSystem,
        }
      : null,
    permissions: serializePermissions(role),
    tenant: {
      id: tenant._id.toString(),
      name: tenant.name,
      subdomain: tenant.subdomain,
      dbName: tenant.dbName,
      isolationStrategy: tenant.isolationStrategy,
      featureFlags: tenant.featureFlags,
      branding: tenant.branding,
      billingPlan: tenant.billing?.plan || 'growth',
    },
  };
}

/**
 * POST /api/auth/login
 * Authenticates exclusively against the resolved tenant's isolated MongoDB database.
 */
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required.',
        code: 'MISSING_CREDENTIALS',
      });
    }

    const user = await req.tenantModels.User.findOne({ email }).select('+passwordHash');
    if (!user) {
      await req.tenantModels.AuditLog.create({
        actorEmail: email,
        action: 'login',
        resource: 'auth',
        outcome: 'denied',
        summary: `Failed login attempt for unknown user "${email}" in workspace "${req.tenant.subdomain}".`,
        ip: req.ip || '',
      }).catch(() => {});

      return res.status(401).json({
        error: 'Invalid email or password for this workspace.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await req.tenantModels.AuditLog.create({
        actorEmail: email,
        action: 'login',
        resource: 'auth',
        outcome: 'denied',
        summary: `Failed login attempt (invalid password) for "${email}".`,
        ip: req.ip || '',
      }).catch(() => {});

      return res.status(401).json({
        error: 'Invalid email or password for this workspace.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        error: 'Your account is not active in this workspace.',
        code: 'ACCOUNT_INACTIVE',
      });
    }

    const role = await req.tenantModels.Role.findById(user.roleId);
    if (!role) {
      return res.status(403).json({
        error: 'No valid role assigned to this account.',
        code: 'ROLE_MISSING',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signTenantJwt({ user, tenant: req.tenant, role });

    await req.tenantModels.AuditLog.create({
      actorEmail: user.email,
      actorRole: role.name,
      actorId: user._id.toString(),
      action: 'login',
      resource: 'auth',
      outcome: 'allowed',
      summary: `${user.email} signed in to "${req.tenant.subdomain}" (DB: ${req.tenant.dbName}) as ${role.name}.`,
      ip: req.ip || '',
    }).catch(() => {});

    return res.json({
      token,
      user: formatUserPayload(user, role, req.tenant),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/accept-invite
 * Allows an invited user to accept a workspace invite token and activate their account.
 */
router.post('/accept-invite', async (req, res, next) => {
  try {
    const { token: inviteToken, name, password } = req.body || {};
    if (!inviteToken || !password) {
      return res.status(400).json({
        error: 'Invite token and password are required.',
        code: 'MISSING_FIELDS',
      });
    }

    const invite = await req.tenantModels.Invite.findOne({
      token: inviteToken,
      status: 'pending',
    });

    if (!invite || invite.expiresAt < new Date()) {
      return res.status(404).json({
        error: 'Invite token is invalid or expired.',
        code: 'INVITE_INVALID',
      });
    }

    const role = await req.tenantModels.Role.findById(invite.roleId);
    if (!role) {
      return res.status(400).json({
        error: 'Assigned role no longer exists.',
        code: 'ROLE_MISSING',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await req.tenantModels.User.create({
      name: (name || invite.name || invite.email.split('@')[0]).trim(),
      email: invite.email,
      passwordHash,
      roleId: role._id,
      status: 'active',
      title: 'Workspace Member',
      lastLoginAt: new Date(),
    });

    invite.status = 'accepted';
    await invite.save();

    const jwtToken = signTenantJwt({ user, tenant: req.tenant, role });

    await req.tenantModels.AuditLog.create({
      actorEmail: user.email,
      actorRole: role.name,
      actorId: user._id.toString(),
      action: 'accept-invite',
      resource: 'users',
      outcome: 'allowed',
      summary: `${user.email} accepted invite and joined as ${role.name}.`,
      ip: req.ip || '',
    }).catch(() => {});

    return res.status(201).json({
      token: jwtToken,
      user: formatUserPayload(user, role, req.tenant),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile, live permissions, and tenant metadata.
 */
router.get('/me', authenticate, async (req, res) => {
  res.json({
    user: formatUserPayload(req.user, req.role, req.tenant),
    resolutionSource: req.tenantResolutionSource,
  });
});

export default router;
