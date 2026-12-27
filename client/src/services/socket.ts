import { io, type Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  Resposta,
} from '../types/socket-events';
import { obterSessaoId } from './identidade';

// Endereço do servidor Socket.IO, embutido pelo Vite no momento do build.
// Dev: client/.env.development → http://localhost:3001.
// Produção: definido no comando de build (ver docs/deploy.md).
// Sem a variável, o socket tenta o mesmo domínio do site.
const serverUrl: string | undefined = import.meta.env.VITE_API_URL || undefined;

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  serverUrl,
  {
    auth: { sessaoId: obterSessaoId() },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
  },
);

/** Socket com prazo: sem ele, uma queda no meio do pedido deixaria a tela esperando para sempre. */
export const pedido = () => socket.timeout(8_000);

/** Converte "o servidor não respondeu" no mesmo formato de erro das respostas. */
export async function aguardar<T>(resposta: Promise<Resposta<T>>): Promise<Resposta<T>> {
  try {
    return await resposta;
  } catch {
    return { ok: false, erro: 'O servidor não respondeu. Tente de novo.' };
  }
}
