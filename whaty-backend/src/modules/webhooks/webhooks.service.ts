import { emitToOrg } from '../../realtime';
import { runBotForInbound } from '../chatbots/bot.service';
import { applyBroadcastStatus } from '../campaigns/campaigns.service';
import { Contact } from '../../models/contact.model';
import { Conversation } from '../../models/conversation.model';
import { Message, type MessageStatus, type MessageType } from '../../models/message.model';
import { WabaAccount } from '../../models/waba-account.model';
import { WebhookEvent } from '../../models/webhook-event.model';

/**
 * Processes WhatsApp Cloud API webhook payloads: inbound customer messages
 * and delivery/read status callbacks for our outbound messages.
 * Org resolution: metadata.phone_number_id → WabaAccount.
 */
export async function handleWebhook(body: any): Promise<void> {
  if (body?.object !== 'whatsapp_business_account') return;

  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value ?? {};
      const phoneNumberId: string | undefined = value?.metadata?.phone_number_id;
      if (!phoneNumberId) continue;

      const waba = await WabaAccount.findOne({ phoneNumberId });
      if (!waba) {
        console.warn(`[webhook] event for unconnected phone_number_id=${phoneNumberId}`);
        await WebhookEvent.create({ phoneNumberId, payload: value, error: 'unconnected phone_number_id' });
        continue;
      }

      const orgId = waba.orgId;
      await WebhookEvent.create({ orgId, phoneNumberId, payload: value });

      for (const msg of value.messages ?? []) {
        try {
          await saveInboundMessage(orgId.toString(), msg, value.contacts?.[0]);
        } catch (err) {
          // Meta retries webhooks — a duplicate wamid just means we already stored it.
          if ((err as { code?: number }).code === 11000) continue;
          throw err;
        }
      }

      for (const status of value.statuses ?? []) {
        await updateMessageStatus(status);
      }
    }
  }
}

async function saveInboundMessage(orgId: string, msg: any, waContact: any): Promise<void> {
  const waPhone: string = msg.from;
  const profileName: string | null = waContact?.profile?.name ?? null;

  const contact = await Contact.findOneAndUpdate(
    { orgId, waPhone },
    { $setOnInsert: { orgId, waPhone }, ...(profileName ? { $set: { name: profileName } } : {}) },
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

  const { type, body, mediaUrl } = parseContent(msg);
  const receivedAt = msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date();

  // Opt-out / opt-in keywords (WhatsApp compliance).
  const keyword = (body ?? '').trim().toUpperCase();
  if (type === 'TEXT' && ['STOP', 'UNSUBSCRIBE'].includes(keyword)) {
    await Contact.updateOne({ _id: contact._id }, { optIn: false });
    contact.optIn = false;
  } else if (type === 'TEXT' && ['START', 'UNSTOP', 'SUBSCRIBE'].includes(keyword)) {
    await Contact.updateOne({ _id: contact._id }, { optIn: true });
    contact.optIn = true;
  }

  const message = await Message.create({
    orgId,
    conversationId: conversation._id,
    contactId: contact._id,
    direction: 'INBOUND',
    type,
    body,
    mediaUrl,
    waMessageId: msg.id ?? null,
    status: 'DELIVERED',
    timestamp: receivedAt,
  });

  // lastInboundAt (re)opens the 24-hour service window.
  conversation.lastMessageAt = receivedAt;
  conversation.lastInboundAt = receivedAt;
  conversation.unreadCount += 1;
  await conversation.save();

  // Push to the inbox in realtime.
  emitToOrg(orgId, 'message:new', {
    conversationId: conversation.id,
    message: {
      id: message.id,
      direction: 'INBOUND',
      type,
      body,
      mediaUrl,
      status: 'DELIVERED',
      timestamp: receivedAt,
    },
    conversation: {
      id: conversation.id,
      contact: { id: contact.id, waPhone: contact.waPhone, name: contact.name },
      unreadCount: conversation.unreadCount,
      lastMessageAt: receivedAt,
      lastInboundAt: receivedAt,
      status: conversation.status,
    },
  });

  console.log(`[webhook] inbound ${type} from ${waPhone} (org ${orgId})`);

  // Run the chatbot/automation engine (best-effort — never let it break ingestion).
  if (type === 'TEXT' && body && contact.optIn !== false) {
    try {
      await runBotForInbound(orgId, conversation, contact, body);
    } catch (err) {
      console.error('[webhook] bot run failed:', err instanceof Error ? err.message : err);
    }
  }
}

/** Rank guard: never downgrade (e.g. READ must not fall back to DELIVERED on late callbacks). */
const STATUS_RANK: Record<MessageStatus, number> = {
  QUEUED: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
  FAILED: 4,
};

const CALLBACK_MAP: Record<string, MessageStatus> = {
  sent: 'SENT',
  delivered: 'DELIVERED',
  read: 'READ',
  failed: 'FAILED',
};

async function updateMessageStatus(status: any): Promise<void> {
  const next = CALLBACK_MAP[status?.status];
  if (!next || !status.id) return;

  const message = await Message.findOne({ waMessageId: status.id });
  if (!message) return; // status for a message we don't track

  if (next !== 'FAILED' && STATUS_RANK[next] <= STATUS_RANK[message.status]) return;

  message.status = next;
  if (next === 'FAILED') {
    const err = status.errors?.[0];
    message.errorMessage = err ? `${err.code ?? ''} ${err.title ?? err.message ?? ''}`.trim() : 'delivery failed';
  }
  await message.save();

  emitToOrg(message.orgId.toString(), 'message:status', {
    conversationId: message.conversationId.toString(),
    messageId: message.id,
    status: next,
    errorMessage: message.errorMessage,
  });

  // Roll delivery/read receipts into the campaign dashboard when this was a broadcast.
  if (message.broadcastId && (next === 'DELIVERED' || next === 'READ')) {
    await applyBroadcastStatus(message.broadcastId.toString(), message.orgId.toString(), next);
  }
}

function parseContent(msg: any): { type: MessageType; body: string | null; mediaUrl: string | null } {
  switch (msg.type) {
    case 'text':
      return { type: 'TEXT', body: msg.text?.body ?? null, mediaUrl: null };
    case 'image':
      return { type: 'IMAGE', body: msg.image?.caption ?? null, mediaUrl: msg.image?.id ?? null };
    case 'video':
      return { type: 'VIDEO', body: msg.video?.caption ?? null, mediaUrl: msg.video?.id ?? null };
    case 'audio':
      return { type: 'AUDIO', body: null, mediaUrl: msg.audio?.id ?? null };
    case 'document':
      return { type: 'DOCUMENT', body: msg.document?.filename ?? null, mediaUrl: msg.document?.id ?? null };
    default:
      return { type: 'TEXT', body: `[unsupported: ${msg.type}]`, mediaUrl: null };
  }
}
