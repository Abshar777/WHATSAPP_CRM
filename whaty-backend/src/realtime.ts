import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server as IOServer } from 'socket.io';
import { config } from './config';
import type { JwtPayload } from './middleware/auth';

let io: IOServer | null = null;

/**
 * Presence: userId → number of live sockets (a user may have several tabs open).
 * Keyed per org so we can report who is online for Agent Management.
 */
const presence = new Map<string, Map<string, number>>();

/** Room name for an organization — all of an org's agents join it. */
function orgRoom(orgId: string) {
  return `org:${orgId}`;
}

function bump(orgId: string, userId: string, delta: number) {
  let org = presence.get(orgId);
  if (!org) {
    org = new Map();
    presence.set(orgId, org);
  }
  const next = (org.get(userId) ?? 0) + delta;
  if (next <= 0) org.delete(userId);
  else org.set(userId, next);
}

/** userIds currently connected for an org. */
export function getOnlineUserIds(orgId: string): string[] {
  return [...(presence.get(orgId)?.keys() ?? [])];
}

export function initRealtime(httpServer: HttpServer) {
  io = new IOServer(httpServer, {
    cors: { origin: config.FRONTEND_URL, credentials: true },
  });

  // Authenticate every socket with the JWT access token, then scope it to its org room.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Missing token'));
    try {
      const payload = jwt.verify(token, config.JWT_ACCESS_SECRET) as unknown as JwtPayload;
      socket.data.orgId = payload.orgId;
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { orgId, userId } = socket.data as { orgId: string; userId: string };
    socket.join(orgRoom(orgId));
    bump(orgId, userId, +1);
    emitToOrg(orgId, 'presence:update', { online: getOnlineUserIds(orgId) });

    socket.on('disconnect', () => {
      bump(orgId, userId, -1);
      emitToOrg(orgId, 'presence:update', { online: getOnlineUserIds(orgId) });
    });
  });

  return io;
}

/** Emit an event to every agent in an organization. No-op if realtime isn't initialized. */
export function emitToOrg(orgId: string, event: string, payload: unknown) {
  io?.to(orgRoom(orgId)).emit(event, payload);
}
