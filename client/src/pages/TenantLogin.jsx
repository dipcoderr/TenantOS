import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { useTenantTheme } from '../context/TenantThemeContext';
import { useAuth } from '../context/AuthContext';
import { clearDevTenant } from '../utils/tenantHost';
import { AlertBanner, Badge, Button, Card, Field, Input, Label, TenantAvatar } from '../components/ui';

const Page = styled.div`
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px 20px;
  background: radial-gradient(
      circle at top right,
      color-mix(in srgb, var(--brand-primary) 14%, transparent),
      transparent 48%
    ),
    var(--bg-canvas);
`;

const LoginCard = styled(Card)`
  width: 100%;
  max-width: 440px;
  padding: 32px;
  box-shadow: var(--shadow-md);
`;

export function TenantLogin() {
  const { tenant, subdomain, resolutionSource, hostInfo, loading, error: tenantError, refreshTenant } =
    useTenantTheme();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(subdomain === 'nova' ? 'elena@nova.bio' : 'alex@shared.dev');
  const [password, setPassword] = useState('Password123!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <Page>
        <div style={{ color: 'var(--text-muted)' }}>Loading tenant branding for <code>{subdomain}</code>…</div>
      </Page>
    );
  }

  if (tenantError || !tenant) {
    return (
      <Page>
        <LoginCard>
          <h2 style={{ marginTop: 0 }}>Workspace Not Found</h2>
          <AlertBanner $tone="danger">{tenantError || `Subdomain "${subdomain}" does not exist.`}</AlertBanner>
          <Button
            $variant="outline"
            onClick={() => {
              clearDevTenant();
              refreshTenant(null);
              navigate('/');
            }}
          >
            Back to Platform Directory
          </Button>
        </LoginCard>
      </Page>
    );
  }

  const branding = tenant.branding || {};

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <LoginCard>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
          <TenantAvatar $size={48} $bg={branding.primaryColor}>
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt={branding.companyName} />
            ) : (
              branding.logoInitials || 'TO'
            )}
          </TenantAvatar>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{branding.companyName}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{branding.tagline}</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          <Badge $tone="brand">{tenant.subdomain}.tenantos.com</Badge>
          <Badge $tone="success">Source: {resolutionSource}</Badge>
        </div>

        {error && <AlertBanner $tone="danger">{error}</AlertBanner>}

        <form onSubmit={handleSubmit}>
          <Field>
            <Label>Work Email</Label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </Field>
          <Field>
            <Label>Password</Label>
            <Input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </Field>
          <Button type="submit" disabled={submitting} style={{ width: '100%', marginTop: 6 }}>
            {submitting ? 'Authenticating…' : `Sign in to ${branding.companyName}`}
          </Button>
        </form>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-color)', fontSize: 12.5, color: 'var(--text-muted)' }}>
          <div style={{ marginBottom: 8 }}>
            Demo password: <code>Password123!</code>
          </div>
          {subdomain === 'acme' && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Button $sm $variant="outline" onClick={() => setEmail('alex@shared.dev')}>alex (Admin)</Button>
              <Button $sm $variant="outline" onClick={() => setEmail('maya@acme.com')}>maya (Manager)</Button>
              <Button $sm $variant="outline" onClick={() => setEmail('sam@acme.com')}>sam (Billing)</Button>
              <Button $sm $variant="outline" onClick={() => setEmail('liam@acme.com')}>liam (Viewer)</Button>
            </div>
          )}
          {subdomain === 'nova' && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Button $sm $variant="outline" onClick={() => setEmail('elena@nova.bio')}>elena (Admin)</Button>
              <Button $sm $variant="outline" onClick={() => setEmail('jordan@nova.bio')}>jordan (Researcher)</Button>
              <Button $sm $variant="outline" onClick={() => setEmail('alex@shared.dev')}>alex (Viewer)</Button>
            </div>
          )}
          {!hostInfo.isWildcardSubdomain && (
            <div style={{ marginTop: 14 }}>
              <Button
                $sm
                $variant="ghost"
                onClick={() => {
                  clearDevTenant();
                  refreshTenant(null);
                  navigate('/');
                }}
              >
                ← Back to all workspaces
              </Button>
            </div>
          )}
        </div>
      </LoginCard>
    </Page>
  );
}
