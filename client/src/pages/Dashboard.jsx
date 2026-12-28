import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Badge, Card, Grid, PageHeader, PageSubtitle, PageTitle, AlertBanner } from '../components/ui';

export function Dashboard() {
  const { user } = useAuth();
  const [context, setContext] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/tenant/context')
      .then(setContext)
      .catch((err) => setError(err.message));
  }, []);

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

      <Grid $cols={2}>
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
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Your Active Permissions ({user?.permissions?.length || 0})</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(user?.permissions || []).map((perm) => (
              <Badge key={perm} $tone="brand">
                <code>{perm}</code>
              </Badge>
            ))}
          </div>
        </Card>
      </Grid>
    </div>
  );
}
