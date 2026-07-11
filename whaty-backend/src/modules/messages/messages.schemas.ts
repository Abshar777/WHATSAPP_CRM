import { z } from 'zod';

const textPart = z.object({ body: z.string().min(1).max(4096) });

const templatePart = z.object({
  name: z.string().min(1),
  language: z.string().min(2).default('en_US'),
  /** Raw Meta template components (header/body params, buttons) — passed through. */
  components: z.array(z.record(z.unknown())).optional(),
});

const mediaPart = z
  .object({
    link: z.string().url().optional(),
    id: z.string().optional(),
    caption: z.string().max(1024).optional(),
    filename: z.string().optional(),
  })
  .refine((m) => Boolean(m.link) !== Boolean(m.id), { message: 'provide exactly one of link or id' });

export const sendMessageSchema = z
  .object({
    /** Recipient phone in E.164 digits without '+' (e.g. 9715xxxxxxxx). */
    to: z.string().regex(/^\d{7,15}$/, 'E.164 digits without +'),
    type: z.enum(['text', 'template', 'image', 'video', 'audio', 'document']),
    text: textPart.optional(),
    template: templatePart.optional(),
    media: mediaPart.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'text' && !val.text) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'text is required when type=text', path: ['text'] });
    }
    if (val.type === 'template' && !val.template) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'template is required when type=template', path: ['template'] });
    }
    if (['image', 'video', 'audio', 'document'].includes(val.type) && !val.media) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `media is required when type=${val.type}`, path: ['media'] });
    }
  });

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

/** Same as sendMessageSchema but the recipient is derived from the conversation. */
export const sendToConversationSchema = z
  .object({
    type: z.enum(['text', 'template', 'image', 'video', 'audio', 'document']),
    text: textPart.optional(),
    template: templatePart.optional(),
    media: mediaPart.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'text' && !val.text) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'text is required when type=text', path: ['text'] });
    }
    if (val.type === 'template' && !val.template) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'template is required when type=template', path: ['template'] });
    }
    if (['image', 'video', 'audio', 'document'].includes(val.type) && !val.media) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `media is required when type=${val.type}`, path: ['media'] });
    }
  });
