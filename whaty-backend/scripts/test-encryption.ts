// Verify WABA token encryption at rest: stored value is ciphertext, read is plaintext.
import mongoose from 'mongoose';
import { connectDb } from '../src/db';
import { WabaAccount } from '../src/models/waba-account.model';
import { encrypt, decrypt, isEncrypted } from '../src/lib/crypto';

const SECRET = 'EAAG_super_secret_token_1234567890';

// 1. round-trip
const enc = encrypt(SECRET);
console.log('round-trip:', decrypt(enc) === SECRET ? 'PASS' : 'FAIL', '| ciphertext prefixed:', isEncrypted(enc));
console.log('double-encrypt guard:', encrypt(enc) === enc ? 'PASS' : 'FAIL');
console.log('legacy plaintext tolerated:', decrypt('plain_legacy_token') === 'plain_legacy_token' ? 'PASS' : 'FAIL');

await connectDb();
const orgId = new mongoose.Types.ObjectId();
// Insert exactly how storeWaba does (encrypt on write).
await WabaAccount.create({ orgId, phoneNumberId: 'ENCTEST' + Date.now(), accessToken: encrypt(SECRET), status: 'CONNECTED' });

// Raw DB value (bypass getter with .lean()) must be ciphertext.
const raw = await WabaAccount.findOne({ orgId }).lean();
console.log('stored at rest is ciphertext:', isEncrypted(raw?.accessToken) ? 'PASS' : 'FAIL');

// Normal read (through the document getter) must be plaintext.
const doc = await WabaAccount.findOne({ orgId });
console.log('read via getter is plaintext:', doc?.accessToken === SECRET ? 'PASS' : 'FAIL');

await WabaAccount.deleteOne({ orgId });
await mongoose.disconnect();
