import type { Debate, MinhaVisao, NovoDebate, Posicao, SalaResumo } from './debate';

export type Resposta<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
type Ack<T = object> = (resposta: Resposta<T>) => void;
type AckSala = Ack<{ debate: Debate; voce: MinhaVisao }>;

export interface ServerToClientEvents {
  debate_atualizado: (debate: Debate) => void;
  salas_atualizadas: (salas: SalaResumo[]) => void;
}

export interface ClientToServerEvents {
  observar_salas: (ack: Ack<{ salas: SalaResumo[] }>) => void;
  parar_de_observar_salas: () => void;
  criar_debate: (dados: NovoDebate, ack: Ack<{ debateId: string }>) => void;
  entrar_no_debate: (dados: { debateId: string }, ack: AckSala) => void;
  deixar_sala: () => void;
  abandonar_debate: (ack: Ack) => void;
  ocupar_posicao: (dados: { nome: string; posicao: Posicao }, ack: AckSala) => void;
  iniciar_debate: (ack: Ack) => void;
  enviar_argumento: (dados: { conteudo: string }, ack: Ack) => void;
  votar: (dados: { posicao: Posicao }, ack: AckSala) => void;
}
