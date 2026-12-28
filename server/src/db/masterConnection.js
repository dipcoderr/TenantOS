import mongoose from 'mongoose';
import { env } from '../config/env.js';

let masterConn = null;

export async function connectMasterDb(uri = env.masterMongoUri) {
  if (masterConn && masterConn.readyState === 1) {
    return masterConn;
  }

  masterConn = mongoose.createConnection(uri, {
    maxPoolSize: 15,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    autoIndex: true,
  });

  await masterConn.asPromise();
  return masterConn;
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
