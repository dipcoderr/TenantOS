import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbacGuard.js';

const router = Router();

router.use(authenticate);

/**
 * Notice: No `companyId` or `tenantId` filter exists anywhere below!
 * Strict isolation is guaranteed physically by `req.tenantModels` being bound
 * to the tenant's isolated MongoDB database connection.
 */
router.get('/', requirePermission('projects', 'read'), async (req, res, next) => {
  try {
    const projects = await req.tenantModels.Project.find().sort({ createdAt: -1 }).lean();
    res.json({
      database: req.tenantDb.name,
      tenant: req.tenant.subdomain,
      projects: projects.map((p) => ({ ...p, id: p._id.toString() })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('projects', 'create'), async (req, res, next) => {
  try {
    const {
      name,
      key,
      description = '',
      status = 'active',
      classification = 'internal',
      budgetCents = 0,
      tasksCount = 0,
    } = req.body || {};

    if (!name || !key) {
      return res.status(400).json({ error: 'Project name and key are required.', code: 'MISSING_FIELDS' });
    }

    const project = await req.tenantModels.Project.create({
      name: String(name).trim(),
      key: String(key).trim().toUpperCase(),
      description: String(description).trim(),
      status,
      classification,
      budgetCents: Number(budgetCents) || 0,
      tasksCount: Number(tasksCount) || 0,
      ownerId: req.user._id,
    });

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'create',
      resource: 'projects',
      outcome: 'allowed',
      summary: `Created project "${project.name}" (${project.key}).`,
      ip: req.ip || '',
    }).catch(() => {});

    res.status(201).json({ project: { ...project.toObject(), id: project._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('projects', 'edit'), async (req, res, next) => {
  try {
    const allowed = ['name', 'description', 'status', 'classification', 'budgetCents', 'tasksCount'];
    const updates = {};
    for (const f of allowed) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }

    const project = await req.tenantModels.Project.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!project) {
      return res.status(404).json({ error: 'Project not found in this tenant database.', code: 'NOT_FOUND' });
    }

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'edit',
      resource: 'projects',
      outcome: 'allowed',
      summary: `Updated project "${project.name}" (${project.key}).`,
      ip: req.ip || '',
    }).catch(() => {});

    res.json({ project: { ...project.toObject(), id: project._id.toString() } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('projects', 'delete'), async (req, res, next) => {
  try {
    const project = await req.tenantModels.Project.findByIdAndDelete(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found in this tenant database.', code: 'NOT_FOUND' });
    }

    await req.tenantModels.AuditLog.create({
      actorEmail: req.user.email,
      actorRole: req.role.name,
      actorId: req.user._id.toString(),
      action: 'delete',
      resource: 'projects',
      outcome: 'allowed',
      summary: `Deleted project "${project.name}" (${project.key}).`,
      ip: req.ip || '',
    }).catch(() => {});

    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
