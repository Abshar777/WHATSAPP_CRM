import { z } from 'zod';

export const createBroadcastSchema = z.object({
  name: z.string().min(1).max(120),
  templateId: z.string(),
  phonebookId: z.string().nullable().optional(),
  // One entry per template placeholder: "name" | "attr:<key>" | "text:<literal>"
  variableMapping: z.array(z.string()).max(20).optional(),
  // ISO date; if set in the future the broadcast is scheduled.
  scheduledAt: z.string().datetime().optional(),
});
export type CreateBroadcastInput = z.infer<typeof createBroadcastSchema>;
