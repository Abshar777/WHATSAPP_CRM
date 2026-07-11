import { createServer } from 'node:http';
import { createApp } from './app';
import { config } from './config';
import { connectDb } from './db';
import { processBroadcastRecipient } from './modules/campaigns/campaigns.service';
import { initBroadcastWorker } from './queue';
import { initRealtime } from './realtime';

const db = await connectDb();
console.log(`✓ MongoDB connected (db: ${db.name})`);

const httpServer = createServer(createApp());
initRealtime(httpServer);

initBroadcastWorker(processBroadcastRecipient);
console.log('✓ Broadcast worker started (Redis)');

httpServer.listen(config.PORT, () => {
  console.log(`🚀 Whaty API running on http://localhost:${config.PORT}/api  (realtime: ws)`);
});
