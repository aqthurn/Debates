import { criarServidor } from './app.js';

// Só o frontend da Ágora pode chamar este servidor. Em dev, o padrão cobre o Vite;
// em produção, CLIENT_URL recebe o domínio do site (ex.: https://agora.seudominio.com.br).
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';
const PORT = process.env.PORT || 3001;

const { server } = criarServidor(CLIENT_URL, { msTolerancia: 45_000 });

server.listen(PORT, () => {
    console.log(`Servidor HTTP e WebSocket na porta ${PORT}`);
});
