import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { apiRequest } from '../utils/api';
import { buildTenantUrl } from '../utils/tenantHost';
import { useTenantTheme } from '../context/TenantThemeContext';
import { Badge, Button, Card, Field, Grid, Input, Label, TenantAvatar, AlertBanner } from '../components/ui';

const Wrapper = styled.div`
  max-width: 1080px;
  margin: 0 auto;
  padding: 56px 24px 80px;
`;

const Hero = styled.div`
  margin-bottom: 40px;
`;

const Eyebrow = styled.div`
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--brand-primary);
  margin-bottom: 10px;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 38px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
`;

const Lead = styled.p`
  margin: 14px 0 0;
  font-size: 16px;
  color: var(--text-secondary);
  max-width: 660px;
  line-height: 1.6;
`;

const WorkspaceCard = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
  }
`;

export function PlatformLanding() {
  const { refreshTenant } = useTenantTheme();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    subdomain: '',
    primaryColor: '#7C3AED',
    adminName: '',
    adminEmail: '',
    adminPassword: 'Password123!',
  });
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');

  const loadTenants = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/platform/tenants', { skipAuth: true, skipTenantHeader: true });
      setTenants(data.tenants || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenants();
  }, []);

  const openWorkspace = (subdomain) => {
    const url = buildTenantUrl(subdomain, '/login');
    if (url.includes('?tenant=')) {
      window.history.pushState({}, '', `/?tenant=${encodeURIComponent(subdomain)}`);
      refreshTenant(subdomain);
    } else {
      window.location.href = url;
    }
  };

  const handleProvision = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/platform/tenants', {
        method: 'POST',
        body: form,
        skipAuth: true,
        skipTenantHeader: true,
      });
      setNotice(`Provisioned "${res.tenant.name}" with isolated DB "${res.tenant.dbName}".`);
      setShowCreate(false);
      setForm({
        name: '',
        subdomain: '',
        primaryColor: '#7C3AED',
        adminName: '',
        adminEmail: '',
        adminPassword: 'Password123!',
      });
      await loadTenants();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <Wrapper>
      <Hero>
        <Eyebrow>TenantOS · Enterprise Multi-Tenant SaaS</Eyebrow>
        <Title>One codebase. Isolated databases. Dynamic RBAC.</Title>
        <Lead>
          Each tenant resolves from its wildcard subdomain (e.g. <code>acme.lvh.me:5173</code> or{' '}
          <code>nova.lvh.me:5173</code>), connects to a strictly isolated MongoDB database, enforces
          per-tenant RBAC, and hydrates white-label CSS branding dynamically.
        </Lead>
      </Hero>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Active Tenant Workspaces</h2>
        <Button onClick={() => setShowCreate((s) => !s)}>
          {showCreate ? 'Close Form' : '+ Provision Tenant'}
        </Button>
      </div>

      {showCreate && (
        <Card style={{ marginBottom: 24 }}>
          <h3 style={{ marginTop: 0, marginBottom: 14, fontSize: 16 }}>Provision Isolated Tenant Database</h3>
          <form onSubmit={handleProvision}>
            <Grid $cols={3}>
              <Field>
                <Label>Company Name</Label>
                <Input
                  required
                  placeholder="Orbit Systems"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Subdomain</Label>
                <Input
                  required
                  placeholder="orbit"
                  value={form.subdomain}
                  onChange={(e) => setForm({ ...form, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                />
              </Field>
              <Field>
                <Label>Brand Primary Color</Label>
                <Input
                  type="color"
                  style={{ height: 40, padding: 4 }}
                  value={form.primaryColor}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Initial Admin Name</Label>
                <Input
                  required
                  placeholder="Priya Shah"
                  value={form.adminName}
                  onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Admin Email</Label>
                <Input
                  required
                  type="email"
                  placeholder="priya@orbit.io"
                  value={form.adminEmail}
                  onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                />
              </Field>
              <Field>
                <Label>Admin Password</Label>
                <Input
                  required
                  type="password"
                  value={form.adminPassword}
                  onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                />
              </Field>
            </Grid>
            <Button type="submit" disabled={creating}>
              {creating ? 'Provisioning DB…' : 'Create Tenant & Dedicated DB'}
            </Button>
          </form>
        </Card>
      )}

      {loading ? (
        <Card>Loading tenant registry…</Card>
      ) : (
        <Grid $cols={2}>
          {tenants.map((t) => (
            <WorkspaceCard key={t.subdomain}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <TenantAvatar $size={48} $bg={t.branding?.primaryColor}>
                  {t.branding?.logoUrl ? (
                    <img src={t.branding.logoUrl} alt={t.name} />
                  ) : (
                    t.branding?.logoInitials || 'TO'
                  )}
                </TenantAvatar>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 17, fontWeight: 700 }}>{t.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{t.branding?.tagline}</div>
                </div>
                <Badge $tone="brand">{t.billing?.plan || 'growth'}</Badge>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--text-muted)' }}>
                <div>
                  Subdomain: <code>{t.subdomain}.tenantos.com</code>
                </div>
                <div>
                  Isolated DB: <code>{t.dbName}</code>
                </div>
                <div>
                  Wildcard URL: <a href={`http://${t.subdomain}.lvh.me:5173`}>{t.subdomain}.lvh.me:5173</a>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <Button
                  style={{ background: t.branding?.primaryColor, flex: 1 }}
                  onClick={() => openWorkspace(t.subdomain)}
                >
                  Open {t.subdomain} Workspace
                </Button>
              </div>
            </WorkspaceCard>
          ))}
        </Grid>
      )}

      <Card style={{ marginTop: 28 }}>
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Seeded Demo Credentials (Password: <code>Password123!</code>)</h3>
        <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <div>• <code>alex@shared.dev</code> — <strong>Admin</strong> in <code>acme</code>, <strong>Viewer</strong> in <code>nova</code> (proves cross-tenant multi-role support)</div>
          <div>• <code>maya@acme.com</code> — Manager in <code>acme</code></div>
          <div>• <code>sam@acme.com</code> — Custom role <em>Billing Auditor</em> in <code>acme</code></div>
          <div>• <code>elena@nova.bio</code> — Admin in <code>nova</code></div>
          <div>• <code>jordan@nova.bio</code> — Custom role <em>Lab Researcher</em> in <code>nova</code></div>
        </div>
      </Card>
    </Wrapper>
  );
}
