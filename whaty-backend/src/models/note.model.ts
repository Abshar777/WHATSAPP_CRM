import { Schema, model, Types } from 'mongoose';

/** Internal note on a conversation — visible to agents, never sent to the customer. */
export interface NoteDoc {
  orgId: Types.ObjectId;
  conversationId: Types.ObjectId;
  authorId: Types.ObjectId;
  authorName: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<NoteDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    body: { type: String, required: true },
  },
  { timestamps: true },
);

export const Note = model('Note', noteSchema);
