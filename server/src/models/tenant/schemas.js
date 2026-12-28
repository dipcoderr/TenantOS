import mongoose from 'mongoose';

export const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: 240,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    /**
     * Granular RBAC matrix entries: Subject(Role) -> Action -> Resource
     * Stored as explicit permission keys like "projects:read", "billing:edit",
     * or wildcard "*" / "projects:*".
     */
    permissions: [
      {
        resource: { type: String, required: true, trim: true },
        action: { type: String, required: true, trim: true },
        label: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

export const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'invited', 'disabled'],
      default: 'active',
    },
    title: {
      type: String,
      default: '',
      maxlength: 100,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 12,
    },
    description: {
      type: String,
      default: '',
      maxlength: 800,
    },
    status: {
      type: String,
      enum: ['active', 'planning', 'paused', 'completed'],
      default: 'active',
    },
    classification: {
      type: String,
      enum: ['internal', 'confidential', 'soc2-restricted'],
      default: 'internal',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    budgetCents: {
      type: Number,
      default: 0,
    },
    tasksCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export const inviteSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      default: '',
      trim: true,
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'revoked'],
      default: 'pending',
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

export const auditLogSchema = new mongoose.Schema(
  {
    actorEmail: { type: String, default: 'system' },
    actorRole: { type: String, default: '' },
    actorId: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    resource: { type: String, required: true, index: true },
    outcome: {
      type: String,
      enum: ['allowed', 'denied', 'system'],
      default: 'allowed',
    },
    summary: { type: String, required: true },
    ip: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export function getTenantModels(tenantConn) {
  return {
    Role: tenantConn.models.Role || tenantConn.model('Role', roleSchema),
    User: tenantConn.models.User || tenantConn.model('User', userSchema),
    Project: tenantConn.models.Project || tenantConn.model('Project', projectSchema),
    Invite: tenantConn.models.Invite || tenantConn.model('Invite', inviteSchema),
    AuditLog: tenantConn.models.AuditLog || tenantConn.model('AuditLog', auditLogSchema),
  };
}
