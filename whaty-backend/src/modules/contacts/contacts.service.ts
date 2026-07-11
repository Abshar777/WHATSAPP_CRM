import { Types } from 'mongoose';
import { HttpError } from '../../lib/errors';
import { normalizePhone, parseCsv, toCsv } from '../../lib/csv';
import { Contact } from '../../models/contact.model';
import { Phonebook } from '../../models/phonebook.model';
import type { BulkContactsInput, CreateContactInput } from './contacts.schemas';

function contactView(c: InstanceType<typeof Contact>) {
  return {
    id: c.id,
    waPhone: c.waPhone,
    name: c.name,
    category: c.category,
    attributes: c.attributes ?? {},
    tags: c.tags ?? [],
    stage: c.stage,
    optIn: c.optIn,
    phonebookIds: (c.phonebookIds ?? []).map((id) => id.toString()),
    createdAt: c.createdAt,
  };
}

// ---- Phonebooks ----
export async function listPhonebooks(orgId: string) {
  const phonebooks = await Phonebook.find({ orgId }).sort({ createdAt: 1 });
  const counts = await Contact.aggregate([
    { $match: { orgId: new Types.ObjectId(orgId) } },
    { $unwind: '$phonebookIds' },
    { $group: { _id: '$phonebookIds', count: { $sum: 1 } } },
  ]);
  const countBy = new Map(counts.map((c) => [String(c._id), c.count]));
  const total = await Contact.countDocuments({ orgId });
  return {
    total,
    phonebooks: phonebooks.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      count: countBy.get(p.id) ?? 0,
    })),
  };
}

export async function createPhonebook(orgId: string, name: string, description?: string) {
  const existing = await Phonebook.findOne({ orgId, name });
  if (existing) throw new HttpError(409, 'A phonebook with that name already exists');
  const p = await Phonebook.create({ orgId, name, description: description ?? null });
  return { id: p.id, name: p.name, description: p.description, count: 0 };
}

export async function updatePhonebook(orgId: string, id: string, patch: { name?: string; description?: string | null }) {
  const p = await Phonebook.findOne({ _id: id, orgId }).catch(() => null);
  if (!p) throw new HttpError(404, 'Phonebook not found');
  if (patch.name !== undefined) p.name = patch.name;
  if (patch.description !== undefined) p.description = patch.description;
  await p.save();
  return { id: p.id, name: p.name, description: p.description };
}

export async function deletePhonebook(orgId: string, id: string) {
  const p = await Phonebook.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!p) throw new HttpError(404, 'Phonebook not found');
  // Remove membership from all contacts.
  await Contact.updateMany({ orgId, phonebookIds: id }, { $pull: { phonebookIds: id } });
  return { deleted: true };
}

// ---- Contacts ----
interface ListParams {
  phonebookId?: string;
  search?: string;
  stage?: string;
  tag?: string;
  page?: number;
  limit?: number;
}

export async function listContacts(orgId: string, params: ListParams) {
  const query: Record<string, unknown> = { orgId };
  if (params.phonebookId) query.phonebookIds = params.phonebookId;
  if (params.stage) query.stage = params.stage;
  if (params.tag) query.tags = params.tag;
  if (params.search) {
    const rx = new RegExp(params.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: rx }, { waPhone: rx }];
  }

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(200, Math.max(1, params.limit ?? 50));
  const [total, contacts] = await Promise.all([
    Contact.countDocuments(query),
    Contact.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
  ]);
  return { total, page, limit, contacts: contacts.map(contactView) };
}

export async function createContact(orgId: string, input: CreateContactInput) {
  const existing = await Contact.findOne({ orgId, waPhone: input.waPhone });
  if (existing) throw new HttpError(409, 'A contact with that phone already exists', 'DUPLICATE_PHONE');
  const contact = await Contact.create({
    orgId,
    waPhone: input.waPhone,
    name: input.name ?? null,
    attributes: input.attributes ?? {},
    tags: input.tags ?? [],
    stage: input.stage ?? null,
    phonebookIds: input.phonebookIds ?? [],
  });
  return contactView(contact);
}

