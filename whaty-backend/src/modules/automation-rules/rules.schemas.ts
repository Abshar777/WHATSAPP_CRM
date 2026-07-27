import { z } from 'zod';
import { ACTION_TYPES, TRIGGER_TYPES } from '../../models/automation.model';

const actionSchema = z.object({
  type: z.enum(ACTION_TYPES),
  tag: z.string().optional(),
  stage: z.string().optional(),
  phonebookId: z.string().optional(),
  assignTo: z.string().optional(),
  templateName: z.string().optional(),
  templateLang: z.string().optional(),
  url: z.string().url().optional(),
});

export const createRuleSchema = z.object({
  name: z.string().min(2).max(120),
  enabled: z.boolean().default(true),
  trigger: z.object({
    type: z.enum(TRIGGER_TYPES),
    keywords: z.array(z.string()).default([]),
    matchType: z.enum(['any', 'all']).default('any'),
  }),
  actions: z.array(actionSchema).min(1),
});

export const updateRuleSchema = createRuleSchema.partial();

export type CreateRuleInput = z.infer<typeof createRuleSchema>;
export type UpdateRuleInput = z.infer<typeof updateRuleSchema>;
