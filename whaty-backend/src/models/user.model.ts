import { Schema, model, Types } from 'mongoose';

export const ROLES = ['ADMIN', 'MANAGER', 'AGENT'] as const;
export type Role = (typeof ROLES)[number];

export interface UserDoc {
  orgId: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  /** Deactivated users keep their history but cannot log in or receive auto-assigned chats. */
  active: boolean;
  /** bcrypt hash of the current refresh token (rotation: replaced on every refresh). */
  refreshTokenHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: 'AGENT' },
    active: { type: Boolean, default: true },
    refreshTokenHash: { type: String, default: null },
  },
  { timestamps: true },
);

export const User = model('User', userSchema);
