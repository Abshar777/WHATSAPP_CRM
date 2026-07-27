import { z } from 'zod';
import { ROUTING_STRATEGIES } from '../../models/routing-config.model';

export const updateRoutingSchema = z.object({
  enabled: z.boolean().optional(),
  strategy: z.enum(ROUTING_STRATEGIES).optional(),
  agentIds: z.array(z.string()).optional(),
});

export type UpdateRoutingInput = z.infer<typeof updateRoutingSchema>;
