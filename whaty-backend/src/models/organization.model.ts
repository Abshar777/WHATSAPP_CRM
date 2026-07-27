import { Schema, model } from 'mongoose';

export interface OrganizationDoc {
  name: string;
  /** Billing plan id: 'free' | 'growth' | 'ultimate' (see lib/plans.ts). */
  plan: string;
  walletBalance: number;
  /** Paid agent seats purchased on top of the plan's included seats. */
  extraSeats: number;
  /** When the current billing cycle renews (drives usage-metering windows). */
  planRenewsAt: Date | null;
  /** Business profile (Settings page). */
  about: string | null;
  website: string | null;
  industry: string | null;
  timezone: string;
  /** Notification preferences. */
  notifyNewConversation: boolean;
  notifyCampaignComplete: boolean;
  /** Phase 11 — Conversational Components (ice-breakers, slash commands, greeting). */
  iceBreakers: string[];
  commands: { command: string; description: string }[];
  greeting: string | null;
  /** Phase 11 — Protection Mode (anti-block throttling). */
  protection: {
    enabled: boolean;
    minDelaySeconds: number;
    maxPerContactPerDay: number;
    warmup: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<OrganizationDoc>(
  {
    name: { type: String, required: true },
    plan: { type: String, default: 'free' },
    walletBalance: { type: Number, default: 0 },
    extraSeats: { type: Number, default: 0 },
    planRenewsAt: { type: Date, default: null },
    about: { type: String, default: null },
    website: { type: String, default: null },
    industry: { type: String, default: null },
    timezone: { type: String, default: 'UTC' },
    notifyNewConversation: { type: Boolean, default: true },
    notifyCampaignComplete: { type: Boolean, default: true },
    iceBreakers: { type: [String], default: [] },
    commands: {
      type: [{ _id: false, command: String, description: String }],
      default: [],
    },
    greeting: { type: String, default: null },
    protection: {
      enabled: { type: Boolean, default: false },
      minDelaySeconds: { type: Number, default: 2 },
      maxPerContactPerDay: { type: Number, default: 5 },
      warmup: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
);

export const Organization = model('Organization', organizationSchema);
