import { useEffect, useState } from 'react';
import { aguardar, pedido, socket } from '../services/socket';
import type { Debate, MinhaVisao, Posicao } from '../types/debate';
import type { Resposta } from '../types/socket-events';

interface Sala {
  debate: Debate;
  /** restanteMs convertido para o relógio deste navegador. */
  prazo: number | null;
}

const comPrazo = (debate: Debate): Sala => ({
  debate,
  prazo: debate.restanteMs === null ? null : Date.now() + debate.restanteMs,
});

/** Entra na sala, acompanha o estado e expõe as ações. O servidor é a fonte da verdade. */
export function useDebate(debateId: string) {
  const [sala, setSala] = useState<Sala | null>(null);
  const [voce, setVoce] = useState<MinhaVisao | null>(null);
  const [erroEntrada, setErroEntrada] = useState('');

  useEffect(() => {
    let ativo = true;

    const entrar = async () => {
      const resposta = await aguardar(pedido().emitWithAck('entrar_no_debate', { debateId }));
      if (!ativo) return;
      if (resposta.ok) {
        setSala(comPrazo(resposta.debate));
        setVoce(resposta.voce);
        setErroEntrada('');
      } else if (socket.connected) {
        setErroEntrada(resposta.erro);
      }
    };

    const aoAtualizar = (debate: Debate) => {
      if (debate.id === debateId) setSala(comPrazo(debate));
    };

    socket.on('connect', entrar);
    socket.on('debate_atualizado', aoAtualizar);
    if (socket.connected) void entrar();

    return () => {
      ativo = false;
      socket.off('connect', entrar);
      socket.off('debate_atualizado', aoAtualizar);
      if (socket.connected) socket.emit('deixar_sala');
    };
  }, [debateId]);

  const comMinhaVisao = async (
    promessa: Promise<Resposta<{ debate: Debate; voce: MinhaVisao }>>,
  ): Promise<Resposta> => {
    const resposta = await aguardar(promessa);
    if (resposta.ok) setVoce(resposta.voce);
    return resposta;
  };

  return {
    debate: sala?.debate ?? null,
    prazo: sala?.prazo ?? null,
    voce,
    erroEntrada,
    acoes: {
      ocupar: (nome: string, posicao: Posicao) =>
        comMinhaVisao(pedido().emitWithAck('ocupar_posicao', { nome, posicao })),
      votar: (posicao: Posicao) =>
        comMinhaVisao(pedido().emitWithAck('votar', { posicao })),
      iniciar: () => aguardar(pedido().emitWithAck('iniciar_debate')),
      argumentar: (conteudo: string) =>
        aguardar(pedido().emitWithAck('enviar_argumento', { conteudo })),
      abandonar: () => aguardar(pedido().emitWithAck('abandonar_debate')),
    },
  };
}

export type AcoesDebate = ReturnType<typeof useDebate>['acoes'];
