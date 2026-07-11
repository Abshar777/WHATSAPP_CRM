import { Schema, model, Types } from 'mongoose';

/** A phonebook = a contact segment. A contact can belong to many. */
export interface PhonebookDoc {
  orgId: Types.ObjectId;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const phonebookSchema = new Schema<PhonebookDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
  },
  { timestamps: true },
);

// One phonebook name per org.
phonebookSchema.index({ orgId: 1, name: 1 }, { unique: true });

export const Phonebook = model('Phonebook', phonebookSchema);
