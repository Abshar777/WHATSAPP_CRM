import { encrypt } from '../../lib/crypto';
import { HttpError } from '../../lib/errors';
import { getPhoneNumberInfo } from '../../lib/graph';
import { WabaAccount } from '../../models/waba-account.model';

/**
 * Validates credentials against the Graph API, then upserts the org's WABA
 * (one number per org). Shared by manual connect and Embedded Signup.
 */
export async function storeWaba(orgId: string, phoneNumberId: string, accessToken: string, wabaId?: string | null) {
  const claimed = await WabaAccount.findOne({ phoneNumberId, orgId: { $ne: orgId } });
  if (claimed) throw new HttpError(409, 'This phone number is already connected to another organization');

  const info = await getPhoneNumberInfo(phoneNumberId, accessToken);

  return WabaAccount.findOneAndUpdate(
    { orgId },
    {
      orgId,
      phoneNumberId,
      wabaId: wabaId ?? null,
      // Encrypted at rest — findOneAndUpdate bypasses schema setters, so encrypt here.
      accessToken: encrypt(accessToken),
      displayPhoneNumber: info.display_phone_number ?? null,
      verifiedName: info.verified_name ?? null,
      qualityRating: info.quality_rating ?? null,
      status: 'CONNECTED',
    },
    { upsert: true, new: true },
  );
}
