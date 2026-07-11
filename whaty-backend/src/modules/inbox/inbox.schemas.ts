import { z } from 'zod';
import { CONVERSATION_STATUSES } from '../../models/conversation.model';

export const updateConversationSchema = z
  .object({
    status: z.enum(CONVERSATION_STATUSES).optional(),
    // null = unassign; a userId string = assign to that user.
    assignedUserId: z.string().nullable().optional(),
    labels: z.array(z.string().min(1).max(40)).max(20).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'nothing to update' });
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;

export const addNoteSchema = z.object({
  body: z.string().min(1).max(2000),
});

export const updateContactSchema = z
  .object({
    name: z.string().max(120).nullable().optional(),
    category: z.string().max(60).nullable().optional(),
    tags: z.array(z.string().min(1).max(40)).max(30).optional(),
    optIn: z.boolean().optional(),
    stage: z.string().max(60).nullable().optional(),
    attributes: z.record(z.string()).optional(),
    phonebookIds: z.array(z.string()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'nothing to update' });
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
