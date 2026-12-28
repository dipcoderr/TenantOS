import { Router } from 'express';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth.js';
import { requirePermission, requireFeature } from '../middleware/rbacGuard.js';
import { PERMISSION_CATALOG, normalizePermissions } from '../rbac/permissions.js';

const router = Router();

// All RBAC & member management endpoints require a verified, tenant-bound JWT
router.use(authenticate);

/**
 * GET /api/rbac/catalog
 * Returns the full Subject -> Action -> Resource permission catalog.
 */
router.get('/catalog', requirePermission('roles', 'read'), (_req, res) => {
  res.json({ permissions: PERMISSION_CATALOG });
});

/**
 * GET /api/rbac/roles
 */
router.get('/roles', requirePermission('roles', 'read'), async (req, res, next) => {
  try {
    const [roles, users] = await Promise.all([
      req.tenantModels.Role.find().sort({ isSystem: -1, name: 1 }).lean(),
      req.tenantModels.User.find().select('roleId').lean(),
    ]);

    const counts = {};
    for (const u of users) {
      const k = u.roleId.toString();
      counts[k] = (counts[k] || 0) + 1;
    }

    res.json({
      roles: roles.map((r) => ({
        ...r,
        id: r._id.toString(),
        memberCount: counts[r._id.toString()] || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/rbac/roles
 * Create a custom role with dynamic granular permissions.
 */
router.post(
  '/roles',
  requireFeature('customRoles'),
  requirePermission('roles', 'create'),
  async (req, res, next) => {
    try {
      const { name, description = '', permissions = [] } = req.body || {};
      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: 'Role name is required.', code: 'MISSING_NAME' });
      }

      const slug = String(name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const normalized = normalizePermissions(permissions);

      const role = await req.tenantModels.Role.create({
        name: String(name).trim(),
        slug,
        description: String(description).trim(),
        isSystem: false,
        permissions: normalized,
      });

      await req.tenantModels.AuditLog.create({
        actorEmail: req.user.email,
        actorRole: req.role.name,
        actorId: req.user._id.toString(),
        action: 'create',
        resource: 'roles',
        outcome: 'allowed',
        summary: `Created custom role "${role.name}" with ${normalized.length} permission(s).`,
        ip: req.ip || '',
      }).catch(() => {});

      res.status(201).json({ role: { ...role.toObject(), id: role._id.toString(), memberCount: 0 } });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PUT /api/rbac/roles/:id
 * Dynamically update permissions for an existing role.
 */
router.put('/roles/:id', requirePermission('roles', 'edit'), async (req, res, next) => {
  try {
    const role = await req.tenantModels.Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ error: 'Role not found.', code: 'ROLE_NOT_FOUND' });
    }

    if (req.body.name && !role.isSystem) {
      role.name = String(req.body.name).trim();
    }
    if (req.body.description !== undefined) {
      role.description = String(req.body.description).trim();
    }
    if (Array.isArray(req.body.permissions)) {
      const normalized = normalizePermissions(req.body.permissions);
      // Prevent locking out the built-in Admin role from managing roles
      if (role.slug === 'admin') {
        const mustKeep = ['roles:read', 'roles:edit', 'users:read'];
        for (const key of mustKeep) {
          if (!normalized.some((p) => `${p.resource}:${p.action}` === key)) {
            const found = PERMISSION_CATALOG.find((p) => `${p.resource}:${p.action}` === key);
            if (found) normalized.push({ ...found });
          }
        }
      }
      role.permissions = normalized;
    }

    await role.save();

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'edit',
      resource: 'roles',
      outcome: 'allowed',
      summary: `Updated permissions matrix for role "${role.name}" (${role.permissions.length} permission(s)).`,
      ip: req.ip || '',
    }).catch(() => {});

    res.json({ role: { ...role.toObject(), id: role._id.toString() } });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/rbac/roles/:id
 */
router.delete('/roles/:id', requirePermission('roles', 'delete'), async (req, res, next) => {
  try {
    const role = await req.tenantModels.Role.findById(req.params.id);
    if (!role) {
      return res.status(404).json({ error: 'Role not found.', code: 'ROLE_NOT_FOUND' });
    }
    if (role.isSystem) {
      return res.status(400).json({ error: 'System roles cannot be deleted.', code: 'SYSTEM_ROLE' });
    }

    const assignedCount = await req.tenantModels.User.countDocuments({ roleId: role._id });
    if (assignedCount > 0) {
      return res.status(400).json({
        error: `Cannot delete role "${role.name}" while ${assignedCount} user(s) are assigned to it.`,
        code: 'ROLE_IN_USE',
      });
    }

    await role.deleteOne();

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'delete',
      resource: 'roles',
      outcome: 'allowed',
      summary: `Deleted custom role "${role.name}".`,
      ip: req.ip || '',
    }).catch(() => {});

    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/rbac/users
 * Lists workspace members and pending invites inside this tenant DB only.
 */
router.get('/users', requirePermission('users', 'read'), async (req, res, next) => {
  try {
    const [users, invites, roles] = await Promise.all([
      req.tenantModels.User.find().sort({ createdAt: 1 }).lean(),
      req.tenantModels.Invite.find({ status: 'pending' }).sort({ createdAt: -1 }).lean(),
      req.tenantModels.Role.find().lean(),
    ]);

    const roleMap = new Map(roles.map((r) => [r._id.toString(), r]));

    res.json({
      users: users.map((u) => {
        const r = roleMap.get(u.roleId.toString());
        return {
          id: u._id.toString(),
          name: u.name,
          email: u.email,
          title: u.title,
          status: u.status,
          lastLoginAt: u.lastLoginAt,
          role: r ? { id: r._id.toString(), name: r.name, slug: r.slug } : null,
        };
      }),
      invites: invites.map((inv) => {
        const r = roleMap.get(inv.roleId.toString());
        return {
          id: inv._id.toString(),
          email: inv.email,
          name: inv.name,
          token: inv.token,
          status: inv.status,
          expiresAt: inv.expiresAt,
          role: r ? { id: r._id.toString(), name: r.name, slug: r.slug } : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/rbac/invites
 * Creates an invite bound to a specific role inside the tenant DB.
 */
router.post('/invites', requirePermission('users', 'invite'), async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const roleId = req.body?.roleId;

    if (!email || !roleId) {
      return res.status(400).json({ error: 'email and roleId are required.', code: 'MISSING_FIELDS' });
    }

    const existingUser = await req.tenantModels.User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        error: `User "${email}" is already a member of this workspace.`,
        code: 'USER_EXISTS',
      });
    }

    const role = await req.tenantModels.Role.findById(roleId);
    if (!role) {
      return res.status(404).json({ error: 'Selected role not found.', code: 'ROLE_NOT_FOUND' });
    }

    const token = crypto.randomBytes(18).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invite = await req.tenantModels.Invite.create({
      email,
      name,
      roleId: role._id,
      token,
      status: 'pending',
      invitedBy: req.user._id,
      expiresAt,
    });

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'invite',
      resource: 'users',
      outcome: 'allowed',
      summary: `Invited "${email}" as "${role.name}".`,
      ip: req.ip || '',
    }).catch(() => {});

    res.status(201).json({
      invite: {
        id: invite._id.toString(),
        email: invite.email,
        name: invite.name,
        token: invite.token,
        status: invite.status,
        expiresAt: invite.expiresAt,
        role: { id: role._id.toString(), name: role.name, slug: role.slug },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/rbac/users/:id/role
 * Reassigns a user's role within the tenant workspace.
 */
router.put('/users/:id/role', requirePermission('users', 'edit'), async (req, res, next) => {
  try {
    const { roleId } = req.body || {};
    const [user, role] = await Promise.all([
      req.tenantModels.User.findById(req.params.id),
      req.tenantModels.Role.findById(roleId),
    ]);

    if (!user) return res.status(404).json({ error: 'User not found.', code: 'USER_NOT_FOUND' });
    if (!role) return res.status(404).json({ error: 'Role not found.', code: 'ROLE_NOT_FOUND' });

    user.roleId = role._id;
    await user.save();

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'edit',
      resource: 'users',
      outcome: 'allowed',
      summary: `Assigned role "${role.name}" to ${user.email}.`,
      ip: req.ip || '',
    }).catch(() => {});

    res.json({
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: { id: role._id.toString(), name: role.name, slug: role.slug },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/rbac/invites/:id
 */
router.delete('/invites/:id', requirePermission('users', 'invite'), async (req, res, next) => {
  try {
    const invite = await req.tenantModels.Invite.findById(req.params.id);
    if (!invite) return res.status(404).json({ error: 'Invite not found.', code: 'INVITE_NOT_FOUND' });
    invite.status = 'revoked';
    await invite.save();
    res.json({ revoked: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
