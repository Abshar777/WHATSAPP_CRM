import { HttpError } from '../../lib/errors';
import { Chatbot, type ChatbotDoc } from '../../models/chatbot.model';
import { FlowSession } from '../../models/flow-session.model';
import { aiConfigured } from '../../lib/claude';
import { simulateFlow, type SimTurn } from './bot.service';
import { PREBUILT_TEMPLATES, findPrebuilt } from './chatbots.templates';
import type { CreateChatbotInput, SimulateInput, UpdateChatbotInput } from './chatbots.schemas';

function view(b: InstanceType<typeof Chatbot>) {
  return {
    id: b.id,
    name: b.name,
    enabled: b.enabled,
    triggerKeywords: b.triggerKeywords,
    matchAll: b.matchAll,
    nodes: b.nodes,
    edges: b.edges,
    aiConfig: b.aiConfig,
    awayMessage: b.awayMessage,
    workingHours: b.workingHours,
    nodeCount: (b.nodes ?? []).length,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
  };
}

export async function listChatbots(orgId: string) {
  const bots = await Chatbot.find({ orgId }).sort({ createdAt: -1 });
  return bots.map(view);
}

export async function getChatbot(orgId: string, id: string) {
  const bot = await Chatbot.findOne({ _id: id, orgId });
  if (!bot) throw new HttpError(404, 'Chatbot not found');
  return view(bot);
}

export async function createChatbot(orgId: string, input: CreateChatbotInput) {
  const bot = await Chatbot.create({ orgId, ...input });
  return view(bot);
}

export async function createFromTemplate(orgId: string, key: string) {
  const tpl = findPrebuilt(key);
  if (!tpl) throw new HttpError(404, 'Unknown template');
  const bot = await Chatbot.create({ orgId, ...tpl.bot });
  return view(bot);
}

export async function updateChatbot(orgId: string, id: string, input: UpdateChatbotInput) {
  const bot = await Chatbot.findOneAndUpdate({ _id: id, orgId }, { $set: input }, { new: true });
  if (!bot) throw new HttpError(404, 'Chatbot not found');
  return view(bot);
}

export async function deleteChatbot(orgId: string, id: string) {
  const bot = await Chatbot.findOneAndDelete({ _id: id, orgId });
  if (!bot) throw new HttpError(404, 'Chatbot not found');
  await FlowSession.deleteMany({ orgId, chatbotId: id });
  return { deleted: true };
}

export async function toggleChatbot(orgId: string, id: string, enabled: boolean) {
  const bot = await Chatbot.findOneAndUpdate({ _id: id, orgId }, { $set: { enabled } }, { new: true });
  if (!bot) throw new HttpError(404, 'Chatbot not found');
  return view(bot);
}

/** Run the pure simulator against either a saved bot or an ad-hoc definition. */
export async function simulate(orgId: string, id: string | null, input: SimulateInput): Promise<{ transcript: SimTurn[]; aiConfigured: boolean }> {
  let def: ChatbotDoc;
  if (id) {
    const saved = await Chatbot.findOne({ _id: id, orgId });
    if (!saved) throw new HttpError(404, 'Chatbot not found');
    def = { ...saved.toObject(), ...(input.bot ?? {}) } as ChatbotDoc;
  } else {
    if (!input.bot) throw new HttpError(400, 'A bot definition is required for ad-hoc simulation');
    def = {
      name: input.bot.name ?? 'Untitled',
      enabled: true,
      triggerKeywords: input.bot.triggerKeywords ?? [],
      matchAll: input.bot.matchAll ?? false,
      nodes: input.bot.nodes ?? [],
      edges: input.bot.edges ?? [],
      aiConfig: input.bot.aiConfig ?? { enabled: false, systemPrompt: '', knowledge: '' },
      awayMessage: input.bot.awayMessage ?? null,
      workingHours: input.bot.workingHours ?? { enabled: false, timezone: 'UTC', days: [], start: '09:00', end: '17:00' },
    } as unknown as ChatbotDoc;
  }
  const transcript = await simulateFlow(def, input.inputs);
  return { transcript, aiConfigured };
}

export function listPrebuilt() {
  return PREBUILT_TEMPLATES.map((t) => ({ key: t.key, name: t.name, description: t.description }));
}
