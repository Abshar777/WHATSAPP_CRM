import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { HttpError } from '../lib/errors';
import { ApiKey } from '../models/api-key.model';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** orgId resolved from a valid API key (public API routes). */
      apiOrgId?: string;
    }
  }
}

export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/**
 * Authenticates public API requests via an API key supplied as either
 * `X-API-Key: <key>` or `Authorization: Bearer <key>`. Sets req.apiOrgId.
 */
export const requireApiKey: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers['x-api-key'];
    const fromHeader = Array.isArray(header) ? header[0] : header;
    const auth = req.headers.authorization;
    const fromBearer = auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
    const key = (fromHeader || fromBearer)?.trim();

    if (!key) return next(new HttpError(401, 'Missing API key', 'NO_API_KEY'));

    const record = await ApiKey.findOne({ keyHash: hashKey(key), revoked: false });
    if (!record) return next(new HttpError(401, 'Invalid or revoked API key', 'BAD_API_KEY'));

    req.apiOrgId = record.orgId.toString();
    // Best-effort last-used stamp; don't block the request on it.
    ApiKey.updateOne({ _id: record._id }, { lastUsedAt: new Date() }).catch(() => undefined);
    next();
  } catch (err) {
    next(err);
  }
};
