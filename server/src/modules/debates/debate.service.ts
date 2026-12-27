import { randomUUID } from 'node:crypto';
import { debates, gerarIdDebate } from './debate.store.js';
import type {
    Debate,
    MotivoResultado,
    Participante,
    Posicao,
} from './debate.types.js';

// Regra de negócio pura: nada aqui conhece Socket.IO nem cria timers.
// O instante atual entra como parâmetro para os testes controlarem o relógio.

export const SEGUNDOS_VOTACAO = 60;

export type Resultado =
    | { ok: true; debate: Debate }
    | { ok: false; erro: string };

const falha = (erro: string): Resultado => ({ ok: false, erro });

const NAO_EXISTE = 'Este debate não existe ou já foi encerrado.';

export interface DadosNovoDebate {
    tema: string;
    nomeCriador: string;
    sessaoId: string;
    posicao: Posicao;
    totalRodadas: number;
    segundosPorTurno: number;
}

export function criarDebate(dados: DadosNovoDebate, agora = Date.now()): Debate {
    let id = gerarIdDebate();
    while (debates.has(id)) {
        id = gerarIdDebate();
    }

    const criador = novoParticipante(dados.sessaoId, dados.nomeCriador, dados.posicao);

    const debate: Debate = {
        id,
        tema: dados.tema,
        status: 'aguardando',
        participantes: {
            tese: dados.posicao === 'tese' ? criador : null,
            antitese: dados.posicao === 'antitese' ? criador : null,
        },
        espectadores: [],
        argumentos: [],
        criadoEm: agora,
        totalRodadas: dados.totalRodadas,
        segundosPorTurno: dados.segundosPorTurno,
        rodadaAtual: 0,
        turno: null,
        prazoEm: null,
        votos: new Map(),
        resultado: null,
    };

    debates.set(id, debate);
    return debate;
}

export function buscarDebate(id: string): Debate | undefined {
    return debates.get(id);
}

export function buscarParticipante(debate: Debate, sessaoId: string): Participante | null {
    const { tese, antitese } = debate.participantes;
    if (tese?.sessaoId === sessaoId) return tese;
    if (antitese?.sessaoId === sessaoId) return antitese;
    return null;
}

/**
 * Entrar é idempotente. Quem já ocupa uma posição a retoma;
 * qualquer outra pessoa entra como espectadora.
 */
export function entrarNoDebate(debateId: string, sessaoId: string): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);

    const participante = buscarParticipante(debate, sessaoId);
    if (participante) {
        participante.conectado = true;
    } else if (!debate.espectadores.some((e) => e.sessaoId === sessaoId)) {
        debate.espectadores.push({ sessaoId });
    }

    return { ok: true, debate };
}

export function ocuparPosicao(
    debateId: string,
    sessaoId: string,
    nome: string,
    posicao: Posicao,
): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);
    if (debate.status !== 'aguardando') return falha('O debate já começou.');
    if (buscarParticipante(debate, sessaoId)) return falha('Você já ocupa uma posição neste debate.');
    if (debate.participantes[posicao]) return falha('Esta posição já foi ocupada.');

    debate.participantes[posicao] = novoParticipante(sessaoId, nome, posicao);
    removerEspectador(debate, sessaoId);
    return { ok: true, debate };
}

export function iniciarDebate(debateId: string, sessaoId: string, agora = Date.now()): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);
    if (debate.status !== 'aguardando') return falha('O debate já começou.');
    if (!buscarParticipante(debate, sessaoId)) return falha('Só os participantes podem iniciar o debate.');

    const { tese, antitese } = debate.participantes;
    if (!tese || !antitese) return falha('Falta um oponente para começar.');
    if (!tese.conectado || !antitese.conectado) return falha('Aguarde o oponente reconectar.');

    debate.status = 'em_andamento';
    debate.rodadaAtual = 1;
    abrirTurno(debate, 'tese', agora);
    return { ok: true, debate };
}

export function enviarArgumento(
    debateId: string,
    sessaoId: string,
    conteudo: string,
    agora = Date.now(),
): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);
    if (debate.status !== 'em_andamento') return falha('O debate não está em andamento.');

    const participante = buscarParticipante(debate, sessaoId);
    if (!participante) return falha('Espectadores não podem argumentar.');
    if (debate.turno !== participante.posicao) return falha('Ainda não é o seu turno.');

    debate.argumentos.push({
        id: randomUUID(),
        autor: participante.nome,
        conteudo,
        posicao: participante.posicao,
        rodada: debate.rodadaAtual,
        criadoEm: agora,
    });
    passarTurno(debate, agora);
    return { ok: true, debate };
}

/** Chamado quando o prazo vence: passa o turno ou apura a votação. */
export function avancarPorTempo(debate: Debate, agora = Date.now()): void {
    if (debate.status === 'em_andamento') passarTurno(debate, agora);
    else if (debate.status === 'votacao') apurarVotos(debate);
}

