import { HttpError } from '../../lib/errors';
import { graphRequest } from '../../lib/graph';
import { Template, type TemplateDoc } from '../../models/template.model';
import { WabaAccount } from '../../models/waba-account.model';
import type { CreateTemplateInput } from './templates.schemas';

/** Count distinct positional placeholders {{1}}..{{n}} in a body. */
export function countPlaceholders(body: string): number {
  const nums = new Set<number>();
  for (const m of body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)) nums.add(Number(m[1]));
  return nums.size;
}

function view(t: InstanceType<typeof Template>) {
  return {
    id: t.id,
    name: t.name,
    category: t.category,
    language: t.language,
    body: t.body,
    header: t.header,
    footer: t.footer,
    placeholderCount: t.placeholderCount,
    status: t.status,
    metaTemplateId: t.metaTemplateId,
    rejectionReason: t.rejectionReason,
    createdAt: t.createdAt,
  };
}

export async function listTemplates(orgId: string) {
  const templates = await Template.find({ orgId }).sort({ createdAt: -1 });
  return templates.map(view);
}

export async function createTemplate(orgId: string, input: CreateTemplateInput) {
  const existing = await Template.findOne({ orgId, name: input.name, language: input.language });
  if (existing) throw new HttpError(409, 'A template with that name + language already exists');

  const template = await Template.create({
    orgId,
    name: input.name,
    category: input.category,
    language: input.language,
    body: input.body,
    header: input.header ?? null,
    footer: input.footer ?? null,
    placeholderCount: countPlaceholders(input.body),
  });
  return view(template);
}

export async function deleteTemplate(orgId: string, id: string) {
  const t = await Template.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!t) throw new HttpError(404, 'Template not found');
  return { deleted: true };
}

/** Builds the Meta components array for template creation. */
function buildComponents(t: TemplateDoc) {
  const components: Record<string, unknown>[] = [];
  if (t.header) components.push({ type: 'HEADER', format: 'TEXT', text: t.header });

  const bodyComponent: Record<string, unknown> = { type: 'BODY', text: t.body };
  // Meta requires example values for each placeholder.
  if (t.placeholderCount > 0) {
    bodyComponent.example = { body_text: [Array.from({ length: t.placeholderCount }, (_, i) => `sample${i + 1}`)] };
  }
  components.push(bodyComponent);

  if (t.footer) components.push({ type: 'FOOTER', text: t.footer });
  return components;
}

/** Submit a DRAFT template to Meta for approval. */
export async function submitTemplate(orgId: string, id: string) {
  const template = await Template.findOne({ _id: id, orgId }).catch(() => null);
  if (!template) throw new HttpError(404, 'Template not found');
  if (template.status === 'APPROVED') throw new HttpError(409, 'Template is already approved');

  const waba = await WabaAccount.findOne({ orgId, status: 'CONNECTED' });
  if (!waba) throw new HttpError(409, 'Connect a WhatsApp number first', 'WABA_NOT_CONNECTED');
  if (!waba.wabaId) throw new HttpError(400, 'WABA ID missing on the connected account');

  const result = await graphRequest<{ id: string; status?: string }>(
    `/${waba.wabaId}/message_templates`,
    waba.accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name: template.name,
        language: template.language,
        category: template.category,
        components: buildComponents(template),
      }),
    },
  );

  template.metaTemplateId = result.id;
  template.status = 'PENDING';
  template.rejectionReason = null;
  await template.save();
  return view(template);
}

/** Pull the latest approval status for the org's templates from Meta. */
export async function syncTemplates(orgId: string) {
  const waba = await WabaAccount.findOne({ orgId, status: 'CONNECTED' });
  if (!waba?.wabaId) throw new HttpError(409, 'Connect a WhatsApp number first', 'WABA_NOT_CONNECTED');

  const res = await graphRequest<{ data: { name: string; language: string; status: string; id: string }[] }>(
    `/${waba.wabaId}/message_templates?fields=name,language,status,id&limit=200`,
    waba.accessToken,
  );

  const STATUS_MAP: Record<string, TemplateDoc['status']> = {
    APPROVED: 'APPROVED',
    PENDING: 'PENDING',
    IN_APPEAL: 'PENDING',
    REJECTED: 'REJECTED',
    PAUSED: 'APPROVED',
    DISABLED: 'REJECTED',
  };

  let updated = 0;
  for (const remote of res.data ?? []) {
    const next = STATUS_MAP[remote.status];
    if (!next) continue;
    const r = await Template.updateOne(
      { orgId, name: remote.name, language: remote.language },
      { status: next, metaTemplateId: remote.id },
    );
    if (r.modifiedCount) updated++;
  }
  return { synced: res.data?.length ?? 0, updated };
}
