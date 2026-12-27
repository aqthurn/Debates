import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, afterEach, before, test } from 'node:test';
import { io as conectar, type Socket } from 'socket.io-client';
import { criarServidor } from './app.js';
import type {
    ClientToServerEvents,
    DebateVisao,
    ServerToClientEvents,
} from './modules/debates/debate.events.js';

// Fluxos completos por WebSocket de verdade, com vários clients.

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const TOLERANCIA = 150;
const { server, io } = criarServidor('*', { msTolerancia: TOLERANCIA });
let url = '';
let abertos: Client[] = [];

before(async () => {
    server.listen(0);
    await once(server, 'listening');
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
    for (const client of abertos) client.disconnect();
    abertos = [];
});
after(() => io.close());

const sessao = (letra: string) => letra.repeat(32);

async function entrar(sessaoId: string): Promise<Client> {
    const client: Client = conectar(url, { auth: { sessaoId }, forceNew: true, reconnection: false });
    abertos.push(client);
    await new Promise<void>((resolve, reject) => {
        client.on('connect', resolve);
        client.on('connect_error', reject);
    });
    return client;
}

function esperar(client: Client, condicao: (debate: DebateVisao) => boolean): Promise<DebateVisao> {
    return new Promise((resolve, reject) => {
        const limite = setTimeout(() => reject(new Error('estado esperado não chegou')), 3_000);
        const ouvir = (debate: DebateVisao) => {
            if (!condicao(debate)) return;
            clearTimeout(limite);
            client.off('debate_atualizado', ouvir);
            resolve(debate);
        };
        client.on('debate_atualizado', ouvir);
    });
}

const NOVO = {
    tema: 'A técnica liberta?', nome: 'Ana', posicao: 'tese', totalRodadas: 1, segundosPorTurno: 60,
} as const;

async function salaPronta() {
    const [ana, bia, caio] = await Promise.all([entrar(sessao('a')), entrar(sessao('b')), entrar(sessao('c'))]);
    const criada = await ana.emitWithAck('criar_debate', NOVO);
    assert.ok(criada.ok);
    const { debateId } = criada;
    await bia.emitWithAck('entrar_no_debate', { debateId });
    await caio.emitWithAck('entrar_no_debate', { debateId: debateId.toLowerCase() });
    const ocupou = await bia.emitWithAck('ocupar_posicao', { nome: 'Bia', posicao: 'antitese' });
    assert.ok(ocupou.ok);
    return { ana, bia, caio, debateId };
}

test('debate completo: criar, entrar, argumentar, votar e apurar', async () => {
    const { ana, bia, caio } = await salaPronta();

    assert.ok((await ana.emitWithAck('iniciar_debate')).ok);
    assert.equal((await caio.emitWithAck('enviar_argumento', { conteudo: 'eu!' })).ok, false);
    assert.equal((await bia.emitWithAck('enviar_argumento', { conteudo: 'antes' })).ok, false);
    assert.ok((await ana.emitWithAck('enviar_argumento', { conteudo: 'Liberta.' })).ok);

    const votacao = esperar(caio, (d) => d.status === 'votacao');
    assert.ok((await bia.emitWithAck('enviar_argumento', { conteudo: 'Limita.' })).ok);
    assert.equal((await votacao).argumentos.length, 2);

    const fim = esperar(ana, (d) => d.status === 'finalizado');
    const voto = await caio.emitWithAck('votar', { posicao: 'antitese' });
    assert.ok(voto.ok);
    assert.equal(voto.voce.voto, 'antitese');
    assert.equal((await fim).resultado?.vencedor, 'antitese');
});

test('o sessaoId nunca sai do servidor', async () => {
    const { caio, debateId } = await salaPronta();
    const resposta = await caio.emitWithAck('entrar_no_debate', { debateId });
    const texto = JSON.stringify(resposta);
    for (const letra of ['a', 'b', 'c']) assert.equal(texto.includes(sessao(letra)), false);
});