export function votar(debateId: string, sessaoId: string, posicao: Posicao): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);
    if (debate.status !== 'votacao') return falha('A votação não está aberta.');
    if (buscarParticipante(debate, sessaoId)) return falha('Participantes não votam no próprio debate.');
    if (!debate.espectadores.some((e) => e.sessaoId === sessaoId)) {
        return falha('Só quem está assistindo pode votar.');
    }
    if (debate.votos.has(sessaoId)) return falha('Você já votou.');

    debate.votos.set(sessaoId, posicao);

    encerrarSeTodosVotaram(debate);
    return { ok: true, debate };
}

/**
 * A conexão caiu, mas a pessoa pode voltar. O participante mantém a posição;
 * o espectador sai da plateia (se voltar, o voto dele continua registrado).
 */
export function marcarDesconectado(debateId: string, sessaoId: string): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);

    const participante = buscarParticipante(debate, sessaoId);
    if (participante) participante.conectado = false;
    removerEspectador(debate, sessaoId);
    return { ok: true, debate };
}

/**
 * Saída definitiva: libera a posição antes do início ou dá a vitória ao oponente.
 * Na votação, a apuração deixa de esperar por quem saiu.
 */
export function sairDoDebate(debateId: string, sessaoId: string): Resultado {
    const debate = debates.get(debateId);
    if (!debate) return falha(NAO_EXISTE);

    removerEspectador(debate, sessaoId);
    encerrarSeTodosVotaram(debate);

    const participante = buscarParticipante(debate, sessaoId);
    if (!participante) return { ok: true, debate };

    participante.conectado = false;
    if (debate.status === 'aguardando') {
        debate.participantes[participante.posicao] = null;
    } else if (debate.status === 'em_andamento') {
        finalizar(debate, oposta(participante.posicao), 'abandono');
    }
    return { ok: true, debate };
}

export function removerDebate(debateId: string): void {
    debates.delete(debateId);
}

export function listarDebatesAbertos(): Debate[] {
    return [...debates.values()]
        .filter((debate) => debate.status !== 'finalizado')
        .sort((a, b) => b.criadoEm - a.criadoEm);
}

// ---------------------------------------------------------------- internos

function novoParticipante(sessaoId: string, nome: string, posicao: Posicao): Participante {
    return { sessaoId, nome, posicao, conectado: true };
}

function removerEspectador(debate: Debate, sessaoId: string): void {
    debate.espectadores = debate.espectadores.filter((e) => e.sessaoId !== sessaoId);
}

function oposta(posicao: Posicao): Posicao {
    return posicao === 'tese' ? 'antitese' : 'tese';
}

function abrirTurno(debate: Debate, posicao: Posicao, agora: number): void {
    debate.turno = posicao;
    debate.prazoEm = agora + debate.segundosPorTurno * 1000;
}

function passarTurno(debate: Debate, agora: number): void {
    if (debate.turno === 'tese') {
        abrirTurno(debate, 'antitese', agora);
    } else if (debate.rodadaAtual < debate.totalRodadas) {
        debate.rodadaAtual += 1;
        abrirTurno(debate, 'tese', agora);
    } else {
        abrirVotacao(debate, agora);
    }
}

function abrirVotacao(debate: Debate, agora: number): void {
    debate.turno = null;
    // Sem plateia ninguém poderia votar: encerra direto.
    if (debate.espectadores.length === 0) {
        finalizar(debate, null, 'sem_votos');
        return;
    }
    debate.status = 'votacao';
    debate.prazoEm = agora + SEGUNDOS_VOTACAO * 1000;
}

function contarVotos(debate: Debate): Record<Posicao, number> {
    const contagem = { tese: 0, antitese: 0 };
    for (const voto of debate.votos.values()) contagem[voto] += 1;
    return contagem;
}

/** Se toda a plateia já votou, não há por que esperar o cronômetro. */
function encerrarSeTodosVotaram(debate: Debate): void {
    // every() é true em lista vazia: sem ninguém na plateia, quem decide é o prazo.
    if (debate.status !== 'votacao' || debate.espectadores.length === 0) return;
    if (debate.espectadores.every((e) => debate.votos.has(e.sessaoId))) apurarVotos(debate);
}

function apurarVotos(debate: Debate): void {
    const { tese, antitese } = contarVotos(debate);
    if (tese + antitese === 0) finalizar(debate, null, 'sem_votos');
    else if (tese === antitese) finalizar(debate, null, 'votos');
    else finalizar(debate, tese > antitese ? 'tese' : 'antitese', 'votos');
}

function finalizar(debate: Debate, vencedor: Posicao | null, motivo: MotivoResultado): void {
    debate.status = 'finalizado';
    debate.turno = null;
    debate.prazoEm = null;
    debate.resultado = { vencedor, motivo, votos: contarVotos(debate) };
}
