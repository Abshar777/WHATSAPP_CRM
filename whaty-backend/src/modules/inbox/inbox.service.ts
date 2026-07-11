import { HttpError } from '../../lib/errors';
import { emitToOrg } from '../../realtime';
import { Contact } from '../../models/contact.model';
import { Conversation } from '../../models/conversation.model';
import { Note } from '../../models/note.model';
import { User } from '../../models/user.model';
import type { UpdateContactInput, UpdateConversationInput } from './inbox.schemas';

function conversationView(c: InstanceType<typeof Conversation>) {
  return {
    id: c.id,
    status: c.status,
    assignedUserId: c.assignedUserId ? c.assignedUserId.toString() : null,
    labels: c.labels ?? [],
    unreadCount: c.unreadCount,
  };
}

export async function updateConversation(orgId: string, conversationId: string, input: UpdateConversationInput) {
  const conversation = await Conversation.findOne({ _id: conversationId, orgId }).catch(() => null);
  if (!conversation) throw new HttpError(404, 'Conversation not found');

  if (input.status !== undefined) conversation.status = input.status;
  if (input.labels !== undefined) conversation.labels = input.labels;
  if (input.assignedUserId !== undefined) {
    if (input.assignedUserId === null) {
      conversation.assignedUserId = null;
    } else {
      // Only assign to a member of the same org.
      const member = await User.findOne({ _id: input.assignedUserId, orgId }).catch(() => null);
      if (!member) throw new HttpError(400, 'Assignee must be a member of this organization');
      conversation.assignedUserId = member._id;
    }
  }
  await conversation.save();

  const view = conversationView(conversation);
  emitToOrg(orgId, 'conversation:updated', view);
  return view;
}

export async function markRead(orgId: string, conversationId: string) {
  const conversation = await Conversation.findOneAndUpdate(
    { _id: conversationId, orgId },
    { unreadCount: 0 },
    { new: true },
  ).catch(() => null);
  if (!conversation) throw new HttpError(404, 'Conversation not found');
  emitToOrg(orgId, 'conversation:updated', conversationView(conversation));
  return conversationView(conversation);
}

export async function listNotes(orgId: string, conversationId: string) {
  const notes = await Note.find({ orgId, conversationId }).sort({ createdAt: 1 });
  return notes.map((n) => ({
    id: n.id,
    authorId: n.authorId.toString(),
    authorName: n.authorName,
    body: n.body,
    createdAt: n.createdAt,
  }));
}

export async function addNote(
  orgId: string,
  conversationId: string,
  author: { userId: string; name: string },
  body: string,
) {
  const conversation = await Conversation.findOne({ _id: conversationId, orgId }).catch(() => null);
  if (!conversation) throw new HttpError(404, 'Conversation not found');

  const note = await Note.create({
    orgId,
    conversationId,
    authorId: author.userId,
    authorName: author.name,
    body,
  });
  const view = { id: note.id, authorId: author.userId, authorName: author.name, body: note.body, createdAt: note.createdAt };
  emitToOrg(orgId, 'note:new', { conversationId, note: view });
  return view;
}

export async function getContact(orgId: string, contactId: string) {
  const contact = await Contact.findOne({ _id: contactId, orgId }).catch(() => null);
  if (!contact) throw new HttpError(404, 'Contact not found');
  return {
    id: contact.id,
    waPhone: contact.waPhone,
    name: contact.name,
    category: contact.category,
    tags: contact.tags,
    stage: contact.stage,
    optIn: contact.optIn,
  };
}

export async function updateContact(orgId: string, contactId: string, input: UpdateContactInput) {
  const contact = await Contact.findOne({ _id: contactId, orgId }).catch(() => null);
  if (!contact) throw new HttpError(404, 'Contact not found');

  if (input.name !== undefined) contact.name = input.name;
  if (input.category !== undefined) contact.category = input.category;
  if (input.tags !== undefined) contact.tags = input.tags;
  if (input.optIn !== undefined) contact.optIn = input.optIn;
  if (input.stage !== undefined) contact.stage = input.stage;
  if (input.attributes !== undefined) contact.attributes = input.attributes;
  if (input.phonebookIds !== undefined) contact.set('phonebookIds', input.phonebookIds);
  await contact.save();

  const view = {
    id: contact.id,
    waPhone: contact.waPhone,
    name: contact.name,
    category: contact.category,
    attributes: contact.attributes ?? {},
    tags: contact.tags,
    stage: contact.stage,
    optIn: contact.optIn,
    phonebookIds: (contact.phonebookIds ?? []).map((id) => id.toString()),
  };
  emitToOrg(orgId, 'contact:updated', view);
  return view;
}
