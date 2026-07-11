import { generateAIReply, type AiTurn } from '../../lib/claude';
import { sendGraphMessage } from '../../lib/graph';
import { emitToOrg } from '../../realtime';
import { Chatbot, type ChatbotDoc, type FlowNode } from '../../models/chatbot.model';
import { Contact } from '../../models/contact.model';
import { Conversation } from '../../models/conversation.model';
import { FlowSession } from '../../models/flow-session.model';
import { Message } from '../../models/message.model';
import { WabaAccount } from '../../models/waba-account.model';

// ---------- helpers ----------

function nextOf(bot: ChatbotDoc, nodeId: string): string | null {
  const edge = (bot.edges ?? []).find((e) => e.source === nodeId);
  return edge?.target ?? null;
}

function findNode(bot: ChatbotDoc, id: string | null): FlowNode | undefined {
  if (!id) return undefined;
  return (bot.nodes ?? []).find((n) => n.id === id);
}

/** Does an enabled chatbot's trigger match this inbound text? */
export function triggerMatches(bot: ChatbotDoc, text: string): boolean {
  if (bot.matchAll) return true;
  const t = text.trim().toLowerCase();
  return (bot.triggerKeywords ?? []).some((k) => k && t.includes(k.toLowerCase()));
}

/** Is "now" within the chatbot's configured working hours? */
export function withinWorkingHours(wh: ChatbotDoc['workingHours'], now = new Date()): boolean {
  if (!wh.enabled) return true;
  const local = new Date(now.toLocaleString('en-US', { timeZone: wh.timezone || 'UTC' }));
  if (!wh.days.includes(local.getDay())) return false;
  const minutes = local.getHours() * 60 + local.getMinutes();
  const [sh, sm] = wh.start.split(':').map(Number);
  const [eh, em] = wh.end.split(':').map(Number);
  return minutes >= sh * 60 + sm && minutes < eh * 60 + em;
}

// ---------- real (DB-backed) runtime ----------

/** Send a bot reply into a conversation: persist, best-effort Graph send, emit realtime. */
async function sendBotMessage(orgId: string, conversation: any, contact: any, text: string) {
  const message = await Message.create({
    orgId,
    conversationId: conversation._id,
    contactId: contact._id,
    direction: 'OUTBOUND',
    type: 'TEXT',
    body: text,
    status: 'QUEUED',
  });

  const waba = await WabaAccount.findOne({ orgId, status: 'CONNECTED' });
  if (waba) {
    try {
      const res = await sendGraphMessage(waba.phoneNumberId, waba.accessToken, {
        to: contact.waPhone,
        type: 'text',
        text: { body: text, preview_url: true },
      });
      message.waMessageId = res.messages?.[0]?.id ?? null;
      message.status = 'SENT';
    } catch (err) {
      message.status = 'FAILED';
      message.errorMessage = err instanceof Error ? err.message : String(err);
    }
    await message.save();
  }

  conversation.lastMessageAt = new Date();
  await conversation.save();

  emitToOrg(orgId, 'message:new', {
    conversationId: conversation.id,
    message: { id: message.id, direction: 'OUTBOUND', type: 'TEXT', body: text, status: message.status, timestamp: message.timestamp },
    conversation: { id: conversation.id, contact: { id: contact.id, waPhone: contact.waPhone, name: contact.name }, unreadCount: conversation.unreadCount, lastMessageAt: conversation.lastMessageAt, status: conversation.status },
  });
}

async function historyFor(orgId: string, conversationId: unknown): Promise<AiTurn[]> {
  const msgs = await Message.find({ orgId, conversationId }).sort({ timestamp: -1 }).limit(10);
  return msgs
    .reverse()
    .filter((m) => m.body)
    .map((m) => ({ role: m.direction === 'INBOUND' ? 'user' : 'assistant', text: m.body! }));
}

/** Walk the flow from `startId`, auto-advancing message/ai nodes until a wait/handoff/end. */
async function runFrom(bot: ChatbotDoc, session: any, conversation: any, contact: any, startId: string | null) {
  let current = startId;
  let guard = 0;
  while (current && guard++ < 50) {
    const node = findNode(bot, current);
    if (!node) break;

    if (node.type === 'message') {
      if (node.data.text) await sendBotMessage(session.orgId.toString(), conversation, contact, node.data.text);
      current = nextOf(bot, node.id);
    } else if (node.type === 'ai') {
      const history = await historyFor(session.orgId.toString(), conversation._id);
      const reply = await generateAIReply(node.data.systemPrompt || bot.aiConfig.systemPrompt, bot.aiConfig.knowledge, history);
      await sendBotMessage(session.orgId.toString(), conversation, contact, reply.text);
      current = nextOf(bot, node.id);
    } else if (node.type === 'question') {
      if (node.data.text) await sendBotMessage(session.orgId.toString(), conversation, contact, node.data.text);
      session.currentNodeId = node.id;
      await session.save();
      return; // wait for the customer's reply
    } else if (node.type === 'handoff') {
      if (node.data.text) await sendBotMessage(session.orgId.toString(), conversation, contact, node.data.text);
      session.status = 'HANDOFF';
      session.currentNodeId = null;
      await session.save();
      conversation.status = 'PENDING';
      await conversation.save();
      emitToOrg(session.orgId.toString(), 'conversation:updated', { id: conversation.id, status: 'PENDING' });
      return;
    } else if (node.type === 'end') {
      if (node.data.text) await sendBotMessage(session.orgId.toString(), conversation, contact, node.data.text);
      session.status = 'COMPLETED';
      session.currentNodeId = null;
      await session.save();
      return;
    } else {
      current = nextOf(bot, node.id); // trigger or unknown → pass through
    }
  }
  session.status = 'COMPLETED';
  await session.save();
}

