import { useEffect, useState } from 'react';
import { aguardar, pedido, socket } from '../services/socket';
import type { SalaResumo } from '../types/debate';

/** Lista de salas abertas, atualizada ao vivo. null enquanto carrega. */
export function useSalas(): SalaResumo[] | null {
  const [salas, setSalas] = useState<SalaResumo[] | null>(null);

  useEffect(() => {
    let ativo = true;

    const observar = async () => {
      const resposta = await aguardar(pedido().emitWithAck('observar_salas'));
      if (ativo && resposta.ok) setSalas(resposta.salas);
    };

    // 'connect' também dispara a cada reconexão, quando o servidor já nos esqueceu.
    socket.on('connect', observar);
    socket.on('salas_atualizadas', setSalas);
    if (socket.connected) void observar();

    return () => {
      ativo = false;
      socket.off('connect', observar);
      socket.off('salas_atualizadas', setSalas);
      if (socket.connected) socket.emit('parar_de_observar_salas');
    };
  }, []);

  return salas;
}
