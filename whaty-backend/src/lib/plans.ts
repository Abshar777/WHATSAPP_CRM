/** Subscription plan catalog. Prices in AED, mirroring the live Creatyvot pricing. */

export interface Plan {
  id: string;
  name: string;
  priceAED: number;
  includedSeats: number;
  /** Monthly outbound message allowance (soft limit, used for usage metering). */
  messageLimit: number;
  contactLimit: number;
  features: string[];
}

export const SEAT_PRICE_AED = 199;

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    priceAED: 0,
    includedSeats: 2,
    messageLimit: 1000,
    contactLimit: 500,
    features: ['Team inbox', '1 WhatsApp number', 'Basic chatbot', 'Community support'],
  },
  {
    id: 'growth',
    name: 'Growth',
    priceAED: 1200,
    includedSeats: 5,
    messageLimit: 25000,
    contactLimit: 25000,
    features: ['Everything in Free', 'Campaigns & broadcasts', 'Automations & routing', 'Analytics', 'Priority support'],
  },
  {
    id: 'ultimate',
    name: 'Ultimate',
    priceAED: 3000,
    includedSeats: 10,
    messageLimit: 100000,
    contactLimit: 100000,
    features: ['Everything in Growth', 'AI Agents', 'Unlimited automations', 'API access', 'Dedicated support'],
  },
];

export function getPlan(id: string): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}
