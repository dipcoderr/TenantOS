import { connectMasterDb } from '../src/db/masterConnection.js';
import { createApp } from '../src/app.js';

const app = createApp();
let dbReadyPromise = null;

function ensureDb() {
  if (!dbReadyPromise) {
    dbReadyPromise = connectMasterDb().catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}

export default async function handler(req, res) {
  try {
    await ensureDb();
  } catch (err) {
    console.error('[TenantOS Serverless] Master DB connection failed:', err.message);
    return res.status(503).json({
      error: 'Database temporarily unavailable.',
      code: 'DB_UNAVAILABLE',
    });
  }
  return app(req, res);
}
