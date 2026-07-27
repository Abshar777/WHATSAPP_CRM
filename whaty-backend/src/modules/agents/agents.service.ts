import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { HttpError } from '../../lib/errors';
import { Conversation } from '../../models/conversation.model';
import { User } from '../../models/user.model';
import { getOnlineUserIds } from '../../realtime';
import type { CreateAgentInput, UpdateAgentInput } from './agents.schemas';

interface ConvAgg {
  _id: Types.ObjectId | null;
  total: number;
  open: number;
}

/** List all teammates with live presence + workload stats. */
export async function listAgents(orgId: string) {
  const users = await User.find({ orgId }).sort({ createdAt: 1 });

  const agg = await Conversation.aggregate<ConvAgg>([
    { $match: { orgId: new Types.ObjectId(orgId), assignedUserId: { $ne: null } } },
    {
      $group: {
        _id: '$assignedUserId',
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $in: ['$status', ['OPEN', 'PENDING']] }, 1, 0] } },
      },
    },
  ]);
  const statsByUser = new Map(agg.map((a) => [a._id?.toString(), a]));
  const online = new Set(getOnlineUserIds(orgId));

  return users.map((u) => {
    const s = statsByUser.get(u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      active: u.active,
      online: online.has(u.id),
      chatsHandled: s?.total ?? 0,
      openChats: s?.open ?? 0,
      createdAt: u.createdAt,
    };
  });
}

export async function agentSummary(orgId: string) {
  const [total, active] = await Promise.all([
    User.countDocuments({ orgId }),
    User.countDocuments({ orgId, active: true }),
  ]);
  const online = getOnlineUserIds(orgId).length;
  return { total, active, online };
}

export async function createAgent(orgId: string, input: CreateAgentInput) {
  const exists = await User.findOne({ email: input.email.toLowerCase() });
  if (exists) throw new HttpError(409, 'A user with this email already exists');

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await User.create({
    orgId,
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role,
    active: true,
  });
  return { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active };
}

export async function updateAgent(orgId: string, actingUserId: string, id: string, input: UpdateAgentInput) {
  if (id === actingUserId && (input.role !== undefined || input.active === false)) {
    // Guard against self-lockout (demoting or deactivating yourself).
    throw new HttpError(400, 'You cannot change your own role or deactivate yourself');
  }
  const user = await User.findOne({ _id: id, orgId }).catch(() => null);
  if (!user) throw new HttpError(404, 'Agent not found');

  if (input.name !== undefined) user.name = input.name;
  if (input.role !== undefined) user.role = input.role;
  if (input.active !== undefined) {
    user.active = input.active;
    if (!input.active) user.refreshTokenHash = null; // force logout on deactivate
  }
  await user.save();
  return { id: user.id, name: user.name, email: user.email, role: user.role, active: user.active };
}

export async function deleteAgent(orgId: string, actingUserId: string, id: string) {
  if (id === actingUserId) throw new HttpError(400, 'You cannot remove yourself');
  const user = await User.findOne({ _id: id, orgId }).catch(() => null);
  if (!user) throw new HttpError(404, 'Agent not found');

  // Unassign their conversations so the inbox never points at a deleted user.
  await Conversation.updateMany({ orgId, assignedUserId: user._id }, { assignedUserId: null });
  await user.deleteOne();
  return { success: true };
}
