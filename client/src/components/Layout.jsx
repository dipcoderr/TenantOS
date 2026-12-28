import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { useAuth } from '../context/AuthContext';
import { useTenantTheme } from '../context/TenantThemeContext';
import { clearDevTenant } from '../utils/tenantHost';
import { Badge, Button, TenantAvatar } from './ui';

const Shell = styled.div`
  display: grid;
  grid-template-columns: 264px minmax(0, 1fr);
  min-height: 100vh;

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
  }
`;

const Sidebar = styled.aside`
  background: var(--bg-surface);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  padding: 20px 14px;
  position: sticky;
  top: 0;
  height: 100vh;

  @media (max-width: 860px) {
    position: relative;
    height: auto;
    border-right: none;
    border-bottom: 1px solid var(--border-color);
  }
`;

const BrandBlock = styled.div`
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 4px 8px 18px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 16px;
`;

const BrandName = styled.div`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.2;
`;

const BrandHost = styled.div`
  font-size: 11.5px;
  color: var(--text-muted);
  font-family: 'JetBrains Mono', monospace;
  margin-top: 2px;
`;

const Nav = styled.nav`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
`;

const StyledLink = styled(NavLink)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: var(--bg-subtle);
    color: var(--text-primary);
  }

  &.active {
    background: var(--brand-surface-tint);
    color: var(--brand-primary);
    font-weight: 600;
  }
`;

const RbacNotice = styled.div`
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  border: 1px dashed var(--border-strong);
  font-size: 11.5px;
  color: var(--text-secondary);
  line-height: 1.5;
`;

const SidebarFooter = styled.div`
  border-top: 1px solid var(--border-color);
  padding-top: 14px;
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const Main = styled.main`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const Topbar = styled.header`
  height: 60px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  gap: 12px;
`;

const Content = styled.div`
  padding: 28px;
  max-width: 1220px;
  width: 100%;
`;

export function Layout({ children }) {
  const { user, logout, can, hasFeature } = useAuth();
  const { tenant, hostInfo, refreshTenant } = useTenantTheme();
  const navigate = useNavigate();

  const branding = tenant?.branding || user?.tenant?.branding || {};

  // Canonical navigation registry — links are strictly hidden when the user lacks RBAC permissions
  const navItems = [
    { to: '/dashboard', label: 'Overview', perm: 'always', visible: true },
    { to: '/projects', label: 'Projects', perm: 'projects:read', visible: can('projects', 'read') },
    { to: '/members', label: 'Members & Invites', perm: 'users:read', visible: can('users', 'read') },
    { to: '/roles', label: 'RBAC Roles', perm: 'roles:read', visible: can('roles', 'read') },
    {
      to: '/settings',
      label: 'Branding & Flags',
      perm: 'branding:read',
      visible: can('branding', 'read') || can('features', 'read'),
    },
    {
      to: '/billing',
      label: 'Metered Billing',
      perm: 'billing:read',
      visible: hasFeature('meteredBilling') && can('billing', 'read'),
      disabledByFlag: !hasFeature('meteredBilling'),
    },
    {
      to: '/audit',
      label: 'Security Audit',
      perm: 'audit:read',
      visible: hasFeature('auditLogs') && can('audit', 'read'),
      disabledByFlag: !hasFeature('auditLogs'),
    },
  ];

  const visibleItems = navItems.filter((item) => item.visible);
  const hiddenItems = navItems.filter((item) => !item.visible);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSwitchWorkspace = () => {
    logout();
    clearDevTenant();
    refreshTenant(null);
    navigate('/');
  };

  return (
    <Shell>
      <Sidebar>
        <BrandBlock>
          <TenantAvatar $size={38} $bg={branding.primaryColor}>
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt={branding.companyName} />
            ) : (
              branding.logoInitials || 'TO'
            )}
          </TenantAvatar>
          <div style={{ minWidth: 0 }}>
            <BrandName>{branding.companyName || tenant?.name}</BrandName>
            <BrandHost>{tenant?.subdomain}.tenantos.com</BrandHost>
          </div>
        </BrandBlock>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 8px 8px',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
          }}
        >
          <span>Workspace</span>
          <span>
            {visibleItems.length}/{navItems.length} visible
          </span>
        </div>

        <Nav>
          {visibleItems.map((item) => (
            <StyledLink key={item.to} to={item.to}>
              <span>{item.label}</span>
              {item.perm !== 'always' && (
                <span
                  title={`Authorized by ${item.perm}`}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 999,
                    background: 'var(--brand-primary)',
                    opacity: 0.65,
                  }}
                />
              )}
            </StyledLink>
          ))}
        </Nav>

        {hiddenItems.length > 0 && (
          <RbacNotice>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
              RBAC-Filtered Navigation
            </div>
            <div>
              {hiddenItems.length} link{hiddenItems.length > 1 ? 's' : ''} hidden for{' '}
              <strong>{user?.role?.name}</strong>:
            </div>
            <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {hiddenItems.map((item) => (
                <span
                  key={item.to}
                  title={
                    item.disabledByFlag
                      ? 'Feature flag disabled for this tenant'
                      : `Requires ${item.perm}`
                  }
                  style={{
                    padding: '1px 6px',
                    borderRadius: 4,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    fontSize: 10.5,
                  }}
                >
                  {item.label}
                </span>
              ))}
            </div>
          </RbacNotice>
        )}

        <SidebarFooter>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{user?.name}</div>
            <div>{user?.email}</div>
            <div style={{ marginTop: 6 }}>
              <Badge $tone="brand">{user?.role?.name}</Badge>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button $sm $variant="outline" onClick={handleLogout} style={{ flex: 1 }}>
              Sign Out
            </Button>
            {!hostInfo.isWildcardSubdomain && (
              <Button $sm $variant="ghost" onClick={handleSwitchWorkspace}>
                Switch
              </Button>
            )}
          </div>
        </SidebarFooter>
      </Sidebar>

      <Main>
        <Topbar>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Badge $tone="success">Isolated DB</Badge>
            <code style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {user?.tenant?.dbName}
            </code>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5, color: 'var(--text-muted)' }}>
            <Badge $tone={hiddenItems.length > 0 ? 'warning' : 'brand'}>
              {hiddenItems.length > 0 ? `Restricted (${hiddenItems.length} hidden)` : 'Full Access'}
            </Badge>
            <span>
              Host: <code style={{ color: 'var(--text-primary)' }}>{window.location.host}</code>
            </span>
          </div>
        </Topbar>
        <Content>{children}</Content>
      </Main>
    </Shell>
  );
}
