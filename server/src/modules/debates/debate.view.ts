import { buscarParticipante } from './debate.service.js';
import type { DebateVisao, MinhaVisao, ParticipanteVisao, SalaResumo } from './debate.events.js';
import type { Debate, Participante } from './debate.types.js';

// Traduz o estado interno para o que pode sair do servidor. Montar campo a campo
// (em vez de espalhar com ...) impede que um dado novo vaze por esquecimento.

function verParticipante(participante: Participante | null): ParticipanteVisao | null {
    return participante && { nome: participante.nome, conectado: participante.conectado };
}

export function verDebate(debate: Debate, agora = Date.now()): DebateVisao {
    return {
        id: debate.id,
        tema: debate.tema,
        status: debate.status,
        participantes: {
            tese: verParticipante(debate.participantes.tese),
            antitese: verParticipante(debate.participantes.antitese),
        },
        totalEspectadores: debate.espectadores.length,
        argumentos: debate.argumentos,
        totalRodadas: debate.totalRodadas,
        segundosPorTurno: debate.segundosPorTurno,
        rodadaAtual: debate.rodadaAtual,
        turno: debate.turno,
        restanteMs: debate.prazoEm === null ? null : Math.max(0, debate.prazoEm - agora),
        totalVotos: debate.votos.size,
        resultado: debate.resultado,
    };
}

export function verMinhaParte(debate: Debate, sessaoId: string): MinhaVisao {
    const participante = buscarParticipante(debate, sessaoId);
    return {
        papel: participante ? 'participante' : 'espectador',
        posicao: participante?.posicao ?? null,
        voto: debate.votos.get(sessaoId) ?? null,
    };
}

export function verResumo(debate: Debate): SalaResumo {
    return {
        id: debate.id,
        tema: debate.tema,
        status: debate.status,
        tese: debate.participantes.tese?.nome ?? null,
        antitese: debate.participantes.antitese?.nome ?? null,
        totalEspectadores: debate.espectadores.length,
    };
}
