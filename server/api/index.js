import { connectMasterDb } from '../src/db/masterConnection.js';
import { createApp } from '../src/app.js';

const app = createApp();

export default async function handler(req, res) {
  try {
    // Reconnects automatically if a frozen serverless container dropped its socket;
    // returns immediately when readyState === 1.
    await connectMasterDb();
  } catch (err) {
    console.error('[TenantOS Serverless] Master DB connection failed:', err.message);
    return res.status(503).json({
      error: 'Database temporarily unavailable.',
      code: 'DB_UNAVAILABLE',
    });
  }
  return app(req, res);
}
