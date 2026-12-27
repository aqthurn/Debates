import type {
    Argumento,
    DebateStatus,
    Papel,
    Posicao,
    ResultadoDebate,
} from './debate.types.js';

// Contrato entre servidor e client.
// Espelhado em client/src/types/ — ao mudar um lado, mude o outro.

export interface ParticipanteVisao {
    nome: string;
    conectado: boolean;
}

/** O que todos na sala podem ver. Nunca inclui sessaoId nem votos parciais. */
export interface DebateVisao {
    id: string;
    tema: string;
    status: DebateStatus;
    participantes: Record<Posicao, ParticipanteVisao | null>;
    totalEspectadores: number;
    argumentos: Argumento[];
    totalRodadas: number;
    segundosPorTurno: number;
    rodadaAtual: number;
    turno: Posicao | null;
    /** Quanto falta no envio. Duração, e não horário: o relógio do client pode estar errado. */
    restanteMs: number | null;
    totalVotos: number;
    resultado: ResultadoDebate | null;
}

/** O que só interessa a quem recebe. */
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

export type Resposta<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
export type Ack<T = object> = (resposta: Resposta<T>) => void;

export type AckSala = Ack<{ debate: DebateVisao; voce: MinhaVisao }>;

export interface ClientToServerEvents {
    observar_salas: (ack: Ack<{ salas: SalaResumo[] }>) => void;
    parar_de_observar_salas: () => void;
    criar_debate: (
        dados: {
            tema: string;
            nome: string;
            posicao: Posicao;
            totalRodadas: number;
            segundosPorTurno: number;
        },
        ack: Ack<{ debateId: string }>,
    ) => void;
    entrar_no_debate: (dados: { debateId: string }, ack: AckSala) => void;
    /** Fechou a página da sala; pode voltar. */
    deixar_sala: () => void;
    /** Desistiu de vez. */
    abandonar_debate: (ack: Ack) => void;
    ocupar_posicao: (dados: { nome: string; posicao: Posicao }, ack: AckSala) => void;
    iniciar_debate: (ack: Ack) => void;
    enviar_argumento: (dados: { conteudo: string }, ack: Ack) => void;
    votar: (dados: { posicao: Posicao }, ack: AckSala) => void;
}

export interface ServerToClientEvents {
    debate_atualizado: (debate: DebateVisao) => void;
    salas_atualizadas: (salas: SalaResumo[]) => void;
}

export interface SocketData {
    sessaoId: string;
    debateId: string | null;
}
