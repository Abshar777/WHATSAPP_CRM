import { z } from 'zod';

export const updateSettingsSchema = z
  .object({
    name: z.string().min(2).max(120).optional(),
    about: z.string().max(1000).nullable().optional(),
    website: z.string().max(200).nullable().optional(),
    industry: z.string().max(120).nullable().optional(),
    timezone: z.string().max(60).optional(),
    notifyNewConversation: z.boolean().optional(),
    notifyCampaignComplete: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'No fields to update' });

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

// Phase 11 — Conversational Components (ice-breakers, commands, greeting).
export const conversationalSchema = z.object({
  iceBreakers: z.array(z.string().max(80)).max(4).optional(),
  commands: z.array(z.object({ command: z.string().max(32), description: z.string().max(256) })).max(30).optional(),
  greeting: z.string().max(1000).nullable().optional(),
});

// Phase 11 — Protection Mode (anti-block throttling).
export const protectionSchema = z.object({
  enabled: z.boolean().optional(),
  minDelaySeconds: z.number().int().min(0).max(60).optional(),
  maxPerContactPerDay: z.number().int().min(1).max(100).optional(),
  warmup: z.boolean().optional(),
});

export type ConversationalInput = z.infer<typeof conversationalSchema>;
export type ProtectionInput = z.infer<typeof protectionSchema>;
