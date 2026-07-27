import { z } from 'zod';
import { INTEGRATION_TYPES } from '../../models/integration.model';

export const connectIntegrationSchema = z.object({
  type: z.enum(INTEGRATION_TYPES),
  config: z.record(z.unknown()).default({}),
});

export const updateIntegrationSchema = z.object({
  config: z.record(z.unknown()).optional(),
  enabled: z.boolean().optional(),
});

export type ConnectIntegrationInput = z.infer<typeof connectIntegrationSchema>;
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
