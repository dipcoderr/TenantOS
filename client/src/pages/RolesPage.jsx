import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Field,
  Grid,
  Input,
  Label,
  PageHeader,
  PageSubtitle,
  PageTitle,
} from '../components/ui';

export function RolesPage() {
  const { can, hasFeature } = useAuth();
  const [roles, setRoles] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [draftPerms, setDraftPerms] = useState(new Set());
  const [showCreate, setShowCreate] = useState(false);
  const [newRole, setNewRole] = useState({ name: '', description: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const [rolesRes, catRes] = await Promise.all([
        apiRequest('/api/rbac/roles'),
        apiRequest('/api/rbac/catalog'),
      ]);
      const loadedRoles = rolesRes.roles || [];
      setRoles(loadedRoles);
      setCatalog(catRes.permissions || []);
      const active =
        loadedRoles.find((r) => r.id === selectedRoleId) || loadedRoles[0];
      if (active) {
        setSelectedRoleId(active.id);
        setDraftPerms(new Set((active.permissions || []).map((p) => `${p.resource}:${p.action}`)));
      }
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const selectRole = (role) => {
    setSelectedRoleId(role.id);
    setDraftPerms(new Set((role.permissions || []).map((p) => `${p.resource}:${p.action}`)));
    setNotice('');
    setError('');
  };

  const togglePerm = (key) => {
    if (!can('roles', 'edit')) return;
    setDraftPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/rbac/roles/${selectedRole.id}`, {
        method: 'PUT',
        body: { permissions: Array.from(draftPerms) },
      });
      setNotice(`Saved RBAC matrix for "${selectedRole.name}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateRole = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/rbac/roles', {
        method: 'POST',
        body: {
          name: newRole.name,
          description: newRole.description,
          permissions: ['projects:read', 'branding:read'],
        },
      });
      setShowCreate(false);
      setNewRole({ name: '', description: '' });
      setNotice(`Created custom role "${res.role.name}".`);
      setSelectedRoleId(res.role.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteRole = async (role) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/rbac/roles/${role.id}`, { method: 'DELETE' });
      setNotice(`Deleted role "${role.name}".`);
      setSelectedRoleId(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  // Group permission catalog by resource
  const grouped = catalog.reduce((acc, p) => {
    if (!acc[p.resource]) acc[p.resource] = [];
    acc[p.resource].push(p);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>RBAC Role Management</PageTitle>
          <PageSubtitle>
            Configure dynamic <code>Subject → Action → Resource</code> permission matrices scoped strictly to this tenant.
          </PageSubtitle>
        </div>
        {can('roles', 'create') && hasFeature('customRoles') && (
          <Button onClick={() => setShowCreate((s) => !s)}>
            {showCreate ? 'Cancel' : '+ Custom Role'}
          </Button>
        )}
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      {showCreate && (
        <Card style={{ marginBottom: 20 }}>
          <form onSubmit={handleCreateRole}>
            <Grid $cols={2}>
              <Field>
                <Label>Role Name</Label>
                <Input
                  required
                  placeholder="Security Analyst"
                  value={newRole.name}
                  onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Description</Label>
                <Input
                  placeholder="Read-only security audit & project reviewer"
                  value={newRole.description}
                  onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                />
              </Field>
            </Grid>
            <Button type="submit">Create Custom Role</Button>
          </form>
        </Card>
      )}

      <Grid $cols={3} style={{ gridTemplateColumns: '280px minmax(0, 1fr)' }}>
        <Card $pad="12px">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => selectRole(r)}
                style={{
                  textAlign: 'left',
                  padding: '11px 12px',
                  borderRadius: 8,
                  border: r.id === selectedRoleId ? '1px solid var(--brand-primary)' : '1px solid transparent',
                  background: r.id === selectedRoleId ? 'var(--brand-surface-tint)' : 'transparent',
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{r.name}</strong>
                  <Badge $tone={r.isSystem ? 'default' : 'brand'}>{r.isSystem ? 'System' : 'Custom'}</Badge>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {r.permissions?.length || 0} permissions · {r.memberCount} member(s)
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          {selectedRole ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>{selectedRole.name}</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    {selectedRole.description}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {can('roles', 'delete') && !selectedRole.isSystem && (
                    <Button $sm $variant="outline" onClick={() => handleDeleteRole(selectedRole)}>
                      Delete
                    </Button>
                  )}
                  {can('roles', 'edit') && (
                    <Button $sm onClick={savePermissions}>Save Matrix</Button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {Object.entries(grouped).map(([resource, perms]) => (
                  <div
                    key={resource}
                    style={{
                      border: '1px solid var(--border-color)',
                      borderRadius: 10,
                      padding: 14,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10, color: 'var(--text-secondary)' }}>
                      {resource}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                      {perms.map((p) => {
                        const key = `${p.resource}:${p.action}`;
                        const checked = draftPerms.has(key);
                        return (
                          <label
                            key={key}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              fontSize: 13.5,
                              cursor: can('roles', 'edit') ? 'pointer' : 'default',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!can('roles', 'edit')}
                              onChange={() => togglePerm(key)}
                            />
                            <span>
                              {p.label} <code style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({p.action})</code>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ color: 'var(--text-muted)' }}>Select a role to view its permissions.</div>
          )}
        </Card>
      </Grid>
    </div>
  );
}
