# TenantOS — Multi-Tenant B2B SaaS Architecture

A full-stack reference implementation of **Project 2 — "TenantOS"** built with **Express.js, MongoDB/Mongoose (Database-per-Tenant), Node.js dynamic RBAC, React, React Router, and Styled Components**.

## Key Architecture Highlights

1. **Dynamic Tenant Routing (`server/src/middleware/tenantResolver.js`)**
   - Extracts tenant identifier from wildcard subdomains (`acme.tenantos.com`, `acme.lvh.me:5173`, `acme.localhost:5173`).
   - Resolves tenant configuration and DB mapping from the Master DB (`tenantos_master`).
   - If a real subdomain exists in `Host`, it **always** takes precedence over `X-Tenant-Subdomain` to prevent header spoofing.

2. **Database-per-Tenant Connection Pooling (`server/src/db/tenantConnectionPool.js`)**
   - Maintains pooled cluster connections and LRU-cached isolated tenant DB handles (`tenantos_acme`, `tenantos_nova`, etc.).
   - No shared-collection `companyId` filter is required inside controllers—isolation is enforced at the MongoDB database boundary.
   - `dbUri` is marked `select: false` in the Master DB schema so connection strings are never returned to clients.

3. **Strict Cross-Tenant JWT Protection (`server/src/middleware/auth.js`)**
   - Every JWT is bound to `tenantId`, `subdomain`, `dbName`, and `aud`.
   - Reusing Tenant A's JWT against Tenant B's subdomain returns `403 TENANT_MISMATCH` and logs a `CROSS_TENANT_ACCESS_BLOCKED` event to both the Master `SecurityEvent` collection and the target tenant's `AuditLog`.

4. **Dynamic RBAC Engine (`server/src/rbac/`)**
   - Evaluates `Subject (Role) → Action → Resource` before executing controllers.
   - Supports system roles (`Admin`, `Manager`, `Viewer`) and tenant-scoped custom roles (`Billing Auditor`, `Lab Researcher`, or any new role created via the UI).
   - Same email (`alex@shared.dev`) can hold **Admin** in `acme` and **Viewer** in `nova`.

5. **White-Labeling UI (`client/src/context/TenantThemeContext.jsx`)**
   - Single React codebase reads `window.location.host` to resolve the tenant, fetches `/api/tenant/branding`, and updates CSS custom properties (`--brand-primary`, `--brand-surface-tint`, `data-theme`, logo, title) dynamically.

## Quick Start

```bash
# 1. Install dependencies
npm run install:all

# 2. Ensure MongoDB is running locally on 127.0.0.1:27017
# 3. Seed two isolated tenants (tenantos_acme and tenantos_nova)
npm run seed

# 4. Run the automated security audit (Weeks 1–3 + Mid-Project Review)
npm run audit

# 5. Start API (port 4000) and Web UI (port 5173) in separate terminals
npm run dev:server
npm run dev:client
```

## Testing Wildcard Subdomains Locally

`lvh.me` resolves automatically to `127.0.0.1` without editing `/etc/hosts`:
- **Acme Cloud Corp (Blue):** `http://acme.lvh.me:5173`
- **Nova BioLabs (Emerald):** `http://nova.lvh.me:5173`
- **Platform Directory / Tenant Provisioner:** `http://localhost:5173`

*(On bare `localhost:5173`, you can also click directly into any workspace via `?tenant=acme` / `?tenant=nova`.)*

## Seeded Demo Accounts

All seeded users share the password: **`Password123!`**

| Workspace | Email | Role |
| :--- | :--- | :--- |
| `acme` | `alex@shared.dev` | **Admin** |
| `acme` | `maya@acme.com` | Manager |
| `acme` | `sam@acme.com` | Billing Auditor *(custom role with `billing:edit`)* |
| `acme` | `liam@acme.com` | Viewer |
| `nova` | `elena@nova.bio` | **Admin** |
| `nova` | `jordan@nova.bio` | Lab Researcher *(custom role)* |
| `nova` | `alex@shared.dev` | **Viewer** *(same email, different role!)* |

## Week 4 & Final Review Complete

- **Metered Billing (Stripe):** Integrated `stripe` SDK (`server/src/services/stripeService.js`) with Billing Meter Events, Checkout Sessions, and signature-verified webhooks (`POST /api/webhooks/stripe`). Gracefully runs in deterministic sandbox simulation mode when `STRIPE_SECRET_KEY` is empty.
- **Node.js Cron Usage Sync:** `server/src/jobs/usageSyncCron.js` (`node-cron`) periodically syncs each tenant's unsynced `pendingUsageToSync` API call delta with idempotency keys, logs history on the tenant record, and writes confirmation entries to each tenant's isolated `AuditLog`.
- **Refine & Polish:** Sidebar navigation (`client/src/components/Layout.jsx`) hides unauthorized modules based on RBAC permissions and feature flags, with live visual indicators showing visible vs. RBAC-filtered module counts and a live metered usage progress card on the Dashboard.

## Production Deployment (Vercel + Render + MongoDB Atlas)

- **Backend (Render):** Includes `render.yaml` Blueprint (`rootDir: server`, health check `/api/health`, `node-cron` runs natively in the always-on Node service).
  - Set `MASTER_MONGO_URI` (e.g. `mongodb+srv://<user>:<pass>@cluster.mongodb.net/tenantos_master?retryWrites=true&w=majority`)
  - Set `DEFAULT_TENANT_MONGO_BASE` (e.g. `mongodb+srv://<user>:<pass>@cluster.mongodb.net/?retryWrites=true&w=majority`)
  - Set `CLIENT_BASE_URL` to your deployed Vercel URL
  - Optionally set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`
- **Frontend (Vercel):** Includes `client/vercel.json` with SPA rewrites.
  - Set Root Directory to `client`
  - Set `VITE_API_BASE_URL` to your Render service URL (e.g. `https://tenantos-api.onrender.com`)
- **Seed Atlas:** After deploying, run `npm run seed` once against your Atlas `MASTER_MONGO_URI` / `DEFAULT_TENANT_MONGO_BASE` to create `tenantos_acme` and `tenantos_nova`.
