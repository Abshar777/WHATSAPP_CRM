import { HttpError } from '../../lib/errors';
import { FlowSubmission } from '../../models/flow-submission.model';
import { WhatsappFlow } from '../../models/whatsapp-flow.model';
import type { CreateFlowInput, UpdateFlowInput } from './flows.schemas';

function view(f: InstanceType<typeof WhatsappFlow>) {
  return {
    id: f.id,
    name: f.name,
    status: f.status,
    metaFlowId: f.metaFlowId,
    flowJson: f.flowJson,
    createdAt: f.createdAt,
  };
}

export async function listFlows(orgId: string) {
  const flows = await WhatsappFlow.find({ orgId }).sort({ createdAt: -1 });
  // Attach submission counts.
  const counts = await FlowSubmission.aggregate<{ _id: unknown; n: number }>([
    { $match: { orgId: flows[0]?.orgId } },
    { $group: { _id: '$flowId', n: { $sum: 1 } } },
  ]);
  const byFlow = new Map(counts.map((c) => [String(c._id), c.n]));
  return flows.map((f) => ({ ...view(f), submissions: byFlow.get(f.id) ?? 0 }));
}

export async function createFlow(orgId: string, input: CreateFlowInput) {
  const flow = await WhatsappFlow.create({ orgId, ...input });
  return view(flow);
}

export async function updateFlow(orgId: string, id: string, input: UpdateFlowInput) {
  const flow = await WhatsappFlow.findOne({ _id: id, orgId }).catch(() => null);
  if (!flow) throw new HttpError(404, 'Flow not found');
  if (input.name !== undefined) flow.name = input.name;
  if (input.flowJson !== undefined) flow.set('flowJson', input.flowJson);
  if (input.status !== undefined) flow.status = input.status;
  await flow.save();
  return view(flow);
}

export async function deleteFlow(orgId: string, id: string) {
  const flow = await WhatsappFlow.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!flow) throw new HttpError(404, 'Flow not found');
  await FlowSubmission.deleteMany({ orgId, flowId: id });
  return { success: true };
}

export async function submitFlow(orgId: string, flowId: string, data: Record<string, unknown>, contactId?: string) {
  const flow = await WhatsappFlow.findOne({ _id: flowId, orgId }).catch(() => null);
  if (!flow) throw new HttpError(404, 'Flow not found');
  const sub = await FlowSubmission.create({ orgId, flowId, contactId: contactId ?? null, data });
  return { id: sub.id, flowId, data: sub.data, createdAt: sub.createdAt };
}

export async function listSubmissions(orgId: string, flowId?: string) {
  const query: Record<string, unknown> = { orgId };
  if (flowId) query.flowId = flowId;
  const subs = await FlowSubmission.find(query).sort({ createdAt: -1 }).limit(200);
  return subs.map((s) => ({
    id: s.id,
    flowId: s.flowId.toString(),
    contactId: s.contactId?.toString() ?? null,
    data: s.data,
    createdAt: s.createdAt,
  }));
}
