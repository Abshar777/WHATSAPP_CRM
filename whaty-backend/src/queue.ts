import { Queue, Worker, type ConnectionOptions, type Processor } from 'bullmq';
import { config } from './config';

// Pass connection options (not an ioredis instance) so BullMQ uses its own bundled
// ioredis — avoids the dual-package type conflict with the top-level ioredis.
const redisUrl = new URL(config.REDIS_URL);
export const connection: ConnectionOptions = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),
  ...(redisUrl.password ? { password: redisUrl.password } : {}),
  maxRetriesPerRequest: null, // required by BullMQ blocking connections
};

export interface BroadcastJobData {
  orgId: string;
  broadcastId: string;
  contactId: string;
}

export const broadcastQueue = new Queue<BroadcastJobData, unknown, string>('broadcast', { connection });

/** Start the worker. Rate-limited well under Meta's throughput to stay polite. */
export function initBroadcastWorker(processor: Processor<BroadcastJobData>) {
  const worker = new Worker<BroadcastJobData>('broadcast', processor, {
    connection,
    concurrency: 5,
    limiter: { max: 20, duration: 1000 }, // ≤20 sends/sec
  });
  worker.on('failed', (job, err) => {
    console.error(`[broadcast] job ${job?.id} failed: ${err.message}`);
  });
  return worker;
}
