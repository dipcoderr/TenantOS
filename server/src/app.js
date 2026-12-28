import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import platformRoutes from './routes/platform.js';
import authRoutes from './routes/auth.js';
import tenantRoutes from './routes/tenant.js';
import rbacRoutes from './routes/rbac.js';
import projectRoutes from './routes/projects.js';
import auditRoutes from './routes/audit.js';
import billingRoutes from './routes/billing.js';
import webhookRoutes from './routes/webhooks.js';
import { resolveTenant } from './middleware/tenantResolver.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Reflect origin dynamically to support wildcard subdomains (*.lvh.me, *.tenantos.local, localhost)
  app.use(
    cors({
      origin: (origin, callback) => callback(null, true),
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Subdomain'],
    })
  );

  // Stripe webhook requires raw body for signature verification (mounted before express.json)
  app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      service: 'tenantos-api',
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  // Platform-level routes (Master DB only — no tenant subdomain required)
  app.use('/api/platform', platformRoutes);

  // Tenant-scoped routes (strictly require resolved subdomain + isolated DB connection pool)
  app.use('/api/tenant', resolveTenant, tenantRoutes);
  app.use('/api/auth', resolveTenant, authRoutes);
  app.use('/api/rbac', resolveTenant, rbacRoutes);
  app.use('/api/projects', resolveTenant, projectRoutes);
  app.use('/api/audit', resolveTenant, auditRoutes);
  app.use('/api/billing', resolveTenant, billingRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