export async function deleteContact(orgId: string, id: string) {
  const c = await Contact.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!c) throw new HttpError(404, 'Contact not found');
  return { deleted: true };
}

export async function bulkAction(orgId: string, input: BulkContactsInput) {
  const filter = { orgId, _id: { $in: input.contactIds } };
  switch (input.action) {
    case 'addToPhonebook':
      if (!input.phonebookId) throw new HttpError(400, 'phonebookId required');
      await Contact.updateMany(filter, { $addToSet: { phonebookIds: input.phonebookId } });
      break;
    case 'removeFromPhonebook':
      if (!input.phonebookId) throw new HttpError(400, 'phonebookId required');
      await Contact.updateMany(filter, { $pull: { phonebookIds: input.phonebookId } });
      break;
    case 'optOut':
      await Contact.updateMany(filter, { optIn: false });
      break;
    case 'optIn':
      await Contact.updateMany(filter, { optIn: true });
      break;
    case 'delete':
      await Contact.deleteMany(filter);
      break;
  }
  return { affected: input.contactIds.length };
}

// ---- CSV ----
const RESERVED = new Set(['phone', 'mobile', 'number', 'name', 'tags', 'stage']);

export async function importCsv(orgId: string, csv: string, phonebookId?: string) {
  const rows = parseCsv(csv);
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    // Accept phone/mobile/number as the phone column (case-insensitive).
    const phoneRaw =
      row.phone ?? row.Phone ?? row.mobile ?? row.Mobile ?? row.number ?? row.Number ?? row.waPhone ?? '';
    const waPhone = normalizePhone(phoneRaw);
    if (!waPhone) { skipped++; continue; }

    const name = row.name ?? row.Name ?? undefined;
    const tags = (row.tags ?? row.Tags ?? '').split(/[;|]/).map((t) => t.trim()).filter(Boolean);
    const stage = row.stage ?? row.Stage ?? undefined;
    // Any other column becomes a custom attribute (Var1, Var2, …).
    const attributes: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      if (!RESERVED.has(k.toLowerCase()) && v) attributes[k] = v;
    }

    const set: Record<string, unknown> = {};
    if (name) set.name = name;
    if (stage) set.stage = stage;
    if (tags.length) set.tags = tags;
    if (Object.keys(attributes).length) set.attributes = attributes;

    const res = await Contact.updateOne(
      { orgId, waPhone },
      {
        $setOnInsert: { orgId, waPhone },
        ...(Object.keys(set).length ? { $set: set } : {}),
        ...(phonebookId ? { $addToSet: { phonebookIds: phonebookId } } : {}),
      },
      { upsert: true },
    );
    if (res.upsertedCount) created++;
    else updated++;
  }
  return { created, updated, skipped, totalRows: rows.length };
}

export async function exportCsv(orgId: string, phonebookId?: string): Promise<string> {
  const query: Record<string, unknown> = { orgId };
  if (phonebookId) query.phonebookIds = phonebookId;
  const contacts = await Contact.find(query).sort({ createdAt: -1 }).limit(10000);

  // Collect all attribute keys across the set so custom vars become columns.
  const attrKeys = new Set<string>();
  contacts.forEach((c) => Object.keys(c.attributes ?? {}).forEach((k) => attrKeys.add(k)));
  const headers = ['name', 'phone', 'tags', 'stage', 'optIn', ...attrKeys];

  const rows = contacts.map((c) => ({
    name: c.name ?? '',
    phone: c.waPhone,
    tags: (c.tags ?? []).join(';'),
    stage: c.stage ?? '',
    optIn: c.optIn ? 'yes' : 'no',
    ...(c.attributes as Record<string, unknown>),
  }));
  return toCsv(headers, rows);
}
