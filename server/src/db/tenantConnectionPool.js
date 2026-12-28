import mongoose from 'mongoose';
import { env, buildTenantDbUri } from '../config/env.js';

/**
 * Database-per-Tenant connection pool manager.
 *
 * Strategy:
 * - Each distinct MongoDB cluster URI gets a dedicated Mongoose Connection pool
 *   (so tenants can live on completely separate clusters/regions if configured).
 * - Within a shared cluster URI, each tenant database gets an isolated cached
 *   `connection.useDb(dbName, { useCache: true })` handle so queries are strictly
 *   pinned to that tenant's physical database (e.g., `tenantos_acme` vs `tenantos_nova`).
 * - LRU eviction caps active tenant handles to `MAX_TENANT_POOLS`.
 */
class TenantConnectionPool {
  constructor(maxTenants = env.maxTenantPools) {
    this.maxTenants = maxTenants;
    this.clusterConnections = new Map(); // clusterUri -> mongoose.Connection
    this.tenantHandles = new Map(); // tenantKey -> { conn, dbName, clusterUri, subdomain, lastUsedAt, hitCount }
  }

  async _getClusterConnection(clusterUri) {
    const existing = this.clusterConnections.get(clusterUri);
    if (existing && (existing.readyState === 1 || existing.readyState === 2)) {
      if (existing.readyState === 2) {
        await existing.asPromise();
      }
      return existing;
    }

    const conn = mongoose.createConnection(clusterUri, {
      maxPoolSize: 20,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 5000,
      autoIndex: true,
    });

    await conn.asPromise();
    this.clusterConnections.set(clusterUri, conn);
    return conn;
  }

  _extractClusterUriAndDbName(tenant) {
    const rawUri = tenant.dbUri || buildTenantDbUri(env.defaultTenantMongoBase, tenant.dbName);
    // Split cluster URI and optional trailing db path while preserving query string
    const qIndex = rawUri.indexOf('?');
    const withoutQuery = qIndex >= 0 ? rawUri.slice(0, qIndex) : rawUri;
    const query = qIndex >= 0 ? rawUri.slice(qIndex) : '';

    const protocolEnd = withoutQuery.indexOf('://');
    const pathStart = withoutQuery.indexOf('/', protocolEnd + 3);

    const baseUri = pathStart >= 0 ? withoutQuery.slice(0, pathStart) : withoutQuery;
    const uriDbName = pathStart >= 0 ? withoutQuery.slice(pathStart + 1) : '';
    const dbName = tenant.dbName || uriDbName;

    if (!dbName || !/^[a-zA-Z0-9_-]+$/.test(dbName)) {
      throw new Error(`Invalid tenant database name: "${dbName}"`);
    }

    return {
      clusterUri: `${baseUri}${query}`,
      dbName,
    };
  }

  async getConnection(tenant) {
    const { clusterUri, dbName } = this._extractClusterUriAndDbName(tenant);
    const key = `${tenant._id.toString()}:${dbName}`;

    const cached = this.tenantHandles.get(key);
    if (cached && cached.conn.readyState === 1) {
      cached.lastUsedAt = Date.now();
      cached.hitCount += 1;
      // Refresh LRU position
      this.tenantHandles.delete(key);
      this.tenantHandles.set(key, cached);
      return cached.conn;
    }

    // Evict least-recently-used handle if over capacity
    if (this.tenantHandles.size >= this.maxTenants) {
      const oldestKey = this.tenantHandles.keys().next().value;
      if (oldestKey) {
        this.tenantHandles.delete(oldestKey);
      }
    }

    const clusterConn = await this._getClusterConnection(clusterUri);
    const tenantDbConn = clusterConn.useDb(dbName, { useCache: true });

    this.tenantHandles.set(key, {
      conn: tenantDbConn,
      dbName,
      clusterUri: clusterUri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@'),
      subdomain: tenant.subdomain,
      lastUsedAt: Date.now(),
      hitCount: 1,
    });

    return tenantDbConn;
  }

  getStats() {
    const activeTenants = [];
    for (const [key, entry] of this.tenantHandles.entries()) {
      activeTenants.push({
        key,
        subdomain: entry.subdomain,
        dbName: entry.dbName,
        readyState: entry.conn.readyState,
        hitCount: entry.hitCount,
        lastUsedAt: new Date(entry.lastUsedAt).toISOString(),
      });
    }
    return {
      maxTenants: this.maxTenants,
      clusterPoolCount: this.clusterConnections.size,
      activeTenantCount: this.tenantHandles.size,
      activeTenants,
    };
  }

  async closeAll() {
    this.tenantHandles.clear();
    const closes = [];
    for (const conn of this.clusterConnections.values()) {
      closes.push(conn.close());
    }
    await Promise.allSettled(closes);
    this.clusterConnections.clear();
  }
}

export const tenantConnectionPool = new TenantConnectionPool();
