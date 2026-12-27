export type DebateStatus = 'aguardando' | 'em_andamento' | 'votacao' | 'finalizado';
export type Posicao = 'tese' | 'antitese';
export type Papel = 'participante' | 'espectador';

// A pessoa é identificada pela sessão, não pelo socket: o socket.id muda a cada
// reconexão, e um F5 no meio do debate faria o participante perder a posição.
// O sessaoId funciona como segredo e nunca sai do servidor (ver debate.view.ts).
export interface Participante {
    sessaoId: string;
    nome: string;
    posicao: Posicao;
    conectado: boolean;
}

export interface Espectador {
    sessaoId: string;
}

export interface Argumento {
    id: string;
    autor: string;
    conteudo: string;
    posicao: Posicao;
    rodada: number;
    criadoEm: number;
}

export type MotivoResultado = 'votos' | 'sem_votos' | 'abandono';

export interface ResultadoDebate {
    // null = empate, ou ninguém votou (o motivo diferencia)
    vencedor: Posicao | null;
    motivo: MotivoResultado;
    votos: Record<Posicao, number>;
}

export interface Debate {
    id: string;
    tema: string;
    status: DebateStatus;
    participantes: {
        tese: Participante | null;
        antitese: Participante | null;
    };
    espectadores: Espectador[];
    argumentos: Argumento[];
    criadoEm: number;

    totalRodadas: number;
    segundosPorTurno: number;
    rodadaAtual: number;       // 0 enquanto o debate não começa
    turno: Posicao | null;     // só existe em 'em_andamento'
    prazoEm: number | null;    // fim do turno ou da votação, em ms

    votos: Map<string, Posicao>;   // sessaoId → voto
    resultado: ResultadoDebate | null;
}
