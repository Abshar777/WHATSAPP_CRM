import { HttpError } from '../../lib/errors';
import { sendGraphMessage } from '../../lib/graph';
import { Automation, type AutomationDoc, type TriggerType } from '../../models/automation.model';
import { Contact } from '../../models/contact.model';
import { Conversation } from '../../models/conversation.model';
import { User } from '../../models/user.model';
import { WabaAccount } from '../../models/waba-account.model';
import { emitToOrg } from '../../realtime';
import { autoAssign } from '../routing/routing.service';
import type { CreateRuleInput, UpdateRuleInput } from './rules.schemas';

function view(a: InstanceType<typeof Automation>) {
  return {
    id: a.id,
    name: a.name,
    enabled: a.enabled,
    trigger: a.trigger,
    actions: a.actions,
    runCount: a.runCount,
    lastRunAt: a.lastRunAt,
    createdAt: a.createdAt,
  };
}

export async function listRules(orgId: string) {
  const rules = await Automation.find({ orgId }).sort({ createdAt: -1 });
  return rules.map(view);
}

export async function createRule(orgId: string, input: CreateRuleInput) {
  const rule = await Automation.create({ orgId, ...input });
  return view(rule);
}

export async function updateRule(orgId: string, id: string, input: UpdateRuleInput) {
  const rule = await Automation.findOne({ _id: id, orgId }).catch(() => null);
  if (!rule) throw new HttpError(404, 'Automation not found');
  if (input.name !== undefined) rule.name = input.name;
  if (input.enabled !== undefined) rule.enabled = input.enabled;
  if (input.trigger !== undefined) rule.trigger = input.trigger;
  if (input.actions !== undefined) rule.set('actions', input.actions);
  await rule.save();
  return view(rule);
}

export async function toggleRule(orgId: string, id: string) {
  const rule = await Automation.findOne({ _id: id, orgId }).catch(() => null);
  if (!rule) throw new HttpError(404, 'Automation not found');
  rule.enabled = !rule.enabled;
  await rule.save();
  return view(rule);
}

export async function deleteRule(orgId: string, id: string) {
  const rule = await Automation.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!rule) throw new HttpError(404, 'Automation not found');
  return { success: true };
}

// ---------------------------------------------------------------------------
// Engine — runs on inbound webhook events (best-effort; never blocks ingestion).
// ---------------------------------------------------------------------------

interface InboundContext {
  contact: InstanceType<typeof Contact>;
  conversation: InstanceType<typeof Conversation>;
  body: string | null;
  isNewContact: boolean;
  isNewConversation: boolean;
}

function keywordMatches(rule: AutomationDoc, body: string): boolean {
  const kws = (rule.trigger.keywords ?? []).map((k) => k.toLowerCase()).filter(Boolean);
  if (kws.length === 0) return true; // no keywords → matches any inbound text
  const hay = body.toLowerCase();
  return rule.trigger.matchType === 'all' ? kws.every((k) => hay.includes(k)) : kws.some((k) => hay.includes(k));
}

export async function runAutomationsForInbound(orgId: string, ctx: InboundContext): Promise<void> {
  const firedTypes: TriggerType[] = [];
  if (ctx.isNewContact) firedTypes.push('contact_created');
  if (ctx.isNewConversation) firedTypes.push('conversation_created');
  if (ctx.body) firedTypes.push('inbound_keyword');
  if (firedTypes.length === 0) return;

  const rules = await Automation.find({ orgId, enabled: true, 'trigger.type': { $in: firedTypes } });
  for (const rule of rules) {
    if (rule.trigger.type === 'inbound_keyword') {
      if (!ctx.body || !keywordMatches(rule, ctx.body)) continue;
    }
    try {
      await executeActions(orgId, rule, ctx);
      rule.runCount += 1;
      rule.lastRunAt = new Date();
      await rule.save();
    } catch (err) {
      console.error(`[automation] rule ${rule.id} failed:`, err instanceof Error ? err.message : err);
    }
  }
}

async function executeActions(orgId: string, rule: InstanceType<typeof Automation>, ctx: InboundContext) {
  let contactDirty = false;
  const contact = ctx.contact;

  for (const action of rule.actions) {
    switch (action.type) {
      case 'add_tag': {
        if (action.tag && !contact.tags.includes(action.tag)) {
          contact.tags.push(action.tag);
          contactDirty = true;
        }
        break;
      }
      case 'set_stage': {
        if (action.stage) {
          contact.stage = action.stage;
          contactDirty = true;
        }
        break;
      }
      case 'add_to_phonebook': {
        if (action.phonebookId) {
          const ids = (contact.phonebookIds ?? []).map((i) => i.toString());
          if (!ids.includes(action.phonebookId)) {
            contact.phonebookIds.push(action.phonebookId as never);
            contactDirty = true;
          }
        }
        break;
      }
      case 'assign_agent': {
        if (action.assignTo === 'auto') {
          await autoAssign(orgId, ctx.conversation);
        } else if (action.assignTo) {
          const member = await User.findOne({ _id: action.assignTo, orgId, active: true }).catch(() => null);
          if (member) {
            ctx.conversation.assignedUserId = member._id;
            await ctx.conversation.save();
          }
        }
        emitToOrg(orgId, 'conversation:updated', {
          id: ctx.conversation.id,
          status: ctx.conversation.status,
          assignedUserId: ctx.conversation.assignedUserId?.toString() ?? null,
          labels: ctx.conversation.labels ?? [],
          unreadCount: ctx.conversation.unreadCount,
        });
        break;
      }
      case 'send_template': {
        if (!action.templateName) break;
        const waba = await WabaAccount.findOne({ orgId, status: 'CONNECTED' }).catch(() => null);
        if (!waba) break;
        await sendGraphMessage(waba.phoneNumberId, waba.accessToken, {
          to: contact.waPhone,
          type: 'template',
          template: { name: action.templateName, language: { code: action.templateLang || 'en_US' } },
        }).catch((e) => console.error('[automation] send_template failed:', e.message));
        break;
      }
      case 'webhook': {
        if (!action.url) break;
        await fetch(action.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: rule.trigger.type,
            rule: rule.name,
            contact: { id: contact.id, waPhone: contact.waPhone, name: contact.name },
            conversationId: ctx.conversation.id,
            message: ctx.body,
          }),
          signal: AbortSignal.timeout(5000),
        }).catch((e) => console.error('[automation] webhook failed:', e.message));
        break;
      }
    }
  }

  if (contactDirty) {
    await contact.save();
    emitToOrg(orgId, 'contact:updated', {
      id: contact.id,
      waPhone: contact.waPhone,
      name: contact.name,
      tags: contact.tags,
      stage: contact.stage,
      optIn: contact.optIn,
    });
  }
}
