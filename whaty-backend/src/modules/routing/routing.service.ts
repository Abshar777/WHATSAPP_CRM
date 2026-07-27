import { Types } from 'mongoose';
import { Conversation } from '../../models/conversation.model';
import { RoutingConfig } from '../../models/routing-config.model';
import { User } from '../../models/user.model';
import type { UpdateRoutingInput } from './routing.schemas';

function view(c: InstanceType<typeof RoutingConfig>) {
  return {
    enabled: c.enabled,
    strategy: c.strategy,
    agentIds: (c.agentIds ?? []).map((id) => id.toString()),
  };
}

/** Fetch the org's routing config, creating a disabled default on first access. */
export async function getConfig(orgId: string) {
  const cfg = await RoutingConfig.findOneAndUpdate(
    { orgId },
    { $setOnInsert: { orgId } },
    { upsert: true, new: true },
  );
  return view(cfg);
}

export async function updateConfig(orgId: string, input: UpdateRoutingInput) {
  const cfg = await RoutingConfig.findOneAndUpdate(
    { orgId },
    { $setOnInsert: { orgId } },
    { upsert: true, new: true },
  );
  if (input.enabled !== undefined) cfg.enabled = input.enabled;
  if (input.strategy !== undefined) cfg.strategy = input.strategy;
  if (input.agentIds !== undefined) cfg.set('agentIds', input.agentIds);
  await cfg.save();
  return view(cfg);
}

/**
 * Auto-assign a freshly created conversation per the org's routing config.
 * Mutates + saves the conversation. Returns the chosen userId, or null if routing
 * is disabled or no eligible agent exists. Best-effort — callers ignore failures.
 */
export async function autoAssign(orgId: string, conversation: InstanceType<typeof Conversation>): Promise<string | null> {
  const cfg = await RoutingConfig.findOne({ orgId });
  if (!cfg || !cfg.enabled) return null;

  // Candidate pool: configured agents (if any) intersected with active users, else all active users.
  const poolIds = (cfg.agentIds ?? []).map((id) => id.toString());
  const candidates = await User.find({
    orgId,
    active: true,
    ...(poolIds.length ? { _id: { $in: poolIds } } : {}),
  }).select('_id');
  if (candidates.length === 0) return null;

  let chosen: Types.ObjectId;
  if (cfg.strategy === 'least_busy') {
    const counts = await Conversation.aggregate<{ _id: Types.ObjectId; open: number }>([
      {
        $match: {
          orgId: new Types.ObjectId(orgId),
          assignedUserId: { $in: candidates.map((c) => c._id) },
          status: { $in: ['OPEN', 'PENDING'] },
        },
      },
      { $group: { _id: '$assignedUserId', open: { $sum: 1 } } },
    ]);
    const loadByUser = new Map(counts.map((c) => [c._id.toString(), c.open]));
    chosen = candidates
      .map((c) => ({ id: c._id, load: loadByUser.get(c._id.toString()) ?? 0 }))
      .sort((a, b) => a.load - b.load)[0].id;
  } else {
    // round_robin
    const idx = cfg.cursor % candidates.length;
    chosen = candidates[idx]._id;
    cfg.cursor = (cfg.cursor + 1) % Math.max(candidates.length, 1);
    await cfg.save();
  }

  conversation.assignedUserId = chosen;
  await conversation.save();
  return chosen.toString();
}
