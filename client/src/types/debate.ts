// Espelho de server/src/modules/debates/debate.types.ts e debate.events.ts.
// Ao mudar um lado, mude o outro.

export type DebateStatus = 'aguardando' | 'em_andamento' | 'votacao' | 'finalizado';
export type Posicao = 'tese' | 'antitese';
export type Papel = 'participante' | 'espectador';

export interface Argumento {
  id: string;
  autor: string;
  conteudo: string;
  posicao: Posicao;
  rodada: number;
  criadoEm: number;
}

export interface ResultadoDebate {
  vencedor: Posicao | null;
  motivo: 'votos' | 'sem_votos' | 'abandono';
  votos: Record<Posicao, number>;
}

export interface Orador {
  nome: string;
  conectado: boolean;
}

export interface Debate {
  id: string;
  tema: string;
  status: DebateStatus;
  participantes: Record<Posicao, Orador | null>;
  totalEspectadores: number;
  argumentos: Argumento[];
  totalRodadas: number;
  segundosPorTurno: number;
  rodadaAtual: number;
  turno: Posicao | null;
  /** Quanto faltava quando o servidor enviou. */
  restanteMs: number | null;
  totalVotos: number;
  resultado: ResultadoDebate | null;
}

export interface MinhaVisao {
  papel: Papel;
  posicao: Posicao | null;
  voto: Posicao | null;
}

export interface SalaResumo {
  id: string;
  tema: string;
  status: DebateStatus;
  tese: string | null;
  antitese: string | null;
  totalEspectadores: number;
}

export interface NovoDebate {
  tema: string;
  nome: string;
  posicao: Posicao;
  totalRodadas: number;
  segundosPorTurno: number;
}
