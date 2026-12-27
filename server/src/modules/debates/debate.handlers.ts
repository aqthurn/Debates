import type { Server, Socket } from 'socket.io';
import * as servico from './debate.service.js';
import { debates } from './debate.store.js';
import type { Debate } from './debate.types.js';
import type {
    ClientToServerEvents,
    ServerToClientEvents,
    SocketData,
} from './debate.events.js';
import {
    LIMITES,
    OPCOES_RODADAS,
    OPCOES_SEGUNDOS,
    lerIdDebate,
    lerObjeto,
    lerOpcao,
    lerPosicao,
    lerSessaoId,
    lerTexto,
} from './debate.validation.js';
import { verDebate, verMinhaParte, verResumo } from './debate.view.js';

type EventosInternos = Record<string, never>;
export type ArenaServer = Server<ClientToServerEvents, ServerToClientEvents, EventosInternos, SocketData>;
type ArenaSocket = Socket<ClientToServerEvents, ServerToClientEvents, EventosInternos, SocketData>;

const SAGUAO = 'saguao';
const MAX_SALAS = 200;
// Na votação, a sala espera só o tempo de um F5 por quem saiu da plateia.
const MS_TOLERANCIA_PLATEIA = 5_000;

export interface OpcoesArena {
    /** Tempo para voltar após uma queda antes de perder a posição. */
    msTolerancia: number;
}

