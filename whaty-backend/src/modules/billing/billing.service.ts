import { Types } from 'mongoose';
import { HttpError } from '../../lib/errors';
import { getPlan, PLANS, SEAT_PRICE_AED } from '../../lib/plans';
import { Contact } from '../../models/contact.model';
import { Message } from '../../models/message.model';
import { Organization } from '../../models/organization.model';
import { User } from '../../models/user.model';

/** Current subscription, seat usage, and metered usage vs plan limits. */
export async function getBilling(orgId: string) {
  const org = await Organization.findById(orgId);
  if (!org) throw new HttpError(404, 'Organization not found');

  const plan = getPlan(org.plan);
  const cycleStart = org.planRenewsAt
    ? new Date(org.planRenewsAt.getTime() - 30 * 24 * 60 * 60 * 1000)
    : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [seatsUsed, contactsUsed, messagesUsed] = await Promise.all([
    User.countDocuments({ orgId, active: true }),
    Contact.countDocuments({ orgId }),
    Message.countDocuments({
      orgId: new Types.ObjectId(orgId),
      direction: 'OUTBOUND',
      timestamp: { $gte: cycleStart },
    }),
  ]);

  const totalSeats = plan.includedSeats + org.extraSeats;
  const monthlyTotal = plan.priceAED + org.extraSeats * SEAT_PRICE_AED;

  return {
    plan: { id: plan.id, name: plan.name, priceAED: plan.priceAED, features: plan.features },
    extraSeats: org.extraSeats,
    seatPriceAED: SEAT_PRICE_AED,
    monthlyTotalAED: monthlyTotal,
    renewsAt: org.planRenewsAt,
    usage: {
      seats: { used: seatsUsed, limit: totalSeats },
      contacts: { used: contactsUsed, limit: plan.contactLimit },
      messages: { used: messagesUsed, limit: plan.messageLimit },
    },
    availablePlans: PLANS,
  };
}

export async function changePlan(orgId: string, planId: string) {
  if (!PLANS.some((p) => p.id === planId)) throw new HttpError(400, 'Unknown plan');
  const org = await Organization.findById(orgId);
  if (!org) throw new HttpError(404, 'Organization not found');
  org.plan = planId;
  org.planRenewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await org.save();
  return getBilling(orgId);
}

export async function setExtraSeats(orgId: string, extraSeats: number) {
  const org = await Organization.findById(orgId);
  if (!org) throw new HttpError(404, 'Organization not found');
  org.extraSeats = Math.max(0, Math.floor(extraSeats));
  await org.save();
  return getBilling(orgId);
}