/** Advance a flow that's waiting at a question node, branching on the reply keyword. */
async function answerQuestion(bot: ChatbotDoc, session: any, conversation: any, contact: any, text: string) {
  const node = findNode(bot, session.currentNodeId);
  if (!node || node.type !== 'question') {
    session.status = 'COMPLETED';
    await session.save();
    return;
  }
  const t = text.trim().toLowerCase();
  const opt = (node.data.options ?? []).find((o) => o.keyword && t.includes(o.keyword.toLowerCase()));
  session.context = { ...(session.context ?? {}), [node.id]: text };

  if (opt) {
    await runFrom(bot, session, conversation, contact, opt.next);
  } else if ((node.data.options ?? []).length > 0) {
    // No option matched — re-ask.
    await sendBotMessage(session.orgId.toString(), conversation, contact, `Sorry, I didn't catch that. ${node.data.text ?? ''}`.trim());
    await session.save();
  } else {
    // Free-text question with no options → just continue.
    await runFrom(bot, session, conversation, contact, nextOf(bot, node.id));
  }
}

/** Entry point called by the webhook processor after an inbound message is stored. */
export async function runBotForInbound(orgId: string, conversation: any, contact: any, text: string) {
  if (!text?.trim()) return;

  const active = await FlowSession.findOne({ orgId, conversationId: conversation._id, status: 'ACTIVE' });
  if (active) {
    const bot = await Chatbot.findById(active.chatbotId);
    if (!bot || !bot.enabled) {
      active.status = 'COMPLETED';
      await active.save();
      return;
    }
    await answerQuestion(bot, active, conversation, contact, text);
    return;
  }

  // A conversation already handed off to a human is left alone.
  const handedOff = await FlowSession.findOne({ orgId, conversationId: conversation._id, status: 'HANDOFF' });
  if (handedOff) return;

  const bots = await Chatbot.find({ orgId, enabled: true });
  const bot = bots.find((b) => triggerMatches(b, text));
  if (!bot) return;

  if (!withinWorkingHours(bot.workingHours) && bot.awayMessage) {
    await sendBotMessage(orgId, conversation, contact, bot.awayMessage);
    return;
  }

  const trigger = (bot.nodes ?? []).find((n) => n.type === 'trigger');
  if (!trigger) return;
  const session = await FlowSession.create({ orgId, conversationId: conversation._id, contactId: contact._id, chatbotId: bot._id, currentNodeId: trigger.id });
  await runFrom(bot, session as any, conversation, contact, nextOf(bot, trigger.id));
}

// ---------- pure simulator (for the flow-test tool, no DB / no WhatsApp) ----------

export interface SimTurn {
  from: 'bot' | 'user';
  text: string;
  nodeType?: string;
}

/** Runs the flow over a scripted list of user inputs and returns the transcript. */
export async function simulateFlow(bot: ChatbotDoc, inputs: string[]): Promise<SimTurn[]> {
  const transcript: SimTurn[] = [];
  const history: AiTurn[] = [];
  const emit = async (text: string, nodeType: string) => {
    transcript.push({ from: 'bot', text, nodeType });
    history.push({ role: 'assistant', text });
  };

  const trigger = (bot.nodes ?? []).find((n) => n.type === 'trigger');
  if (!trigger) return [{ from: 'bot', text: '(flow has no trigger node)' }];

  let queue = [...inputs];
  const first = queue.shift() ?? '';
  transcript.push({ from: 'user', text: first });
  history.push({ role: 'user', text: first });
  if (!triggerMatches(bot, first)) return [...transcript, { from: 'bot', text: '(no trigger matched — bot stays silent)' }];

  let current: string | null = nextOf(bot, trigger.id);
  let guard = 0;
  while (current && guard++ < 60) {
    const node = findNode(bot, current);
    if (!node) break;
    if (node.type === 'message') {
      if (node.data.text) await emit(node.data.text, 'message');
      current = nextOf(bot, node.id);
    } else if (node.type === 'ai') {
      const reply = await generateAIReply(node.data.systemPrompt || bot.aiConfig.systemPrompt, bot.aiConfig.knowledge, history);
      await emit(reply.text, reply.usedAI ? 'ai' : 'ai (fallback)');
      current = nextOf(bot, node.id);
    } else if (node.type === 'question') {
      if (node.data.text) await emit(node.data.text, 'question');
      const opts = node.data.options ?? [];
      // Consume replies until one matches an option (mirrors the real re-ask loop).
      for (;;) {
        const answer = queue.shift();
        if (answer === undefined) return transcript; // out of scripted input → waiting
        transcript.push({ from: 'user', text: answer });
        history.push({ role: 'user', text: answer });
        if (opts.length === 0) {
          current = nextOf(bot, node.id); // free-text answer → continue
          break;
        }
        const t = answer.trim().toLowerCase();
        const opt = opts.find((o) => o.keyword && t.includes(o.keyword.toLowerCase()));
        if (opt) {
          current = opt.next;
          break;
        }
        await emit(`Sorry, I didn't catch that. ${node.data.text ?? ''}`.trim(), 'question');
      }
    } else if (node.type === 'handoff') {
      if (node.data.text) await emit(node.data.text, 'handoff');
      transcript.push({ from: 'bot', text: '(handed off to a human agent)', nodeType: 'handoff' });
      return transcript;
    } else if (node.type === 'end') {
      if (node.data.text) await emit(node.data.text, 'end');
      return transcript;
    } else {
      current = nextOf(bot, node.id);
    }
  }
  return transcript;
}