// Camada de tradução: valida o que chega da rede, chama o serviço e avisa a sala.
// Os timers também moram aqui, para o serviço continuar puro.
export function registrarDebates(io: ArenaServer, { msTolerancia }: OpcoesArena): void {
    const prazos = new Map<string, NodeJS.Timeout>();       // debateId → fim do turno/votação
    const tolerancias = new Map<string, NodeJS.Timeout>();  // debateId:sessaoId → saída definitiva
    const limpezas = new Map<string, NodeJS.Timeout>();     // debateId → remoção da sala vazia

    function cancelar(mapa: Map<string, NodeJS.Timeout>, chave: string): void {
        clearTimeout(mapa.get(chave));
        mapa.delete(chave);
    }

    function agendar(mapa: Map<string, NodeJS.Timeout>, chave: string, ms: number, acao: () => void): void {
        cancelar(mapa, chave);
        mapa.set(chave, setTimeout(() => {
            mapa.delete(chave);
            acao();
        }, ms));
    }

    function listarSalas() {
        return servico.listarDebatesAbertos().map(verResumo);
    }

    /** Todo ponto que altera um debate termina aqui. */
    function publicar(debate: Debate): void {
        if (debate.prazoEm === null) {
            cancelar(prazos, debate.id);
        } else {
            agendar(prazos, debate.id, Math.max(0, debate.prazoEm - Date.now()), () => {
                servico.avancarPorTempo(debate);
                publicar(debate);
            });
        }
        io.to(debate.id).emit('debate_atualizado', verDebate(debate));
        io.to(SAGUAO).emit('salas_atualizadas', listarSalas());
    }

    function socketsNaSala(debateId: string): ArenaSocket[] {
        const ids = io.sockets.adapter.rooms.get(debateId) ?? new Set<string>();
        return [...ids].flatMap((id) => io.sockets.sockets.get(id) ?? []);
    }

    function limparSeVazia(debateId: string): void {
        if (socketsNaSala(debateId).length > 0) return;
        agendar(limpezas, debateId, msTolerancia, () => {
            cancelar(prazos, debateId);
            servico.removerDebate(debateId);
            io.to(SAGUAO).emit('salas_atualizadas', listarSalas());
        });
    }

    function conectarNaSala(socket: ArenaSocket, debateId: string): void {
        if (socket.data.debateId !== debateId) deixarSala(socket);
        socket.data.debateId = debateId;
        void socket.join(debateId);
        cancelar(limpezas, debateId);
        cancelar(tolerancias, `${debateId}:${socket.data.sessaoId}`);
    }

    /** Saída que admite volta: queda de conexão, F5 ou navegação para outra página. */
    function deixarSala(socket: ArenaSocket): void {
        const { debateId, sessaoId } = socket.data;
        if (!debateId) return;
        socket.data.debateId = null;
        void socket.leave(debateId);

        // A mesma sessão pode estar com a sala aberta em outra conexão.
        const continuaPresente = socketsNaSala(debateId).some((s) => s.data.sessaoId === sessaoId);
        if (continuaPresente) return;

        const resultado = servico.marcarDesconectado(debateId, sessaoId);
        if (!resultado.ok) return;

        const { debate } = resultado;
        const participa = servico.buscarParticipante(debate, sessaoId) !== null;
        if (participa || debate.status === 'votacao') {
            const ms = participa ? msTolerancia : Math.min(msTolerancia, MS_TOLERANCIA_PLATEIA);
            agendar(tolerancias, `${debateId}:${sessaoId}`, ms, () => {
                const saida = servico.sairDoDebate(debateId, sessaoId);
                if (saida.ok) publicar(saida.debate);
            });
        }
        publicar(debate);
        limparSeVazia(debateId);
    }

    io.use((socket, next) => {
        const sessaoId = lerSessaoId(socket.handshake.auth.sessaoId);
        if (!sessaoId) {
            next(new Error('Sessão inválida.'));
            return;
        }
        socket.data.sessaoId = sessaoId;
        socket.data.debateId = null;
        next();
    });

    io.on('connection', (socket) => {
        const { sessaoId } = socket.data;

        // Um client malicioso pode omitir o callback; sem isto, ack() derrubaria o processo.
        const responder = <T>(ack: (resposta: T) => void, resposta: T): void => {
            if (typeof ack === 'function') ack(resposta);
        };
        const erro = (mensagem: string) => ({ ok: false as const, erro: mensagem });
        const FORA_DA_SALA = erro('Você não está em um debate.');

        socket.on('observar_salas', (ack) => {
            void socket.join(SAGUAO);
            responder(ack, { ok: true, salas: listarSalas() });
        });

        socket.on('parar_de_observar_salas', () => {
            void socket.leave(SAGUAO);
        });

        socket.on('criar_debate', (dados, ack) => {
            const campos = lerObjeto(dados);
            const tema = lerTexto(campos.tema, LIMITES.tema);
            const nomeCriador = lerTexto(campos.nome, LIMITES.nome);
            const posicao = lerPosicao(campos.posicao);
            const totalRodadas = lerOpcao(campos.totalRodadas, OPCOES_RODADAS);
            const segundosPorTurno = lerOpcao(campos.segundosPorTurno, OPCOES_SEGUNDOS);

            if (!tema) return responder(ack, erro('O tema precisa ter entre 5 e 120 caracteres.'));
            if (!nomeCriador) return responder(ack, erro('O nome precisa ter entre 2 e 40 caracteres.'));
            if (!posicao || !totalRodadas || !segundosPorTurno) {
                return responder(ack, erro('Configuração de debate inválida.'));
            }
            if (debates.size >= MAX_SALAS) {
                return responder(ack, erro('A arena está lotada. Tente de novo em alguns minutos.'));
            }

            const debate = servico.criarDebate({
                tema, nomeCriador, sessaoId, posicao, totalRodadas, segundosPorTurno,
            });
            conectarNaSala(socket, debate.id);
            responder(ack, { ok: true, debateId: debate.id });
            publicar(debate);
        });

        socket.on('entrar_no_debate', (dados, ack) => {
            const debateId = lerIdDebate(lerObjeto(dados).debateId) ?? '';
            const resultado = servico.entrarNoDebate(debateId, sessaoId);
            if (!resultado.ok) return responder(ack, resultado);

            const { debate } = resultado;
            conectarNaSala(socket, debate.id);
            responder(ack, { ok: true, debate: verDebate(debate), voce: verMinhaParte(debate, sessaoId) });
            publicar(debate);
        });

        socket.on('deixar_sala', () => deixarSala(socket));

        socket.on('abandonar_debate', (ack) => {
            const { debateId } = socket.data;
            if (!debateId) return responder(ack, FORA_DA_SALA);

            const resultado = servico.sairDoDebate(debateId, sessaoId);
            deixarSala(socket);
            cancelar(tolerancias, `${debateId}:${sessaoId}`);
            responder(ack, resultado.ok ? { ok: true } : resultado);
            if (resultado.ok) publicar(resultado.debate);
        });

        socket.on('ocupar_posicao', (dados, ack) => {
            const { debateId } = socket.data;
            if (!debateId) return responder(ack, FORA_DA_SALA);

            const campos = lerObjeto(dados);
            const nome = lerTexto(campos.nome, LIMITES.nome);
            const posicao = lerPosicao(campos.posicao);
            if (!nome) return responder(ack, erro('O nome precisa ter entre 2 e 40 caracteres.'));
            if (!posicao) return responder(ack, erro('Posição inválida.'));

            const resultado = servico.ocuparPosicao(debateId, sessaoId, nome, posicao);
            if (!resultado.ok) return responder(ack, resultado);

            const { debate } = resultado;
            responder(ack, { ok: true, debate: verDebate(debate), voce: verMinhaParte(debate, sessaoId) });
            publicar(debate);
        });

        socket.on('iniciar_debate', (ack) => {
            const { debateId } = socket.data;
            if (!debateId) return responder(ack, FORA_DA_SALA);

            const resultado = servico.iniciarDebate(debateId, sessaoId);
            responder(ack, resultado.ok ? { ok: true } : resultado);
            if (resultado.ok) publicar(resultado.debate);
        });

        socket.on('enviar_argumento', (dados, ack) => {
            const { debateId } = socket.data;
            if (!debateId) return responder(ack, FORA_DA_SALA);

            const conteudo = lerTexto(lerObjeto(dados).conteudo, LIMITES.argumento);
            if (!conteudo) return responder(ack, erro('O argumento precisa ter entre 1 e 500 caracteres.'));

            const resultado = servico.enviarArgumento(debateId, sessaoId, conteudo);
            responder(ack, resultado.ok ? { ok: true } : resultado);
            if (resultado.ok) publicar(resultado.debate);
        });

        socket.on('votar', (dados, ack) => {
            const { debateId } = socket.data;
            if (!debateId) return responder(ack, FORA_DA_SALA);

            const posicao = lerPosicao(lerObjeto(dados).posicao);
            if (!posicao) return responder(ack, erro('Voto inválido.'));

            const resultado = servico.votar(debateId, sessaoId, posicao);
            if (!resultado.ok) return responder(ack, resultado);

            const { debate } = resultado;
            responder(ack, { ok: true, debate: verDebate(debate), voce: verMinhaParte(debate, sessaoId) });
            publicar(debate);
        });

        socket.on('disconnect', () => deixarSala(socket));
    });
}
