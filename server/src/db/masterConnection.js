import mongoose from 'mongoose';
import { env } from '../config/env.js';

let masterConn = null;
let masterConnectPromise = null;

export async function connectMasterDb(uri = env.masterMongoUri) {
  if (masterConn && masterConn.readyState === 1) {
    return masterConn;
  }

  if (masterConnectPromise) {
    return masterConnectPromise;
  }

  masterConnectPromise = (async () => {
    try {
      const conn = mongoose.createConnection(uri, {
        maxPoolSize: 15,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 8000,
        autoIndex: true,
      });
      await conn.asPromise();
      masterConn = conn;
      return masterConn;
    } finally {
      masterConnectPromise = null;
    }
  })();

  return masterConnectPromise;
}

export function getMasterDb() {
  if (!masterConn || masterConn.readyState !== 1) {
    throw new Error('Master database connection is not initialized.');
  }
  return masterConn;
}

export async function closeMasterDb() {
  if (masterConn) {
    await masterConn.close();
    masterConn = null;
  }
}
