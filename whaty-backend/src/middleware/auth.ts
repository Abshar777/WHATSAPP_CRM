import jwt from 'jsonwebtoken';
import type { RequestHandler } from 'express';
import { config } from '../config';
import { HttpError } from '../lib/errors';
import type { Role } from '../models/user.model';

export interface JwtPayload {
  sub: string;
  orgId: string;
  role: Role;
  email: string;
}

export interface AuthUser {
  userId: string;
  orgId: string;
  role: Role;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Missing bearer token'));
  }
  try {
    const payload = jwt.verify(header.slice(7), config.JWT_ACCESS_SECRET) as unknown as JwtPayload;
    req.user = { userId: payload.sub, orgId: payload.orgId, role: payload.role, email: payload.email };
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
};

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Unauthenticated'));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, 'Insufficient role'));
    next();
  };
}
