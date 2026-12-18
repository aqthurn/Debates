import { io, type Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
} from '../types/socket-events';

// Endereço do servidor Socket.IO, embutido pelo Vite no momento do build.
// Dev: client/.env.development → http://localhost:3001.
// Produção: definido no comando de build (ver docs/deploy.md).
// Sem a variável, o socket tenta o mesmo domínio do site.
const serverUrl: string | undefined = import.meta.env.VITE_API_URL || undefined;

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  serverUrl,
  {
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
  },
);