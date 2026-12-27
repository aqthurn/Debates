import { useSyncExternalStore } from 'react';
import { socket } from '../services/socket';

function assinar(avisar: () => void) {
  socket.on('connect', avisar);
  socket.on('disconnect', avisar);
  return () => {
    socket.off('connect', avisar);
    socket.off('disconnect', avisar);
  };
}

export function useConexao(): boolean {
  return useSyncExternalStore(assinar, () => socket.connected);
}
