import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server as IOServer } from 'socket.io';
import { config } from './config';
import type { JwtPayload } from './middleware/auth';

let io: IOServer | null = null;

/** Room name for an organization — all of an org's agents join it. */
function orgRoom(orgId: string) {
  return `org:${orgId}`;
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
    socket.join(orgRoom(socket.data.orgId));
  });

  return io;
}

/** Emit an event to every agent in an organization. No-op if realtime isn't initialized. */
export function emitToOrg(orgId: string, event: string, payload: unknown) {
  io?.to(orgRoom(orgId)).emit(event, payload);
}
