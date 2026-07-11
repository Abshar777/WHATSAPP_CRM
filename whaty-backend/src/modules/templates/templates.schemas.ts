import { z } from 'zod';
import { TEMPLATE_CATEGORIES } from '../../models/template.model';

export const createTemplateSchema = z.object({
  // Meta template names: lowercase letters, digits, underscores.
  name: z.string().regex(/^[a-z0-9_]{1,512}$/, 'lowercase letters, digits, and underscores only'),
  category: z.enum(TEMPLATE_CATEGORIES).default('MARKETING'),
  language: z.string().min(2).default('en_US'),
  body: z.string().min(1).max(1024),
  header: z.string().max(60).optional(),
  footer: z.string().max(60).optional(),
});
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
