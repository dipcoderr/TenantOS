import dotenv from 'dotenv';

dotenv.config();

const parseList = (val, fallback) =>
  (val || fallback)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  baseDomains: parseList(process.env.BASE_DOMAINS, 'tenantos.com,tenantos.local,lvh.me,localhost'),
  masterMongoUri: process.env.MASTER_MONGO_URI || 'mongodb://127.0.0.1:27017/tenantos_master',
  defaultTenantMongoBase: (process.env.DEFAULT_TENANT_MONGO_BASE || 'mongodb://127.0.0.1:27017').replace(/\/+$/, ''),
  jwtSecret: process.env.JWT_SECRET || 'tenantos-dev-fallback-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  allowHeaderTenantFallback: String(process.env.ALLOW_HEADER_TENANT_FALLBACK ?? 'true').toLowerCase() === 'true',
  maxTenantPools: Number(process.env.MAX_TENANT_POOLS || 50),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
};

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'admin',
  'app',
  'platform',
  'master',
  'static',
  'cdn',
  'mail',
  'docs',
  'status',
]);