test('argumentos ficam isolados na sala', async () => {
    const { ana } = await salaPronta();
    const outro = await entrar(sessao('d'));
    await outro.emitWithAck('criar_debate', { ...NOVO, tema: 'Outra sala' });
    let vazou = false;
    outro.on('debate_atualizado', (d) => { vazou ||= d.tema === NOVO.tema; });
    await ana.emitWithAck('iniciar_debate');
    await ana.emitWithAck('enviar_argumento', { conteudo: 'segredo' });
    await outro.emitWithAck('observar_salas');
    assert.equal(vazou, false);
});

test('quem reconecta dentro da tolerância mantém a posição', async () => {
    const { ana, bia, debateId } = await salaPronta();
    await ana.emitWithAck('iniciar_debate');
    const caiu = esperar(ana, (d) => d.participantes.antitese?.conectado === false);
    bia.disconnect();
    await caiu;

    const biaDeNovo = await entrar(sessao('b'));
    const volta = await biaDeNovo.emitWithAck('entrar_no_debate', { debateId });
    assert.ok(volta.ok);
    assert.equal(volta.voce.posicao, 'antitese');
    await new Promise((r) => setTimeout(r, TOLERANCIA * 2));
    const depois = await biaDeNovo.emitWithAck('entrar_no_debate', { debateId });
    assert.ok(depois.ok);
    assert.equal(depois.debate.status, 'em_andamento');
});

test('quem não volta perde por abandono', async () => {
    const { ana, bia } = await salaPronta();
    await ana.emitWithAck('iniciar_debate');
    const fim = esperar(ana, (d) => d.status === 'finalizado');
    bia.disconnect();
    assert.deepEqual((await fim).resultado, {
        vencedor: 'tese', motivo: 'abandono', votos: { tese: 0, antitese: 0 },
    });
});

async function votacaoComUmVoto() {
    const sala = await salaPronta();
    const { ana, bia, caio, debateId } = sala;
    const duda = await entrar(sessao('d'));
    await duda.emitWithAck('entrar_no_debate', { debateId });
    await ana.emitWithAck('iniciar_debate');
    await ana.emitWithAck('enviar_argumento', { conteudo: 'Liberta.' });
    await bia.emitWithAck('enviar_argumento', { conteudo: 'Limita.' });
    assert.ok((await caio.emitWithAck('votar', { posicao: 'tese' })).ok);
    return { ...sala, duda };
}

test('espectador que sai sem votar não prende a votação', async () => {
    const { ana, duda } = await votacaoComUmVoto();
    const fim = esperar(ana, (d) => d.status === 'finalizado');
    duda.disconnect();
    assert.equal((await fim).resultado?.vencedor, 'tese');
});

test('espectador que recarrega a página durante a votação ainda pode votar', async () => {
    const { duda, debateId } = await votacaoComUmVoto();
    duda.disconnect();
    const dudaDeNovo = await entrar(sessao('d'));
    await dudaDeNovo.emitWithAck('entrar_no_debate', { debateId });
    await new Promise((r) => setTimeout(r, TOLERANCIA * 2));
    assert.ok((await dudaDeNovo.emitWithAck('votar', { posicao: 'antitese' })).ok);
});

test('sala vazia é removida', async () => {
    const { ana, bia, caio, debateId } = await salaPronta();
    for (const client of [ana, bia, caio]) client.disconnect();
    await new Promise((r) => setTimeout(r, TOLERANCIA * 3));
    const outro = await entrar(sessao('d'));
    assert.equal((await outro.emitWithAck('entrar_no_debate', { debateId })).ok, false);
});

test('payload malformado é recusado sem derrubar o servidor', async () => {
    const client = await entrar(sessao('e'));
    const cru = client as unknown as Socket;
    assert.equal((await cru.emitWithAck('criar_debate', null)).ok, false);
    assert.equal((await cru.emitWithAck('criar_debate', { ...NOVO, totalRodadas: 999 })).ok, false);
    cru.emit('criar_debate');
    cru.emit('votar', 42);
    cru.emit('iniciar_debate', 'isto não é um callback');
    assert.ok((await client.emitWithAck('observar_salas')).ok);
});

test('conexão sem sessão válida é recusada', async () => {
    await assert.rejects(entrar('curto'));
});
