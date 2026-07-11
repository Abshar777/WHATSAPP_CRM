import { z } from 'zod';
import { NODE_TYPES } from '../../models/chatbot.model';

const optionSchema = z.object({
  label: z.string().default(''),
  keyword: z.string().default(''),
  next: z.string().nullable().default(null),
});

const nodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(NODE_TYPES),
  position: z.object({ x: z.number(), y: z.number() }).default({ x: 0, y: 0 }),
  data: z
    .object({
      text: z.string().optional(),
      options: z.array(optionSchema).optional(),
      systemPrompt: z.string().optional(),
      next: z.string().nullable().optional(),
    })
    .default({}),
});

const edgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
});

const aiConfigSchema = z.object({
  enabled: z.boolean().default(false),
  systemPrompt: z.string().default('You are a helpful WhatsApp support agent. Keep replies short and friendly.'),
  knowledge: z.string().default(''),
});

const workingHoursSchema = z.object({
  enabled: z.boolean().default(false),
  timezone: z.string().default('UTC'),
  days: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5]),
  start: z.string().regex(/^\d{2}:\d{2}$/).default('09:00'),
  end: z.string().regex(/^\d{2}:\d{2}$/).default('17:00'),
});

export const createChatbotSchema = z.object({
  name: z.string().min(1).max(120),
  enabled: z.boolean().default(false),
  triggerKeywords: z.array(z.string()).default([]),
  matchAll: z.boolean().default(false),
  nodes: z.array(nodeSchema).default([]),
  edges: z.array(edgeSchema).default([]),
  aiConfig: aiConfigSchema.optional(),
  awayMessage: z.string().nullable().default(null),
  workingHours: workingHoursSchema.optional(),
});
export type CreateChatbotInput = z.infer<typeof createChatbotSchema>;

export const updateChatbotSchema = createChatbotSchema.partial();
export type UpdateChatbotInput = z.infer<typeof updateChatbotSchema>;

/** Ad-hoc simulation: pass a whole bot definition (editor state) + scripted inputs. */
export const simulateSchema = z.object({
  bot: createChatbotSchema.partial().optional(),
  inputs: z.array(z.string()).min(1).max(20),
});
export type SimulateInput = z.infer<typeof simulateSchema>;

export const fromTemplateSchema = z.object({
  key: z.string().min(1),
});
