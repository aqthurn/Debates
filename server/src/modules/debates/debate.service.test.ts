import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as servico from './debate.service.js';
import { debates } from './debate.store.js';
import type { Debate } from './debate.types.js';

const T0 = 1_000_000;

beforeEach(() => debates.clear());

function criar(totalRodadas = 1): Debate {
    return servico.criarDebate({
        tema: 'Tema de teste', nomeCriador: 'Ana', sessaoId: 'ana',
        posicao: 'tese', totalRodadas, segundosPorTurno: 60,
    }, T0);
}

function iniciado(totalRodadas = 1, plateia: string[] = []): Debate {
    const debate = criar(totalRodadas);
    servico.entrarNoDebate(debate.id, 'bia');
    servico.ocuparPosicao(debate.id, 'bia', 'Bia', 'antitese');
    for (const pessoa of plateia) servico.entrarNoDebate(debate.id, pessoa);
    assert.ok(servico.iniciarDebate(debate.id, 'ana', T0).ok);
    return debate;
}

function emVotacao(plateia: string[]): Debate {
    const debate = iniciado(1, plateia);
    servico.enviarArgumento(debate.id, 'ana', 'a', T0);
    servico.enviarArgumento(debate.id, 'bia', 'b', T0);
    assert.equal(debate.status, 'votacao');
    return debate;
}

test('entrar duas vezes não duplica o espectador', () => {
    const debate = criar();
    servico.entrarNoDebate(debate.id, 'caio');
    servico.entrarNoDebate(debate.id, 'caio');
    assert.equal(debate.espectadores.length, 1);
});

test('entrar em sala inexistente devolve erro', () => {
    assert.equal(servico.entrarNoDebate('NADA22', 'caio').ok, false);
});

test('ocupar posição tira a pessoa da plateia e respeita posição ocupada', () => {
    const debate = criar();
    servico.entrarNoDebate(debate.id, 'bia');
    assert.equal(servico.ocuparPosicao(debate.id, 'bia', 'Bia', 'tese').ok, false);
    assert.equal(servico.ocuparPosicao(debate.id, 'ana', 'Ana', 'antitese').ok, false);
    assert.ok(servico.ocuparPosicao(debate.id, 'bia', 'Bia', 'antitese').ok);
    assert.equal(debate.espectadores.length, 0);
});

test('só inicia com dois participantes conectados, e por um deles', () => {
    const debate = criar();
    assert.equal(servico.iniciarDebate(debate.id, 'ana').ok, false);
    servico.ocuparPosicao(debate.id, 'bia', 'Bia', 'antitese');
    assert.equal(servico.iniciarDebate(debate.id, 'caio').ok, false);
    servico.marcarDesconectado(debate.id, 'bia');
    assert.equal(servico.iniciarDebate(debate.id, 'ana').ok, false);
    servico.entrarNoDebate(debate.id, 'bia');
    assert.ok(servico.iniciarDebate(debate.id, 'ana').ok);
});

test('turnos alternam, rodadas avançam e quem está fora do turno é barrado', () => {
    const debate = iniciado(2);
    assert.equal(servico.enviarArgumento(debate.id, 'bia', 'x', T0).ok, false);
    assert.equal(servico.enviarArgumento(debate.id, 'caio', 'x', T0).ok, false);

    assert.ok(servico.enviarArgumento(debate.id, 'ana', 'x', T0 + 5).ok);
    assert.equal(debate.turno, 'antitese');
    assert.equal(debate.prazoEm, T0 + 5 + 60_000);
    assert.equal(servico.enviarArgumento(debate.id, 'ana', 'x', T0).ok, false);

    assert.ok(servico.enviarArgumento(debate.id, 'bia', 'x', T0).ok);
    assert.equal(debate.rodadaAtual, 2);
    assert.equal(debate.turno, 'tese');
});

