import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../utils/api';
import { resolveCurrentTenantHost } from '../utils/tenantHost';

const TenantThemeContext = createContext(null);

function applyCssBranding(branding = {}) {
  const root = document.documentElement;
  if (branding.primaryColor) {
    root.style.setProperty('--brand-primary', branding.primaryColor);
    root.style.setProperty('--brand-primary-hover', branding.primaryHover || branding.primaryColor);
  }
  if (branding.accentColor) {
    root.style.setProperty('--brand-accent', branding.accentColor);
  }
  if (branding.surfaceTint) {
    root.style.setProperty('--brand-surface-tint', branding.surfaceTint);
  }
  root.setAttribute('data-theme', branding.themeMode === 'dark' ? 'dark' : 'light');

  if (branding.companyName) {
    document.title = `${branding.companyName} — TenantOS Workspace`;
  }
}

export function TenantThemeProvider({ children }) {
  const [hostInfo, setHostInfo] = useState(() => resolveCurrentTenantHost());
  const [tenant, setTenant] = useState(null);
  const [resolutionSource, setResolutionSource] = useState('none');
  const [loading, setLoading] = useState(Boolean(hostInfo.subdomain));
  const [error, setError] = useState(null);

  const loadTenantBranding = useCallback(async (overrideSubdomain) => {
    const info = overrideSubdomain
      ? { ...resolveCurrentTenantHost(), subdomain: overrideSubdomain }
      : resolveCurrentTenantHost();

    setHostInfo(info);
    if (!info.subdomain) {
      setTenant(null);
      setLoading(false);
      setError(null);
      document.documentElement.setAttribute('data-theme', 'light');
      document.title = 'TenantOS — Multi-Tenant B2B SaaS Platform';
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest('/api/tenant/branding', { skipAuth: true });
      setTenant(data.tenant);
      setResolutionSource(data.resolutionSource || info.source);
      applyCssBranding(data.tenant.branding);
    } catch (err) {
      setTenant(null);
      setError(err.message || 'Failed to resolve tenant workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTenantBranding();
  }, [loadTenantBranding]);

  const updateBrandingLocal = useCallback((nextBranding) => {
    setTenant((prev) => (prev ? { ...prev, branding: { ...prev.branding, ...nextBranding } } : prev));
    applyCssBranding(nextBranding);
  }, []);

  const updateFeatureFlagsLocal = useCallback((nextFlags) => {
    setTenant((prev) =>
      prev ? { ...prev, featureFlags: { ...prev.featureFlags, ...nextFlags } } : prev
    );
  }, []);

  return (
    <TenantThemeContext.Provider
      value={{
        hostInfo,
        subdomain: hostInfo.subdomain,
        tenant,
        resolutionSource,
        loading,
        error,
        refreshTenant: loadTenantBranding,
        applyBrandingPreview: applyCssBranding,
        updateBrandingLocal,
        updateFeatureFlagsLocal,
      }}
    >
      {children}
    </TenantThemeContext.Provider>
  );
}

export function useTenantTheme() {
  const ctx = useContext(TenantThemeContext);
  if (!ctx) throw new Error('useTenantTheme must be used inside TenantThemeProvider');
  return ctx;
}
