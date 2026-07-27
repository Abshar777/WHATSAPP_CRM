import { Contact } from '../../models/contact.model';
import { Organization } from '../../models/organization.model';

function contactView(c: InstanceType<typeof Contact>) {
  return {
    id: c.id,
    waPhone: c.waPhone,
    name: c.name,
    tags: c.tags ?? [],
    stage: c.stage,
    optIn: c.optIn,
    attributes: c.attributes ?? {},
    createdAt: c.createdAt,
  };
}

export async function apiMe(orgId: string) {
  const org = await Organization.findById(orgId).select('name plan');
  return { orgId, organization: org ? { name: org.name, plan: org.plan } : null };
}

export async function apiListContacts(orgId: string, limit = 50) {
  const contacts = await Contact.find({ orgId })
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(limit, 1), 200));
  return { data: contacts.map(contactView) };
}

export async function apiCreateContact(
  orgId: string,
  input: { waPhone: string; name?: string; tags?: string[]; attributes?: Record<string, unknown> },
) {
  const contact = await Contact.findOneAndUpdate(
    { orgId, waPhone: input.waPhone },
    {
      $setOnInsert: { orgId, waPhone: input.waPhone },
      ...(input.name !== undefined ? { $set: { name: input.name } } : {}),
      ...(input.tags ? { $addToSet: { tags: { $each: input.tags } } } : {}),
      ...(input.attributes ? { $set: { attributes: input.attributes } } : {}),
    },
    { upsert: true, new: true },
  );
  return contactView(contact);
}