test('tempo esgotado passa o turno sem registrar argumento', () => {
    const debate = iniciado();
    servico.avancarPorTempo(debate, T0 + 60_000);
    assert.equal(debate.turno, 'antitese');
    assert.equal(debate.argumentos.length, 0);
});

test('sem plateia, o debate termina sem votação', () => {
    const debate = iniciado();
    servico.avancarPorTempo(debate, T0);
    servico.avancarPorTempo(debate, T0);
    assert.equal(debate.status, 'finalizado');
    assert.equal(debate.resultado?.motivo, 'sem_votos');
});

test('cada espectador vota uma vez e participante não vota', () => {
    const debate = emVotacao(['caio', 'duda']);
    assert.equal(servico.votar(debate.id, 'ana', 'tese').ok, false);
    assert.equal(servico.votar(debate.id, 'intruso', 'tese').ok, false);
    assert.ok(servico.votar(debate.id, 'caio', 'tese').ok);
    assert.equal(servico.votar(debate.id, 'caio', 'antitese').ok, false);
    assert.equal(debate.status, 'votacao');
});

test('sair e voltar não dá direito a um segundo voto', () => {
    const debate = emVotacao(['caio', 'duda']);
    servico.votar(debate.id, 'caio', 'tese');
    servico.marcarDesconectado(debate.id, 'caio');
    servico.entrarNoDebate(debate.id, 'caio');
    assert.equal(servico.votar(debate.id, 'caio', 'tese').ok, false);
});

test('votação encerra quando toda a plateia vota', () => {
    const debate = emVotacao(['caio', 'duda', 'edu']);
    servico.votar(debate.id, 'caio', 'tese');
    servico.votar(debate.id, 'duda', 'antitese');
    servico.votar(debate.id, 'edu', 'antitese');
    assert.deepEqual(debate.resultado, {
        vencedor: 'antitese', motivo: 'votos', votos: { tese: 1, antitese: 2 },
    });
});

test('votação encerra quando sai o único que faltava votar', () => {
    const debate = emVotacao(['caio', 'duda']);
    servico.votar(debate.id, 'caio', 'tese');
    servico.sairDoDebate(debate.id, 'duda');
    assert.deepEqual(debate.resultado, {
        vencedor: 'tese', motivo: 'votos', votos: { tese: 1, antitese: 0 },
    });
});

test('votação continua se ainda falta alguém votar ou se a plateia esvaziou', () => {
    const debate = emVotacao(['caio', 'duda']);
    servico.sairDoDebate(debate.id, 'duda');
    assert.equal(debate.status, 'votacao');
    servico.sairDoDebate(debate.id, 'caio');
    assert.equal(debate.status, 'votacao');
});

test('queda de conexão não encerra a votação: a pessoa pode voltar e votar', () => {
    const debate = emVotacao(['caio', 'duda']);
    servico.votar(debate.id, 'caio', 'tese');
    servico.marcarDesconectado(debate.id, 'duda');
    assert.equal(debate.status, 'votacao');
    servico.entrarNoDebate(debate.id, 'duda');
    assert.ok(servico.votar(debate.id, 'duda', 'antitese').ok);
    assert.equal(debate.status, 'finalizado');
});

test('empate não tem vencedor', () => {
    const debate = emVotacao(['caio', 'duda']);
    servico.votar(debate.id, 'caio', 'tese');
    servico.votar(debate.id, 'duda', 'antitese');
    assert.equal(debate.resultado?.vencedor, null);
    assert.equal(debate.resultado?.motivo, 'votos');
});

test('sair antes do início libera a posição; durante o debate dá vitória ao oponente', () => {
    const aberto = criar();
    servico.sairDoDebate(aberto.id, 'ana');
    assert.equal(aberto.participantes.tese, null);

    const debate = iniciado();
    servico.sairDoDebate(debate.id, 'ana');
    assert.equal(debate.resultado?.vencedor, 'antitese');
    assert.equal(debate.resultado?.motivo, 'abandono');
});
