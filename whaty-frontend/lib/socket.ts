'use client';

import { io, type Socket } from 'socket.io-client';
import { tokenStore } from './api';

// The socket connects to the API origin (not the /api path).
const SOCKET_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api').replace(/\/api$/, '');

let socket: Socket | null = null;

/** Lazily create a single authenticated socket for the whole app. */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ['websocket'],
      auth: { token: tokenStore.access },
    });
  }
  // Refresh the token on (re)connect in case it rotated.
  socket.auth = { token: tokenStore.access };
  if (!socket.connected) socket.connect();
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
