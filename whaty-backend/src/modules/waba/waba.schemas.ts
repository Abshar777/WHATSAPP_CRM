import { z } from 'zod';

export const connectWabaSchema = z.object({
  phoneNumberId: z.string().regex(/^\d+$/, 'must be the numeric phone number ID from Meta'),
  accessToken: z.string().min(20),
  wabaId: z.string().regex(/^\d+$/).optional(),
});
export type ConnectWabaInput = z.infer<typeof connectWabaSchema>;

export const embeddedSignupSchema = z.object({
  code: z.string().min(10, 'missing authorization code from Meta'),
  phoneNumberId: z.string().regex(/^\d+$/),
  wabaId: z.string().regex(/^\d+$/),
});
export type EmbeddedSignupInput = z.infer<typeof embeddedSignupSchema>;
