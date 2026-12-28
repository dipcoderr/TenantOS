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
} from '../components/ui';

export function BillingPage() {
  const { can } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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
      await apiRequest('/api/billing/plan', { method: 'PUT', body: { plan: planKey } });
      setNotice(`Subscription plan updated to "${planKey}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const billing = data?.billing;
  const usage = billing?.usage;

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>Metered Billing</PageTitle>
          <PageSubtitle>
            Stripe-ready usage metering scaffold for Week 4 · Guarded by <code>billing:edit</code> permission.
          </PageSubtitle>
        </div>
        <Badge $tone={data?.stripeConfigured ? 'success' : 'warning'}>
          {data?.stripeConfigured ? 'Stripe Connected' : 'Stripe Sandbox Ready'}
        </Badge>
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      {usage && (
        <Grid $cols={3} style={{ marginBottom: 20 }}>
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
          </Card>
          <Card>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>METERED API CALLS</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
              {usage.apiCallsUsed.toLocaleString()}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              Quota: {usage.apiQuota.toLocaleString()} / mo
            </div>
          </Card>
        </Grid>
      )}

      {data?.plans && (
        <Grid $cols={3}>
          {Object.entries(data.plans).map(([key, plan]) => {
            const active = billing?.plan === key;
            return (
              <Card key={key} style={{ borderColor: active ? 'var(--brand-primary)' : undefined }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 17 }}>{plan.label}</strong>
                  {active && <Badge $tone="brand">Active</Badge>}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, margin: '12px 0' }}>
                  ${plan.monthlyPriceUsd}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>/mo</span>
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
                  {active ? 'Current Plan' : can('billing', 'edit') ? `Switch to ${plan.label}` : 'Needs billing:edit'}
                </Button>
              </Card>
            );
          })}
        </Grid>
      )}
    </div>
  );
}
