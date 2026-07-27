import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { config } from '../../config';
import { HttpError } from '../../lib/errors';
import type { JwtPayload } from '../../middleware/auth';
import { Organization } from '../../models/organization.model';
import { User, type Role } from '../../models/user.model';
import type { LoginInput, RegisterInput } from './auth.schemas';

/** Register creates a new organization and its first ADMIN user. */
export async function register(input: RegisterInput) {
  const existing = await User.findOne({ email: input.email });
  if (existing) throw new HttpError(409, 'Email already registered');

  const passwordHash = await bcrypt.hash(input.password, 10);

  // No multi-doc transaction (standalone Mongo has none): create org first,
  // roll it back manually if the user insert fails.
  const org = await Organization.create({ name: input.organizationName });
  let user;
  try {
    user = await User.create({
      orgId: org._id,
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'ADMIN',
    });
  } catch (err) {
    await Organization.deleteOne({ _id: org._id }).catch(() => undefined);
    throw err;
  }

  return issueTokens(user.id, org.id, user.role, user.email);
}

export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email });
  if (!user) throw new HttpError(401, 'Invalid credentials');

  const ok = await bcrypt.compare(input.password, user.passwordHash);
  if (!ok) throw new HttpError(401, 'Invalid credentials');

  if (user.active === false) throw new HttpError(403, 'This account has been deactivated');

  return issueTokens(user.id, user.orgId.toString(), user.role, user.email);
}

export async function refresh(refreshToken: string) {
  let payload: JwtPayload;
  try {
    payload = jwt.verify(refreshToken, config.JWT_REFRESH_SECRET) as unknown as JwtPayload;
  } catch {
    throw new HttpError(401, 'Invalid refresh token');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.refreshTokenHash) throw new HttpError(401, 'Session expired');

  const given = Buffer.from(hashToken(refreshToken));
  const stored = Buffer.from(user.refreshTokenHash);
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
    throw new HttpError(401, 'Session expired');
  }

  return issueTokens(user.id, user.orgId.toString(), user.role, user.email);
}

export async function logout(userId: string) {
  await User.updateOne({ _id: userId }, { refreshTokenHash: null });
  return { success: true };
}

/**
 * SHA-256, not bcrypt: bcrypt silently truncates input at 72 bytes, and JWTs for
 * the same user share their first 72 bytes — bcrypt would match ANY of the user's
 * refresh tokens, defeating rotation. JWTs are high-entropy, so a fast hash is fine.
 */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function issueTokens(userId: string, orgId: string, role: Role, email: string) {
  const payload: JwtPayload = { sub: userId, orgId, role, email };

  // jwtid makes every token unique even within the same second, so rotation
  // (hash comparison below) can actually distinguish old from new tokens.
  const accessToken = jwt.sign(payload, config.JWT_ACCESS_SECRET, {
    expiresIn: config.JWT_ACCESS_TTL as SignOptions['expiresIn'],
    jwtid: randomUUID(),
  });
  const refreshToken = jwt.sign(payload, config.JWT_REFRESH_SECRET, {
    expiresIn: config.JWT_REFRESH_TTL as SignOptions['expiresIn'],
    jwtid: randomUUID(),
  });

  // Rotation: only the latest refresh token (hashed) is honored.
  await User.updateOne({ _id: userId }, { refreshTokenHash: hashToken(refreshToken) });

  return {
    accessToken,
    refreshToken,
    user: { id: userId, orgId, role, email },
  };
}
