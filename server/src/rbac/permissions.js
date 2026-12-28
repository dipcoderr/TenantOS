/**
 * Canonical Subject -> Action -> Resource permission catalog.
 * Tenant admins can compose custom roles using any combination of these granular entries.
 */
export const PERMISSION_CATALOG = [
  // Projects
  { resource: 'projects', action: 'read', label: 'Can View Projects' },
  { resource: 'projects', action: 'create', label: 'Can Create Projects' },
  { resource: 'projects', action: 'edit', label: 'Can Edit Projects' },
  { resource: 'projects', action: 'delete', label: 'Can Delete Projects' },

  // Users & Invites
  { resource: 'users', action: 'read', label: 'Can View Members' },
  { resource: 'users', action: 'invite', label: 'Can Invite Users' },
  { resource: 'users', action: 'edit', label: 'Can Assign Roles & Update Users' },
  { resource: 'users', action: 'delete', label: 'Can Remove Members' },

  // Roles & RBAC
  { resource: 'roles', action: 'read', label: 'Can View Roles & Matrix' },
  { resource: 'roles', action: 'create', label: 'Can Create Custom Roles' },
  { resource: 'roles', action: 'edit', label: 'Can Edit Role Permissions' },
  { resource: 'roles', action: 'delete', label: 'Can Delete Custom Roles' },

  // White-labeling & Feature Flags
  { resource: 'branding', action: 'read', label: 'Can View Brand Settings' },
  { resource: 'branding', action: 'edit', label: 'Can Edit Brand Theme & Logo' },
  { resource: 'features', action: 'read', label: 'Can View Feature Flags' },
  { resource: 'features', action: 'edit', label: 'Can Toggle Feature Flags' },

  // Billing
  { resource: 'billing', action: 'read', label: 'Can View Billing & Usage' },
  { resource: 'billing', action: 'edit', label: 'Can Edit Billing' },

  // Audit
  { resource: 'audit', action: 'read', label: 'Can View Security Audit Logs' },
];

export const PERMISSION_KEYS = new Set(
  PERMISSION_CATALOG.map((p) => `${p.resource}:${p.action}`)
);

export const DEFAULT_ROLES = [
  {
    name: 'Admin',
    slug: 'admin',
    description: 'Full administrative control over tenant workspace, RBAC, branding, and billing.',
    isSystem: true,
    permissions: PERMISSION_CATALOG.map(({ resource, action, label }) => ({
      resource,
      action,
      label,
    })),
  },
  {
    name: 'Manager',
    slug: 'manager',
    description: 'Manage projects, view members & audit logs, and invite teammates.',
    isSystem: true,
    permissions: [
      { resource: 'projects', action: 'read', label: 'Can View Projects' },
      { resource: 'projects', action: 'create', label: 'Can Create Projects' },
      { resource: 'projects', action: 'edit', label: 'Can Edit Projects' },
      { resource: 'users', action: 'read', label: 'Can View Members' },
      { resource: 'users', action: 'invite', label: 'Can Invite Users' },
      { resource: 'roles', action: 'read', label: 'Can View Roles & Matrix' },
      { resource: 'branding', action: 'read', label: 'Can View Brand Settings' },
      { resource: 'features', action: 'read', label: 'Can View Feature Flags' },
      { resource: 'billing', action: 'read', label: 'Can View Billing & Usage' },
      { resource: 'audit', action: 'read', label: 'Can View Security Audit Logs' },
    ],
  },
  {
    name: 'Viewer',
    slug: 'viewer',
    description: 'Read-only access to projects and workspace branding.',
    isSystem: true,
    permissions: [
      { resource: 'projects', action: 'read', label: 'Can View Projects' },
      { resource: 'users', action: 'read', label: 'Can View Members' },
      { resource: 'branding', action: 'read', label: 'Can View Brand Settings' },
    ],
  },
];

export function normalizePermissions(input = []) {
  const seen = new Set();
  const result = [];

  for (const item of input) {
    let resource;
    let action;
    if (typeof item === 'string' && item.includes(':')) {
      [resource, action] = item.split(':');
    } else if (item && typeof item === 'object') {
      resource = item.resource;
      action = item.action;
    }

    if (!resource || !action) continue;
    resource = String(resource).trim().toLowerCase();
    action = String(action).trim().toLowerCase();
    const key = `${resource}:${action}`;
    if (seen.has(key)) continue;

    const match = PERMISSION_CATALOG.find(
      (p) => p.resource === resource && p.action === action
    );
    if (!match) continue;

    seen.add(key);
    result.push({ ...match });
  }

  return result;
}
