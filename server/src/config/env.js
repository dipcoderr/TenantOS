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
  stripeMeterEventName: process.env.STRIPE_METER_EVENT_NAME || 'tenantos_api_requests',
  usageSyncCron: process.env.USAGE_SYNC_CRON || '*/15 * * * *',
  clientBaseUrl: (process.env.CLIENT_BASE_URL || 'http://localhost:5173').replace(/\/+$/, ''),
};

export function buildTenantDbUri(baseUri, dbName) {
  const raw = String(baseUri || env.defaultTenantMongoBase).trim();
  const qIndex = raw.indexOf('?');
  const withoutQuery = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  const query = qIndex >= 0 ? raw.slice(qIndex) : '';
  const cleanBase = withoutQuery.replace(/\/+$/, '');
  return `${cleanBase}/${dbName}${query}`;
}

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
