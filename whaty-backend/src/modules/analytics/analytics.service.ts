import { Types } from 'mongoose';
import { Broadcast } from '../../models/broadcast.model';
import { Contact } from '../../models/contact.model';
import { Conversation } from '../../models/conversation.model';
import { Message } from '../../models/message.model';
import { User } from '../../models/user.model';

/** Dashboard/analytics aggregations for an org over the last `days` days. */
export async function getOverview(orgId: string, days = 30) {
  const org = new Types.ObjectId(orgId);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [
    contacts,
    optedIn,
    convByStatus,
    msgByDay,
    outboundStatus,
    funnel,
    leaderboard,
    recentCampaigns,
  ] = await Promise.all([
    Contact.countDocuments({ orgId: org }),
    Contact.countDocuments({ orgId: org, optIn: true }),
    Conversation.aggregate<{ _id: string; n: number }>([
      { $match: { orgId: org } },
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]),
    // Inbound vs outbound per day.
    Message.aggregate<{ _id: { d: string; dir: string }; n: number }>([
      { $match: { orgId: org, timestamp: { $gte: since } } },
      {
        $group: {
          _id: { d: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }, dir: '$direction' },
          n: { $sum: 1 },
        },
      },
    ]),
    // Outbound delivery funnel.
    Message.aggregate<{ _id: string; n: number }>([
      { $match: { orgId: org, direction: 'OUTBOUND', timestamp: { $gte: since } } },
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]),
    // Contact pipeline by stage.
    Contact.aggregate<{ _id: string | null; n: number }>([
      { $match: { orgId: org } },
      { $group: { _id: '$stage', n: { $sum: 1 } } },
    ]),
    // Agent leaderboard by assigned conversations.
    Conversation.aggregate<{ _id: Types.ObjectId; total: number; open: number }>([
      { $match: { orgId: org, assignedUserId: { $ne: null } } },
      {
        $group: {
          _id: '$assignedUserId',
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $in: ['$status', ['OPEN', 'PENDING']] }, 1, 0] } },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 10 },
    ]),
    Broadcast.find({ orgId: org }).sort({ createdAt: -1 }).limit(5),
  ]);

  // Build a dense per-day series (fill gaps with zeroes).
  const seriesMap = new Map<string, { inbound: number; outbound: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    seriesMap.set(d, { inbound: 0, outbound: 0 });
  }
  for (const row of msgByDay) {
    const entry = seriesMap.get(row._id.d);
    if (!entry) continue;
    if (row._id.dir === 'INBOUND') entry.inbound = row.n;
    else entry.outbound = row.n;
  }
  const messagesByDay = [...seriesMap.entries()].map(([date, v]) => ({ date, ...v }));

  const statusCount = (arr: { _id: string; n: number }[], key: string) => arr.find((x) => x._id === key)?.n ?? 0;

  // Resolve agent names for the leaderboard.
  const userIds = leaderboard.map((l) => l._id);
  const users = await User.find({ _id: { $in: userIds } }).select('name email');
  const nameById = new Map(users.map((u) => [u.id, u.name]));

  return {
    range: { days, since },
    totals: {
      contacts,
      optedIn,
      conversations: convByStatus.reduce((s, c) => s + c.n, 0),
      openConversations: statusCount(convByStatus, 'OPEN') + statusCount(convByStatus, 'PENDING'),
      messagesSent: outboundStatus.reduce((s, c) => s + c.n, 0),
      messagesReceived: msgByDay.filter((m) => m._id.dir === 'INBOUND').reduce((s, m) => s + m.n, 0),
    },
    conversationsByStatus: {
      OPEN: statusCount(convByStatus, 'OPEN'),
      PENDING: statusCount(convByStatus, 'PENDING'),
      CLOSED: statusCount(convByStatus, 'CLOSED'),
    },
    messagesByDay,
    deliveryFunnel: {
      sent: outboundStatus.reduce((s, c) => s + c.n, 0),
      delivered: statusCount(outboundStatus, 'DELIVERED') + statusCount(outboundStatus, 'READ'),
      read: statusCount(outboundStatus, 'READ'),
      failed: statusCount(outboundStatus, 'FAILED'),
    },
    pipeline: funnel.map((f) => ({ stage: f._id ?? 'Unassigned', count: f.n })).sort((a, b) => b.count - a.count),
    agentLeaderboard: leaderboard.map((l) => ({
      userId: l._id.toString(),
      name: nameById.get(l._id.toString()) ?? 'Unknown',
      chatsHandled: l.total,
      openChats: l.open,
    })),
    recentCampaigns: recentCampaigns.map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      stats: b.stats,
      createdAt: b.createdAt,
    })),
  };
}
