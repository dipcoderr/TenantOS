/**
 * Dynamic RBAC Authorization Engine
 * Evaluates (Subject -> Action -> Resource) against the tenant-scoped Role document.
 */
export function evaluatePermission(role, resource, action) {
  if (!role || !Array.isArray(role.permissions)) {
    return { allowed: false, reason: 'No active role assigned to subject.' };
  }

  const reqResource = String(resource).trim().toLowerCase();
  const reqAction = String(action).trim().toLowerCase();

  for (const perm of role.permissions) {
    const permRes = String(perm.resource || '').trim().toLowerCase();
    const permAct = String(perm.action || '').trim().toLowerCase();

    const resourceMatch = permRes === '*' || permRes === reqResource;
    const actionMatch = permAct === '*' || permAct === reqAction;

    if (resourceMatch && actionMatch) {
      return {
        allowed: true,
        matchedRule: `${permRes}:${permAct}`,
        roleSlug: role.slug,
      };
    }
  }

  return {
    allowed: false,
    reason: `Role "${role.name}" lacks permission "${reqResource}:${reqAction}".`,
    roleSlug: role.slug,
  };
}

export function serializePermissions(role) {
  if (!role || !Array.isArray(role.permissions)) return [];
  return role.permissions.map((p) => `${p.resource}:${p.action}`);
}
