import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { config } from '../config';

/**
 * AES-256-GCM encryption for secrets at rest (WhatsApp access tokens).
 * Format: `enc:v1:` + base64( iv[12] | authTag[16] | ciphertext ).
 *
 * The key comes from ENCRYPTION_KEY (64 hex chars = 32 bytes). If unset, we
 * derive a stable dev key from JWT_ACCESS_SECRET so encryption always works —
 * but production MUST set a dedicated ENCRYPTION_KEY.
 */
const PREFIX = 'enc:v1:';

function key(): Buffer {
  const k = config.ENCRYPTION_KEY;
  if (k && /^[0-9a-fA-F]{64}$/.test(k)) return Buffer.from(k, 'hex');
  return createHash('sha256').update(config.JWT_ACCESS_SECRET).digest(); // 32 bytes
}

export function isEncrypted(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function encrypt(plain: string): string {
  if (plain == null || isEncrypted(plain)) return plain; // don't double-encrypt
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, ct]).toString('base64');
}

export function decrypt(value: string): string {
  // Tolerate legacy plaintext values so existing rows keep working.
  if (!isEncrypted(value)) return value;
  try {
    const raw = Buffer.from(value.slice(PREFIX.length), 'base64');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ct = raw.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  } catch {
    return value; // wrong/rotated key or corrupt data — fail soft rather than crash
  }
}
