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
  Select,
  Table,
} from '../components/ui';

export function MembersPage() {
  const { can } = useAuth();
  const [users, setUsers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [roles, setRoles] = useState([]);
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', roleId: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const [usersData, rolesData] = await Promise.all([
        apiRequest('/api/rbac/users'),
        apiRequest('/api/rbac/roles'),
      ]);
      setUsers(usersData.users || []);
      setInvites(usersData.invites || []);
      const rList = rolesData.roles || [];
      setRoles(rList);
      if (!inviteForm.roleId && rList.length > 0) {
        const defaultRole = rList.find((r) => r.slug === 'viewer') || rList[0];
        setInviteForm((prev) => ({ ...prev, roleId: defaultRole.id }));
      }
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleInvite = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/rbac/invites', {
        method: 'POST',
        body: inviteForm,
      });
      setNotice(`Invited ${res.invite.email} as ${res.invite.role.name}. Token: ${res.invite.token}`);
      setInviteForm((prev) => ({ ...prev, name: '', email: '' }));
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRoleChange = async (userId, roleId) => {
    setError('');
    setNotice('');
    try {
      const res = await apiRequest(`/api/rbac/users/${userId}/role`, {
        method: 'PUT',
        body: { roleId },
      });
      setNotice(`Updated ${res.user.email} to role "${res.user.role.name}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevoke = async (id) => {
    try {
      await apiRequest(`/api/rbac/invites/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>Members & Invites</PageTitle>
          <PageSubtitle>Invite teammates and assign built-in or custom RBAC roles in this workspace.</PageSubtitle>
        </div>
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      {can('users', 'invite') && (
        <Card style={{ marginBottom: 20 }}>
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Invite User</h3>
          <form onSubmit={handleInvite}>
            <Grid $cols={3}>
              <Field>
                <Label>Full Name</Label>
                <Input
                  placeholder="Devon Park"
                  value={inviteForm.name}
                  onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Email</Label>
                <Input
                  required
                  type="email"
                  placeholder="devon@company.com"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Assign Role</Label>
                <Select
                  value={inviteForm.roleId}
                  onChange={(e) => setInviteForm({ ...inviteForm, roleId: e.target.value })}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </Select>
              </Field>
            </Grid>
            <Button type="submit">Send Invite</Button>
          </form>
        </Card>
      )}

      <Card $pad="0" style={{ marginBottom: 20 }}>
        <Table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Email</th>
              <th>Status</th>
              <th>Assigned Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{u.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.title}</div>
                </td>
                <td><code>{u.email}</code></td>
                <td><Badge $tone="success">{u.status}</Badge></td>
                <td style={{ maxWidth: 220 }}>
                  {can('users', 'edit') ? (
                    <Select
                      value={u.role?.id || ''}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </Select>
                  ) : (
                    <Badge $tone="brand">{u.role?.name}</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {invites.length > 0 && (
        <Card $pad="0">
          <div style={{ padding: '14px 16px', fontWeight: 700, fontSize: 14, borderBottom: '1px solid var(--border-color)' }}>
            Pending Invitations
          </div>
          <Table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Invite Token</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {invites.map((inv) => (
                <tr key={inv.id}>
                  <td>{inv.email}</td>
                  <td><Badge $tone="brand">{inv.role?.name}</Badge></td>
                  <td><code style={{ fontSize: 12 }}>{inv.token}</code></td>
                  <td style={{ textAlign: 'right' }}>
                    {can('users', 'invite') && (
                      <Button $sm $variant="outline" onClick={() => handleRevoke(inv.id)}>
                        Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
