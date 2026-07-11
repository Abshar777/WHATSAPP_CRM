import type { Job } from 'bullmq';
import { HttpError } from '../../lib/errors';
import { sendGraphMessage } from '../../lib/graph';
import { emitToOrg } from '../../realtime';
import { broadcastQueue, type BroadcastJobData } from '../../queue';
import { Broadcast } from '../../models/broadcast.model';
import { Contact } from '../../models/contact.model';
import { Conversation } from '../../models/conversation.model';
import { Message } from '../../models/message.model';
import { Template } from '../../models/template.model';
import { WabaAccount } from '../../models/waba-account.model';
import type { CreateBroadcastInput } from './campaigns.schemas';

function view(b: InstanceType<typeof Broadcast>) {
  return {
    id: b.id,
    name: b.name,
    templateId: b.templateId.toString(),
    phonebookId: b.phonebookId ? b.phonebookId.toString() : null,
    variableMapping: b.variableMapping,
    status: b.status,
    scheduledAt: b.scheduledAt,
    startedAt: b.startedAt,
    completedAt: b.completedAt,
    stats: b.stats,
    createdAt: b.createdAt,
  };
}

function recipientQuery(orgId: string, phonebookId: string | null) {
  const q: Record<string, unknown> = { orgId };
  if (phonebookId) q.phonebookIds = phonebookId;
  return q;
}

export async function listBroadcasts(orgId: string) {
  const broadcasts = await Broadcast.find({ orgId }).sort({ createdAt: -1 });
  return broadcasts.map(view);
}

export async function getBroadcast(orgId: string, id: string) {
  const b = await Broadcast.findOne({ _id: id, orgId }).catch(() => null);
  if (!b) throw new HttpError(404, 'Broadcast not found');
  return view(b);
}

export async function estimateRecipients(orgId: string, phonebookId: string | null) {
  const total = await Contact.countDocuments(recipientQuery(orgId, phonebookId));
  const optedOut = await Contact.countDocuments({ ...recipientQuery(orgId, phonebookId), optIn: false });
  return { total, sendable: total - optedOut, optedOut };
}

export async function createBroadcast(orgId: string, input: CreateBroadcastInput) {
  const template = await Template.findOne({ _id: input.templateId, orgId }).catch(() => null);
  if (!template) throw new HttpError(404, 'Template not found');
  if (template.placeholderCount > 0 && (input.variableMapping?.length ?? 0) < template.placeholderCount) {
    throw new HttpError(400, `Template needs ${template.placeholderCount} variable mapping(s)`);
  }
  const b = await Broadcast.create({
    orgId,
    name: input.name,
    templateId: template._id,
    phonebookId: input.phonebookId ?? null,
    variableMapping: input.variableMapping ?? [],
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
  });
  return view(b);
}

/**
 * Launch: snapshot the recipient set, enqueue one job per contact.
 * Opted-out contacts are counted as skipped up front and never enqueued.
 */
export async function launchBroadcast(orgId: string, id: string) {
  const b = await Broadcast.findOne({ _id: id, orgId }).catch(() => null);
  if (!b) throw new HttpError(404, 'Broadcast not found');
  if (b.status === 'RUNNING' || b.status === 'COMPLETED') {
    throw new HttpError(409, `Broadcast is already ${b.status.toLowerCase()}`);
  }

  const template = await Template.findOne({ _id: b.templateId, orgId });
  if (!template) throw new HttpError(404, 'Template not found');
  // In production you'd hard-require APPROVED; in dev we allow any so the queue is testable.

  const waba = await WabaAccount.findOne({ orgId, status: 'CONNECTED' });
  if (!waba) throw new HttpError(409, 'Connect a WhatsApp number first', 'WABA_NOT_CONNECTED');

  const recipients = await Contact.find(recipientQuery(orgId, b.phonebookId ? b.phonebookId.toString() : null));
  const sendable = recipients.filter((c) => c.optIn);
  const skipped = recipients.length - sendable.length;

  b.status = 'RUNNING';
  b.startedAt = new Date();
  b.stats = { total: recipients.length, queued: sendable.length, sent: 0, delivered: 0, read: 0, failed: 0, skipped };
  await b.save();
  emitToOrg(orgId, 'broadcast:progress', { id: b.id, status: b.status, stats: b.stats });

  await broadcastQueue.addBulk(
    sendable.map((c) => ({
      name: 'send',
      data: { orgId, broadcastId: b.id, contactId: c.id } as BroadcastJobData,
      opts: { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: true, removeOnFail: 500 },
    })),
  );

  // Edge case: nothing sendable → complete immediately.
  if (sendable.length === 0) await finalizeIfDone(orgId, b.id);
  return view(b);
}

