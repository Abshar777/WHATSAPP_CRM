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
  // Back off reconnects so a missing Redis (dev without broadcasts) doesn't spam logs.
  retryStrategy: (times: number) => Math.min(times * 2000, 30000),
};

// Log the "Redis unavailable" condition once instead of on every reconnect attempt.
let redisWarned = false;
export function onRedisError(err: Error & { code?: string }) {
  if (redisWarned) return;
  redisWarned = true;
  console.warn(
    `[redis] broadcast queue unavailable (${err.code ?? err.message}). ` +
      'Campaign sending is disabled until Redis is running — everything else works.',
  );
}

export interface BroadcastJobData {
  orgId: string;
  broadcastId: string;
  contactId: string;
}

export const broadcastQueue = new Queue<BroadcastJobData, unknown, string>('broadcast', { connection });
// Prevent an unhandled 'error' event (e.g. Redis down) from crashing the process.
broadcastQueue.on('error', onRedisError);

/** Start the worker. Rate-limited well under Meta's throughput to stay polite. */
export function initBroadcastWorker(processor: Processor<BroadcastJobData>) {
  const worker = new Worker<BroadcastJobData>('broadcast', processor, {
    connection,
    concurrency: 5,
    limiter: { max: 20, duration: 1000 }, // ≤20 sends/sec
  });
  worker.on('error', onRedisError);
  worker.on('failed', (job, err) => {
    console.error(`[broadcast] job ${job?.id} failed: ${err.message}`);
  });
  return worker;
}
