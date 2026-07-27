import { z } from 'zod';

export const createApiKeySchema = z.object({
  name: z.string().min(2).max(80),
});

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
