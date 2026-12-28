import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, Grid, PageHeader, PageSubtitle, PageTitle, AlertBanner } from '../components/ui';

export function Dashboard() {
  const { user, can, hasFeature } = useAuth();
  const [context, setContext] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/tenant/context')
      .then(setContext)
      .catch((err) => setError(err.message));
  }, []);

  const billing = context?.tenant?.billing || {};
  const apiPct = billing.monthlyApiQuota
    ? Math.min(100, Math.round(((billing.currentPeriodApiCalls || 0) / billing.monthlyApiQuota) * 100))
    : 0;

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>Welcome back, {user?.name}</PageTitle>
          <PageSubtitle>
            Workspace <strong>{user?.tenant?.name}</strong> · Authenticated as{' '}
            <Badge $tone="brand">{user?.role?.name}</Badge>
          </PageSubtitle>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {can('projects', 'read') && (
            <Link to="/projects">
              <Button $sm $variant="outline">Open Projects</Button>
            </Link>
          )}
          {can('roles', 'read') && (
            <Link to="/roles">
              <Button $sm>Manage RBAC</Button>
            </Link>
          )}
        </div>
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}

      <Grid $cols={4} style={{ marginBottom: 20 }}>
        <Card>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>ISOLATED PROJECTS</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{context?.counts?.projects ?? '—'}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>WORKSPACE MEMBERS</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{context?.counts?.users ?? '—'}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>RBAC ROLES</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{context?.counts?.roles ?? '—'}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>AUDIT EVENTS</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8 }}>{context?.counts?.auditLogs ?? '—'}</div>
        </Card>
      </Grid>

      <Grid $cols={2} style={{ marginBottom: 20 }}>
        <Card>
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Database-per-Tenant Isolation</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            <div>Strategy: <Badge $tone="success">{context?.database?.isolationStrategy || 'database-per-tenant'}</Badge></div>
            <div>Active Database: <code>{context?.database?.name || user?.tenant?.dbName}</code></div>
            <div>Resolution Source: <code>{context?.resolutionSource || '—'}</code></div>
            <div>
              Connection Pool: <strong>{context?.pool?.activeTenantCount ?? 1}</strong> / {context?.pool?.maxTenants ?? 50} cached tenant handles
            </div>
          </div>
        </Card>

        <Card>
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Metered API Usage (Stripe Cron)</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 8 }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {(billing.currentPeriodApiCalls || 0).toLocaleString()} / {(billing.monthlyApiQuota || 100000).toLocaleString()} calls
            </span>
            <strong>{apiPct}%</strong>
          </div>
          <div style={{ height: 8, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden', marginBottom: 12 }}>
            <div style={{ height: '100%', width: `${apiPct}%`, background: 'var(--brand-primary)', borderRadius: 999 }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)' }}>
            <span>Pending sync delta: <strong>{billing.pendingUsageToSync || 0}</strong></span>
            <span>
              Last sync:{' '}
              {billing.lastUsageSyncAt ? new Date(billing.lastUsageSyncAt).toLocaleTimeString() : 'Not synced yet'}
            </span>
          </div>
          {hasFeature('meteredBilling') && can('billing', 'read') && (
            <div style={{ marginTop: 12 }}>
              <Link to="/billing">
                <Button $sm $variant="outline">Open Billing & Sync Logs</Button>
              </Link>
            </div>
          )}
        </Card>
      </Grid>

      <Card>
        <h3 style={{ marginTop: 0, fontSize: 15 }}>Your Active Permissions ({user?.permissions?.length || 0})</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(user?.permissions || []).map((perm) => (
            <Badge key={perm} $tone="brand">
              <code>{perm}</code>
            </Badge>
          ))}
        </div>
      </Card>
    </div>
  );
}
