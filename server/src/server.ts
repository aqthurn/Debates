import express, { type Request, type Response } from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

// Só o frontend da Ágora pode chamar este servidor. Em dev, o padrão cobre o Vite;
// em produção, CLIENT_URL recebe o domínio do site (ex.: https://agora.seudominio.com.br).
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_URL }));

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: CLIENT_URL,
        methods: ["GET", "POST"]
    }
});

app.get('/', (req: Request, res: Response) => {
    res.send('API da Arena Rodando com TypeScript');
});

io.on('connection', (socket) => {
    console.log(`[+] Novo debatedor conectado: ${socket.id}`);
  
    // Fica escutando argumentos do front (agora DENTRO do bloco 'connection')
    socket.on('enviar_argumento', (dados) => {
        console.log(`Argumento de ${socket.id}:`, dados);
        // Emite para todo mundo conectado
        io.emit('novo_argumento_na_tela', dados);
    });

    socket.on('disconnect', () => {
        console.log(`[-] Debatedor saiu: ${socket.id}`);
    });
}); 

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
    console.log(` Servidor HTTP rodando na porta ${PORT}`);
    console.log(` WebSocket aguardando conexões...`);
});