function buildParameters(mapping: string[], contact: InstanceType<typeof Contact>): { type: 'text'; text: string }[] {
  return mapping.map((src) => {
    let text = '';
    if (src === 'name') text = contact.name ?? contact.waPhone;
    else if (src.startsWith('attr:')) text = String((contact.attributes as Record<string, unknown>)[src.slice(5)] ?? '');
    else if (src.startsWith('text:')) text = src.slice(5);
    else text = src;
    return { type: 'text', text: text || '-' }; // Meta rejects empty params
  });
}

/** Worker processor: send the template to one recipient and roll up stats. */
export async function processBroadcastRecipient(job: Job<BroadcastJobData>) {
  const { orgId, broadcastId, contactId } = job.data;
  const [broadcast, contact] = await Promise.all([
    Broadcast.findById(broadcastId),
    Contact.findById(contactId),
  ]);
  if (!broadcast || !contact) return { skipped: true };

  // Re-check opt-out at send time (they may have sent STOP after launch).
  if (!contact.optIn) {
    await bumpStats(orgId, broadcastId, { skipped: 1, queued: -1 });
    return { skipped: true };
  }

  const [template, waba] = await Promise.all([
    Template.findById(broadcast.templateId),
    WabaAccount.findOne({ orgId, status: 'CONNECTED' }),
  ]);
  if (!template || !waba) throw new Error('Template or WABA missing');

  const params = buildParameters(broadcast.variableMapping, contact);
  const payload = {
    to: contact.waPhone,
    type: 'template',
    template: {
      name: template.name,
      language: { code: template.language },
      ...(params.length ? { components: [{ type: 'body', parameters: params }] } : {}),
    },
  };

  // Find/create a conversation so campaign messages show in the inbox thread too.
  let conversation = await Conversation.findOne({ orgId, contactId: contact._id, status: { $ne: 'CLOSED' } }).sort({ createdAt: -1 });
  if (!conversation) conversation = await Conversation.create({ orgId, contactId: contact._id });

  // Idempotent per (broadcast, contact) so retries reuse one row instead of duplicating.
  const message = await Message.findOneAndUpdate(
    { orgId, broadcastId: broadcast._id, contactId: contact._id },
    {
      $setOnInsert: {
        orgId,
        conversationId: conversation._id,
        contactId: contact._id,
        direction: 'OUTBOUND',
        type: 'TEMPLATE',
        body: `[template: ${template.name}]`,
        status: 'QUEUED',
        broadcastId: broadcast._id,
      },
    },
    { upsert: true, new: true },
  );

  try {
    const result = await sendGraphMessage(waba.phoneNumberId, waba.accessToken, payload);
    message.waMessageId = result.messages?.[0]?.id ?? null;
    message.status = 'SENT';
    await message.save();
    conversation.lastMessageAt = new Date();
    await conversation.save();
    await bumpStats(orgId, broadcastId, { sent: 1, queued: -1 });
    return { sent: true };
  } catch (err) {
    message.status = 'FAILED';
    message.errorMessage = err instanceof Error ? err.message : String(err);
    await message.save();
    // Let BullMQ retry; only count as failed on the final attempt.
    if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
      await bumpStats(orgId, broadcastId, { failed: 1, queued: -1 });
    }
    throw err;
  }
}

/** Atomically increment broadcast stats and finalize when the queue drains. */
async function bumpStats(orgId: string, broadcastId: string, inc: Partial<Record<keyof InstanceType<typeof Broadcast>['stats'], number>>) {
  const $inc: Record<string, number> = {};
  for (const [k, v] of Object.entries(inc)) $inc[`stats.${k}`] = v as number;
  const updated = await Broadcast.findByIdAndUpdate(broadcastId, { $inc }, { new: true });
  if (updated) {
    emitToOrg(orgId, 'broadcast:progress', { id: updated.id, status: updated.status, stats: updated.stats });
    await finalizeIfDone(orgId, broadcastId, updated);
  }
}

async function finalizeIfDone(orgId: string, broadcastId: string, current?: InstanceType<typeof Broadcast>) {
  const b = current ?? (await Broadcast.findById(broadcastId));
  if (!b || b.status !== 'RUNNING') return;
  const done = b.stats.sent + b.stats.failed + b.stats.skipped;
  if (done >= b.stats.total) {
    b.status = 'COMPLETED';
    b.completedAt = new Date();
    b.stats.queued = 0;
    await b.save();
    emitToOrg(orgId, 'broadcast:progress', { id: b.id, status: b.status, stats: b.stats });
  }
}

/**
 * Roll a delivery/read status callback into its broadcast's stats.
 * Called from the webhook processor when a broadcast message changes status.
 */
export async function applyBroadcastStatus(broadcastId: string, orgId: string, next: 'DELIVERED' | 'READ') {
  const field = next === 'DELIVERED' ? 'stats.delivered' : 'stats.read';
  const updated = await Broadcast.findByIdAndUpdate(broadcastId, { $inc: { [field]: 1 } }, { new: true });
  if (updated) emitToOrg(orgId, 'broadcast:progress', { id: updated.id, status: updated.status, stats: updated.stats });
}
