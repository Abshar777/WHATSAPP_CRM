import { HttpError } from '../../lib/errors';
import { sendGraphMessage } from '../../lib/graph';
import { isServiceWindowOpen, serviceWindowExpiresAt } from '../../lib/window';
import { emitToOrg } from '../../realtime';
import { Contact } from '../../models/contact.model';
import { Conversation, type ConversationStatus } from '../../models/conversation.model';
import { Message, type MessageType } from '../../models/message.model';
import { WabaAccount } from '../../models/waba-account.model';
import type { SendMessageInput } from './messages.schemas';

const TYPE_MAP: Record<SendMessageInput['type'], MessageType> = {
  text: 'TEXT',
  template: 'TEMPLATE',
  image: 'IMAGE',
  video: 'VIDEO',
  audio: 'AUDIO',
  document: 'DOCUMENT',
};

/** Builds the Graph API payload and the fields we persist locally. */
function buildPayload(input: SendMessageInput): {
  payload: Record<string, unknown>;
  body: string | null;
  mediaUrl: string | null;
} {
  switch (input.type) {
    case 'text':
      return {
        payload: { type: 'text', text: { body: input.text!.body, preview_url: true } },
        body: input.text!.body,
        mediaUrl: null,
      };
    case 'template':
      return {
        payload: {
          type: 'template',
          template: {
            name: input.template!.name,
            language: { code: input.template!.language },
            ...(input.template!.components ? { components: input.template!.components } : {}),
          },
        },
        body: `[template: ${input.template!.name}]`,
        mediaUrl: null,
      };
    default: {
      const media = input.media!;
      const ref = media.link ? { link: media.link } : { id: media.id };
      return {
        payload: {
          type: input.type,
          [input.type]: {
            ...ref,
            ...(media.caption && input.type !== 'audio' ? { caption: media.caption } : {}),
            ...(media.filename && input.type === 'document' ? { filename: media.filename } : {}),
          },
        },
        body: media.caption ?? null,
        mediaUrl: media.link ?? media.id ?? null,
      };
    }
  }
}

export async function sendMessage(orgId: string, input: SendMessageInput) {
  const waba = await WabaAccount.findOne({ orgId, status: 'CONNECTED' });
  if (!waba) {
    throw new HttpError(409, 'WhatsApp number not connected — complete Meta Setup first.', 'WABA_NOT_CONNECTED');
  }

  const contact = await Contact.findOneAndUpdate(
    { orgId, waPhone: input.to },
    { $setOnInsert: { orgId, waPhone: input.to } },
    { upsert: true, new: true },
  );

  let conversation = await Conversation.findOne({
    orgId,
    contactId: contact._id,
    status: { $ne: 'CLOSED' },
  }).sort({ createdAt: -1 });
  if (!conversation) {
    conversation = await Conversation.create({ orgId, contactId: contact._id });
  }

  // 24-hour window rule: free-form content only within 24h of the last inbound
  // message; templates are always allowed.
  if (input.type !== 'template' && !isServiceWindowOpen(conversation.lastInboundAt)) {
    throw new HttpError(
      422,
      'Outside the 24-hour customer service window — only approved template messages can be sent.',
      'WINDOW_CLOSED',
    );
  }

  const { payload, body, mediaUrl } = buildPayload(input);

  const message = await Message.create({
    orgId,
    conversationId: conversation._id,
    contactId: contact._id,
    direction: 'OUTBOUND',
    type: TYPE_MAP[input.type],
    body,
    mediaUrl,
    status: 'QUEUED',
  });

  try {
    const result = await sendGraphMessage(waba.phoneNumberId, waba.accessToken, {
      to: input.to,
      ...payload,
    });
    message.waMessageId = result.messages?.[0]?.id ?? null;
    message.status = 'SENT';
    await message.save();
  } catch (err) {
    message.status = 'FAILED';
    message.errorMessage = err instanceof Error ? err.message : String(err);
    await message.save();
    throw err;
  }

  conversation.lastMessageAt = new Date();
  await conversation.save();

  emitToOrg(orgId, 'message:new', {
    conversationId: conversation.id,
    message: {
      id: message.id,
      direction: 'OUTBOUND',
      type: message.type,
      body: message.body,
      mediaUrl: message.mediaUrl,
      status: message.status,
      timestamp: message.timestamp,
    },
    conversation: {
      id: conversation.id,
      contact: { id: contact.id, waPhone: contact.waPhone, name: contact.name },
      unreadCount: conversation.unreadCount,
      lastMessageAt: conversation.lastMessageAt,
      status: conversation.status,
    },
  });

  return {
    id: message.id,
    conversationId: conversation.id,
    contactId: contact.id,
    to: input.to,
    type: message.type,
    status: message.status,
    waMessageId: message.waMessageId,
    timestamp: message.timestamp,
  };
}

