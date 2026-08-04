import { createHmac, timingSafeEqual } from 'node:crypto';

function b64urlToBuffer(input: string): Buffer {
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

export interface SignedRequestData {
  user_id?: string;
  algorithm?: string;
  issued_at?: number;
  [k: string]: unknown;
}

/**
 * Parse & verify a Facebook `signed_request` (used by the Data Deletion and
 * Deauthorize callbacks). Format: `<base64url signature>.<base64url payload>`,
 * where signature = HMAC-SHA256(payload, appSecret). Returns the decoded payload
 * or null if the signature is invalid.
 */
export function parseSignedRequest(signedRequest: string, appSecret: string): SignedRequestData | null {
  if (!signedRequest || !appSecret) return null;
  const [sig, payload] = signedRequest.split('.', 2);
  if (!sig || !payload) return null;

  const expected = createHmac('sha256', appSecret).update(payload).digest();
  const actual = b64urlToBuffer(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const data = JSON.parse(b64urlToBuffer(payload).toString('utf8')) as SignedRequestData;
    if (data.algorithm && data.algorithm.toUpperCase() !== 'HMAC-SHA256') return null;
    return data;
  } catch {
    return null;
  }
}
