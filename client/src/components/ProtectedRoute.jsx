import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTenantTheme } from '../context/TenantThemeContext';
import { Layout } from './Layout';

export function ProtectedRoute({ children }) {
  const { subdomain, loading: tenantLoading } = useTenantTheme();
  const { isAuthenticated, loading: authLoading } = useAuth();

  if (tenantLoading || authLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Resolving isolated tenant context…
      </div>
    );
  }

  if (!subdomain) {
    return <Navigate to="/" replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Layout>{children}</Layout>;
}
