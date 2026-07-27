import { randomBytes } from 'node:crypto';
import { HttpError } from '../../lib/errors';
import { hashKey } from '../../middleware/api-key';
import { ApiKey } from '../../models/api-key.model';

function view(k: InstanceType<typeof ApiKey>) {
  return {
    id: k.id,
    name: k.name,
    prefix: k.prefix,
    lastUsedAt: k.lastUsedAt,
    revoked: k.revoked,
    createdAt: k.createdAt,
  };
}

export async function listKeys(orgId: string) {
  const keys = await ApiKey.find({ orgId }).sort({ createdAt: -1 });
  return keys.map(view);
}

/** Creates a key. The plaintext is returned ONCE here and never stored. */
export async function createKey(orgId: string, name: string) {
  const secret = randomBytes(24).toString('hex'); // 48 hex chars
  const fullKey = `wk_${secret}`;
  const prefix = `wk_${secret.slice(0, 6)}…`;

  const record = await ApiKey.create({ orgId, name, prefix, keyHash: hashKey(fullKey) });
  // key is only visible in this response
  return { ...view(record), key: fullKey };
}

export async function revokeKey(orgId: string, id: string) {
  const key = await ApiKey.findOne({ _id: id, orgId }).catch(() => null);
  if (!key) throw new HttpError(404, 'API key not found');
  key.revoked = true;
  await key.save();
  return { success: true };
}
