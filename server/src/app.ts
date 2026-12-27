import express, { type Request, type Response } from 'express';
import http from 'node:http';
import { Server } from 'socket.io';
import cors from 'cors';
import { registrarDebates, type ArenaServer, type OpcoesArena } from './modules/debates/debate.handlers.js';

// Monta o servidor sem abrir porta. Separado de server.ts para os testes de
// integração subirem uma instância própria em uma porta livre.
export function criarServidor(clientUrl: string, opcoes: OpcoesArena): { server: http.Server; io: ArenaServer } {
    const app = express();
    app.use(cors({ origin: clientUrl }));

    app.get('/', (_req: Request, res: Response) => {
        res.send('API da Arena Rodando com TypeScript');
    });

    const server = http.createServer(app);
    const io: ArenaServer = new Server(server, {
        cors: { origin: clientUrl, methods: ['GET', 'POST'] },
        maxHttpBufferSize: 10_000,   // o maior payload legítimo tem 500 caracteres
    });
    registrarDebates(io, opcoes);

    return { server, io };
}
