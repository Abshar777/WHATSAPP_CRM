import { createServer } from 'node:http';
import { createApp } from './app';
import { config } from './config';
import { connectDb } from './db';
import { processBroadcastRecipient } from './modules/campaigns/campaigns.service';
import { initBroadcastWorker, onRedisError } from './queue';
import { initRealtime } from './realtime';

// Safety net: a missing Redis (dev without broadcasts) surfaces as an async
// ECONNREFUSED on :6379 — log it once instead of crashing the whole API.
process.on('uncaughtException', (err: Error & { code?: string; port?: number }) => {
  if (err.code === 'ECONNREFUSED' && err.port === 6379) return onRedisError(err);
  console.error('Uncaught exception:', err);
  process.exit(1);
});

const db = await connectDb();
console.log(`✓ MongoDB connected (db: ${db.name})`);

const httpServer = createServer(createApp());
initRealtime(httpServer);

initBroadcastWorker(processBroadcastRecipient);
console.log('✓ Broadcast worker started (Redis)');

httpServer.listen(config.PORT, () => {
  console.log(`🚀 Delta Connect API running on http://localhost:${config.PORT}/api  (realtime: ws)`);
});
