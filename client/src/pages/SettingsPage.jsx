import React, { useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenantTheme } from '../context/TenantThemeContext';
import {
  AlertBanner,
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
  TenantAvatar,
} from '../components/ui';

const FEATURE_META = [
  { key: 'customRoles', label: 'Custom RBAC Roles', desc: 'Allow admins to create custom permission matrices.' },
  { key: 'auditLogs', label: 'Security Audit Logs', desc: 'Record and expose tenant security & RBAC events.' },
  { key: 'meteredBilling', label: 'Metered Billing (Stripe)', desc: 'Enable usage tracking and subscription plan changes.' },
  { key: 'advancedAnalytics', label: 'Advanced Analytics', desc: 'Tenant usage telemetry and retention dashboards.' },
  { key: 'ssoSaml', label: 'SSO / SAML 2.0', desc: 'Enterprise identity provider federation.' },
  { key: 'apiWebhooks', label: 'API Webhooks', desc: 'Outbound webhook notifications for workspace events.' },
];

export function SettingsPage() {
  const { can, refreshMe } = useAuth();
  const { tenant, applyBrandingPreview, updateBrandingLocal, updateFeatureFlagsLocal } = useTenantTheme();

  const [branding, setBranding] = useState({
    companyName: tenant?.branding?.companyName || '',
    tagline: tenant?.branding?.tagline || '',
    logoInitials: tenant?.branding?.logoInitials || 'TO',
    logoUrl: tenant?.branding?.logoUrl || '',
    primaryColor: tenant?.branding?.primaryColor || '#2563EB',
    primaryHover: tenant?.branding?.primaryHover || '#1D4ED8',
    accentColor: tenant?.branding?.accentColor || '#0F172A',
    surfaceTint: tenant?.branding?.surfaceTint || '#EFF6FF',
    themeMode: tenant?.branding?.themeMode || 'light',
  });

  const [flags, setFlags] = useState(tenant?.featureFlags || {});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleBrandField = (key, value) => {
    const next = { ...branding, [key]: value };
    setBranding(next);
    applyBrandingPreview(next); // Live CSS variable preview!
  };

  const saveBranding = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/tenant/branding', {
        method: 'PUT',
        body: branding,
      });
      updateBrandingLocal(res.branding);
      await refreshMe();
      setNotice('White-label branding saved and applied globally.');
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleFlag = async (key) => {
    if (!can('features', 'edit')) return;
    const next = { ...flags, [key]: !flags[key] };
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/api/tenant/features', {
        method: 'PUT',
        body: { [key]: next[key] },
      });
      setFlags(res.featureFlags);
      updateFeatureFlagsLocal(res.featureFlags);
      await refreshMe();
      setNotice(`Feature flag "${key}" set to ${res.featureFlags[key]}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>White-Label Branding & Feature Flags</PageTitle>
          <PageSubtitle>
            Updates CSS variables dynamically across this tenant subdomain using the exact same React codebase.
          </PageSubtitle>
        </div>
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      <Grid $cols={2} style={{ alignItems: 'start' }}>
        <Card>
          <h3 style={{ marginTop: 0, fontSize: 16 }}>Brand Identity (CSS Variables)</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18, padding: 12, borderRadius: 10, background: 'var(--bg-subtle)' }}>
            <TenantAvatar $size={44} $bg={branding.primaryColor}>
              {branding.logoUrl ? <img src={branding.logoUrl} alt="logo" /> : branding.logoInitials}
            </TenantAvatar>
            <div>
              <div style={{ fontWeight: 700 }}>{branding.companyName}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{branding.tagline}</div>
            </div>
          </div>

          <form onSubmit={saveBranding}>
            <Field>
              <Label>Company Display Name</Label>
              <Input
                value={branding.companyName}
                disabled={!can('branding', 'edit')}
                onChange={(e) => handleBrandField('companyName', e.target.value)}
              />
            </Field>
            <Field>
              <Label>Login Tagline</Label>
              <Input
                value={branding.tagline}
                disabled={!can('branding', 'edit')}
                onChange={(e) => handleBrandField('tagline', e.target.value)}
              />
            </Field>
            <Grid $cols={2}>
              <Field>
                <Label>Primary Color</Label>
                <Input
                  type="color"
                  style={{ height: 40, padding: 4 }}
                  value={branding.primaryColor}
                  disabled={!can('branding', 'edit')}
                  onChange={(e) => {
                    const c = e.target.value;
                    const next = { ...branding, primaryColor: c, primaryHover: c };
                    setBranding(next);
                    applyBrandingPreview(next);
                  }}
                />
              </Field>
              <Field>
                <Label>Surface Tint</Label>
                <Input
                  type="color"
                  style={{ height: 40, padding: 4 }}
                  value={branding.surfaceTint}
                  disabled={!can('branding', 'edit')}
                  onChange={(e) => handleBrandField('surfaceTint', e.target.value)}
                />
              </Field>
            </Grid>
            <Grid $cols={2}>
              <Field>
                <Label>Logo Initials</Label>
                <Input
                  maxLength={3}
                  value={branding.logoInitials}
                  disabled={!can('branding', 'edit')}
                  onChange={(e) => handleBrandField('logoInitials', e.target.value.toUpperCase())}
                />
              </Field>
              <Field>
                <Label>Theme Mode</Label>
                <Select
                  value={branding.themeMode}
                  disabled={!can('branding', 'edit')}
                  onChange={(e) => handleBrandField('themeMode', e.target.value)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </Select>
              </Field>
            </Grid>
            <Field>
              <Label>Logo Image URL (optional)</Label>
              <Input
                placeholder="https://example.com/logo.png"
                value={branding.logoUrl}
                disabled={!can('branding', 'edit')}
                onChange={(e) => handleBrandField('logoUrl', e.target.value)}
              />
            </Field>
            {can('branding', 'edit') && <Button type="submit">Save Brand Theme</Button>}
          </form>
        </Card>

        <Card>
          <h3 style={{ marginTop: 0, fontSize: 16 }}>Tenant Feature Flags</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {FEATURE_META.map((f) => {
              const enabled = Boolean(flags[f.key]);
              return (
                <div
                  key={f.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: 12,
                    border: '1px solid var(--border-color)',
                    borderRadius: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{f.label}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{f.desc}</div>
                  </div>
                  <Button
                    $sm
                    $variant={enabled ? 'primary' : 'outline'}
                    disabled={!can('features', 'edit')}
                    onClick={() => toggleFlag(f.key)}
                  >
                    {enabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      </Grid>
    </div>
  );
}
