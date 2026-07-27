// Dev helper: insert a CONNECTED WabaAccount so webhook payloads resolve to an org.
// Usage: MONGODB_URI=... bun scripts/seed-waba.ts <orgId> <phoneNumberId>
import { connectDb } from '../src/db';
import { WabaAccount } from '../src/models/waba-account.model';
import mongoose from 'mongoose';

const [orgId, phoneNumberId] = process.argv.slice(2);
if (!orgId || !phoneNumberId) throw new Error('need <orgId> <phoneNumberId>');

await connectDb();
await WabaAccount.findOneAndUpdate(
  { orgId },
  {
    orgId,
    wabaId: 'TEST_WABA',
    phoneNumberId,
    displayPhoneNumber: '+1 555 000 0000',
    verifiedName: 'Phase7 Test',
    accessToken: 'TEST_TOKEN',
    status: 'CONNECTED',
  },
  { upsert: true, new: true },
);
console.log('seeded WABA for org', orgId, 'phone', phoneNumberId);
await mongoose.disconnect();
