import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Grid,
  PageHeader,
  PageSubtitle,
  PageTitle,
  Table,
} from '../components/ui';

export function BillingPage() {
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    try {
      const res = await apiRequest('/api/billing');
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changePlan = async (planKey) => {
    setError('');
    setNotice('');
    try {
      if (data?.stripeConfigured) {
        const checkoutRes = await apiRequest('/api/billing/checkout', {
          method: 'POST',
          body: { plan: planKey },
        });
        if (checkoutRes.checkout?.url) {
          window.location.href = checkoutRes.checkout.url;
          return;
        }
      }
      await apiRequest('/api/billing/plan', { method: 'PUT', body: { plan: planKey } });
      setNotice(`Subscription plan updated to "${planKey}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const triggerSync = async () => {
    setSyncing(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/billing/sync-usage', { method: 'POST' });
      if (res.processedTenants === 0) {
        setNotice('No pending API usage delta to sync right now.');
      } else {
        const first = res.results?.[0];
        setNotice(
          `Synced ${first?.quantity || 0} API call(s) to Stripe (${first?.mode}, event ${first?.stripeEventId}).`
        );
      }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const billing = data?.billing;
  const usage = billing?.usage;
  const history = billing?.usageSyncHistory || [];

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>Metered Billing (Stripe)</PageTitle>
          <PageSubtitle>
            Real-time API usage tracking with automated Node.js cron sync (<code>{data?.cronSchedule || '*/15 * * * *'}</code>).
          </PageSubtitle>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Badge $tone={data?.stripeConfigured ? 'success' : 'warning'}>
            {data?.stripeConfigured ? 'Stripe Live API' : 'Stripe Sandbox Mode'}
          </Badge>
          {can('billing', 'edit') && (
            <Button $sm onClick={triggerSync} disabled={syncing}>
              {syncing ? 'Syncing…' : 'Sync Usage Now'}
            </Button>
          )}
        </div>
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      {usage && (
        <Grid $cols={4} style={{ marginBottom: 20 }}>
          <Card>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>CURRENT PLAN</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>{billing.planLabel}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>${billing.monthlyPriceUsd}/mo</div>
          </Card>
          <Card>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>ACTIVE SEATS</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
              {usage.seatsUsed} / {usage.seatLimit}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Customer: <code>{billing.stripeCustomerId}</code>
            </div>
          </Card>
          <Card>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>CUMULATIVE API CALLS</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
              {usage.apiCallsUsed.toLocaleString()}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              Quota: {usage.apiQuota.toLocaleString()} / mo
            </div>
          </Card>
          <Card>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>PENDING CRON SYNC</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 8, color: 'var(--brand-primary)' }}>
              {usage.pendingUsageToSync.toLocaleString()}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Last synced: {billing.lastUsageSyncAt ? new Date(billing.lastUsageSyncAt).toLocaleTimeString() : 'Never'}
            </div>
          </Card>
        </Grid>
      )}

      {data?.plans && (
        <Grid $cols={3} style={{ marginBottom: 22 }}>
          {Object.entries(data.plans).map(([key, plan]) => {
            const active = billing?.plan === key;
            return (
              <Card key={key} style={{ borderColor: active ? 'var(--brand-primary)' : undefined }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 17 }}>{plan.label}</strong>
                  {active && <Badge $tone="brand">Active</Badge>}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, margin: '12px 0' }}>
                  ${plan.monthlyPriceUsd}
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>/mo</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
                  Up to {plan.seatLimit} seats · {plan.apiQuota.toLocaleString()} API calls
                </div>
                <Button
                  $variant={active ? 'outline' : 'primary'}
                  disabled={active || !can('billing', 'edit')}
                  onClick={() => changePlan(key)}
                  style={{ width: '100%' }}
                >
                  {active
                    ? 'Current Plan'
                    : can('billing', 'edit')
                    ? data?.stripeConfigured
                      ? `Checkout ${plan.label}`
                      : `Switch to ${plan.label}`
                    : 'Needs billing:edit'}
                </Button>
              </Card>
            );
          })}
        </Grid>
      )}

      <Card $pad="0">
        <div
          style={{
            padding: '14px 16px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <strong style={{ fontSize: 14.5 }}>Metered Usage Sync History</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Meter event: <code>{billing?.stripeMeterEventName || 'tenantos_api_requests'}</code>
            </div>
          </div>
          <Badge $tone="brand">Cron: {data?.cronSchedule || '*/15 * * * *'}</Badge>
        </div>
        <Table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Status</th>
              <th>Quantity Synced</th>
              <th>Mode</th>
              <th>Stripe Event ID</th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                  No usage sync runs recorded yet.
                </td>
              </tr>
            ) : (
              history.map((entry, idx) => (
                <tr key={entry.stripeEventId || idx}>
                  <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {new Date(entry.syncedAt).toLocaleString()}
                  </td>
                  <td>
                    <Badge $tone={entry.status === 'succeeded' ? 'success' : 'danger'}>
                      {entry.status}
                    </Badge>
                  </td>
                  <td>
                    <strong>{entry.quantity.toLocaleString()}</strong> API calls
                  </td>
                  <td>
                    <Badge $tone={entry.mode === 'stripe-live' ? 'success' : 'warning'}>
                      {entry.mode}
                    </Badge>
                  </td>
                  <td>
                    <code style={{ fontSize: 12 }}>{entry.stripeEventId || entry.error || '—'}</code>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
