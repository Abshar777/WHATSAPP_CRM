import { z } from 'zod';
import { FLOW_STATUS } from '../../models/whatsapp-flow.model';

export const createFlowSchema = z.object({
  name: z.string().min(2).max(120),
  flowJson: z.record(z.unknown()).default({}),
});

export const updateFlowSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  flowJson: z.record(z.unknown()).optional(),
  status: z.enum(FLOW_STATUS).optional(),
});

export const submitFlowSchema = z.object({
  contactId: z.string().optional(),
  data: z.record(z.unknown()),
});

export type CreateFlowInput = z.infer<typeof createFlowSchema>;
export type UpdateFlowInput = z.infer<typeof updateFlowSchema>;