/** Send to an existing conversation's contact (used by the inbox composer). */
export async function sendToConversation(orgId: string, conversationId: string, input: Omit<SendMessageInput, 'to'>) {
  const conversation = await Conversation.findOne({ _id: conversationId, orgId })
    .populate<{ contactId: { waPhone: string } }>('contactId', 'waPhone')
    .catch(() => null);
  if (!conversation || !conversation.contactId) throw new HttpError(404, 'Conversation not found');
  return sendMessage(orgId, { ...input, to: conversation.contactId.waPhone } as SendMessageInput);
}

interface ConversationFilters {
  status?: ConversationStatus;
  assignee?: string; // userId, or 'unassigned', or 'me' (resolved by the route)
}

/** Conversation list with contact, last-message preview, and computed window state. */
export async function listConversations(orgId: string, filters: ConversationFilters = {}) {
  const query: Record<string, unknown> = { orgId };
  if (filters.status) query.status = filters.status;
  if (filters.assignee === 'unassigned') query.assignedUserId = null;
  else if (filters.assignee) query.assignedUserId = filters.assignee;

  const conversations = await Conversation.find(query)
    .sort({ lastMessageAt: -1, createdAt: -1 })
    .limit(100)
    .populate<{ contactId: { _id: unknown; id: string; waPhone: string; name: string | null } }>(
      'contactId',
      'waPhone name',
    );

  // One extra query for last-message previews rather than N per conversation.
  const ids = conversations.map((c) => c._id);
  const lastMsgs = await Message.aggregate([
    { $match: { conversationId: { $in: ids } } },
    { $sort: { timestamp: -1 } },
    { $group: { _id: '$conversationId', body: { $first: '$body' }, type: { $first: '$type' }, direction: { $first: '$direction' } } },
  ]);
  const previewByConv = new Map(lastMsgs.map((m) => [String(m._id), m]));

  return conversations.map((c) => {
    const p = previewByConv.get(String(c._id));
    return {
      id: c.id,
      status: c.status,
      assignedUserId: c.assignedUserId ? c.assignedUserId.toString() : null,
      labels: c.labels ?? [],
      contact: c.contactId
        ? { id: c.contactId.id, waPhone: c.contactId.waPhone, name: c.contactId.name }
        : null,
      unreadCount: c.unreadCount,
      lastMessageAt: c.lastMessageAt,
      lastMessage: p ? { body: p.body, type: p.type, direction: p.direction } : null,
      windowOpen: isServiceWindowOpen(c.lastInboundAt),
      windowExpiresAt: c.lastInboundAt ? serviceWindowExpiresAt(c.lastInboundAt) : null,
    };
  });
}

export async function listMessages(orgId: string, conversationId: string) {
  const conversation = await Conversation.findOne({ _id: conversationId, orgId }).catch(() => null);
  if (!conversation) throw new HttpError(404, 'Conversation not found');

  const messages = await Message.find({ orgId, conversationId: conversation._id })
    .sort({ timestamp: 1 })
    .limit(200);

  return messages.map((m) => ({
    id: m.id,
    direction: m.direction,
    type: m.type,
    body: m.body,
    mediaUrl: m.mediaUrl,
    status: m.status,
    errorMessage: m.errorMessage,
    timestamp: m.timestamp,
  }));
}
