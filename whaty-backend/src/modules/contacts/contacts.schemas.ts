import { z } from 'zod';
import { normalizePhone } from '../../lib/csv';

export const createContactSchema = z.object({
  waPhone: z.string().transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'invalid phone number' }); return z.NEVER; }
    return n;
  }),
  name: z.string().max(120).optional(),
  attributes: z.record(z.string()).optional(),
  tags: z.array(z.string().min(1).max(40)).max(30).optional(),
  stage: z.string().max(60).optional(),
  phonebookIds: z.array(z.string()).optional(),
});
export type CreateContactInput = z.infer<typeof createContactSchema>;

export const createPhonebookSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(280).optional(),
});

export const updatePhonebookSchema = z
  .object({
    name: z.string().min(1).max(80).optional(),
    description: z.string().max(280).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'nothing to update' });

export const bulkContactsSchema = z.object({
  contactIds: z.array(z.string()).min(1).max(1000),
  action: z.enum(['addToPhonebook', 'removeFromPhonebook', 'optOut', 'optIn', 'delete']),
  phonebookId: z.string().optional(),
});
export type BulkContactsInput = z.infer<typeof bulkContactsSchema>;

export const importContactsSchema = z.object({
  csv: z.string().min(1),
  phonebookId: z.string().optional(),
});
