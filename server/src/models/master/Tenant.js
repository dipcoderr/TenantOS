import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    subdomain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/,
    },
    dbName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^[a-zA-Z0-9_-]+$/,
    },
    dbUri: {
      type: String,
      required: true,
      select: false, // Never leak raw connection strings in standard queries/API responses
    },
    isolationStrategy: {
      type: String,
      enum: ['database-per-tenant'],
      default: 'database-per-tenant',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'provisioning'],
      default: 'active',
    },
    branding: {
      companyName: { type: String, required: true, trim: true },
      tagline: { type: String, default: 'Enterprise Workspace' },
      logoUrl: { type: String, default: '' },
      logoInitials: { type: String, default: 'TO', maxlength: 3 },
      primaryColor: { type: String, default: '#2563EB' },
      primaryHover: { type: String, default: '#1D4ED8' },
      accentColor: { type: String, default: '#0F172A' },
      surfaceTint: { type: String, default: '#EFF6FF' },
      themeMode: { type: String, enum: ['light', 'dark'], default: 'light' },
    },
    featureFlags: {
      customRoles: { type: Boolean, default: true },
      auditLogs: { type: Boolean, default: true },
      advancedAnalytics: { type: Boolean, default: false },
      ssoSaml: { type: Boolean, default: false },
      meteredBilling: { type: Boolean, default: true },
      apiWebhooks: { type: Boolean, default: false },
    },
    billing: {
      plan: { type: String, enum: ['starter', 'growth', 'enterprise'], default: 'growth' },
      status: { type: String, enum: ['active', 'trialing', 'past_due'], default: 'active' },
      stripeCustomerId: { type: String, default: '' },
      stripeSubscriptionId: { type: String, default: '' },
      stripeSubscriptionItemId: { type: String, default: '' },
      stripeMeterEventName: { type: String, default: 'tenantos_api_requests' },
      monthlySeatLimit: { type: Number, default: 25 },
      monthlyApiQuota: { type: Number, default: 100000 },
      currentPeriodApiCalls: { type: Number, default: 0 },
      pendingUsageToSync: { type: Number, default: 0 },
      lastSyncedApiCalls: { type: Number, default: 0 },
      lastUsageSyncAt: { type: Date, default: null },
      usageSyncHistory: [
        {
          syncedAt: { type: Date, default: Date.now },
          quantity: { type: Number, required: true },
          mode: { type: String, enum: ['stripe-live', 'sandbox-simulated'], default: 'sandbox-simulated' },
          stripeEventId: { type: String, default: '' },
          status: { type: String, enum: ['succeeded', 'failed'], default: 'succeeded' },
          error: { type: String, default: '' },
        },
      ],
    },
  },
  { timestamps: true }
);

export function getTenantModel(masterConn) {
  return masterConn.models.Tenant || masterConn.model('Tenant', tenantSchema);
}
