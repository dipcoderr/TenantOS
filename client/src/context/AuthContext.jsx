import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getTokenKey } from '../utils/api';
import { useTenantTheme } from './TenantThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { subdomain } = useTenantTheme();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrateSession = useCallback(async () => {
    if (!subdomain) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    const storedToken = localStorage.getItem(getTokenKey(subdomain));
    if (!storedToken) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/me', { token: storedToken });
      setToken(storedToken);
      setUser(data.user);
    } catch {
      localStorage.removeItem(getTokenKey(subdomain));
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [subdomain]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const login = useCallback(
    async (email, password) => {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        skipAuth: true,
      });
      localStorage.setItem(getTokenKey(subdomain), data.token);
      setToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [subdomain]
  );

  const logout = useCallback(() => {
    if (subdomain) {
      localStorage.removeItem(getTokenKey(subdomain));
    }
    setToken(null);
    setUser(null);
  }, [subdomain]);

  const can = useCallback(
    (resource, action) => {
      const perms = user?.permissions || [];
      return perms.includes(`${resource}:${action}`) || perms.includes(`${resource}:*`) || perms.includes('*:*');
    },
    [user]
  );

  const hasFeature = useCallback(
    (flagName) => Boolean(user?.tenant?.featureFlags?.[flagName]),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        logout,
        refreshMe: hydrateSession,
        can,
        hasFeature,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
