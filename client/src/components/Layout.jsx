import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { useAuth } from '../context/AuthContext';
import { useTenantTheme } from '../context/TenantThemeContext';
import { clearDevTenant } from '../utils/tenantHost';
import { Badge, Button, TenantAvatar } from './ui';

const Shell = styled.div`
  display: grid;
  grid-template-columns: 256px minmax(0, 1fr);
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

        <Nav>
          <StyledLink to="/dashboard">Overview</StyledLink>
          {can('projects', 'read') && <StyledLink to="/projects">Projects</StyledLink>}
          {can('users', 'read') && <StyledLink to="/members">Members & Invites</StyledLink>}
          {can('roles', 'read') && <StyledLink to="/roles">RBAC Roles</StyledLink>}
          {(can('branding', 'read') || can('features', 'read')) && (
            <StyledLink to="/settings">Branding & Flags</StyledLink>
          )}
          {hasFeature('meteredBilling') && can('billing', 'read') && (
            <StyledLink to="/billing">Metered Billing</StyledLink>
          )}
          {hasFeature('auditLogs') && can('audit', 'read') && (
            <StyledLink to="/audit">Security Audit</StyledLink>
          )}
        </Nav>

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
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Host: <code style={{ color: 'var(--text-primary)' }}>{window.location.host}</code>
          </div>
        </Topbar>
        <Content>{children}</Content>
      </Main>
    </Shell>
  );
}
