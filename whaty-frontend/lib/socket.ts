'use client';

import { io, type Socket } from 'socket.io-client';
import { tokenStore } from './api';

// The socket needs the backend origin directly (websockets can't go through the
// Next /api proxy). Prefer an explicit socket URL; fall back to the API origin.
const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
const derived = API.replace(/\/api$/, '');
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? (derived.startsWith('http') ? derived : 'http://localhost:4000');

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
