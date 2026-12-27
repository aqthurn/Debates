# Ágora — Arena de Debates

Debates 1×1 em tempo real. Duas pessoas defendem lados opostos de um tema (Tese e Antítese) em turnos cronometrados; a plateia assiste e vota em quem argumentou melhor.

> **Versão beta.** As salas vivem na memória do servidor: não há contas nem histórico, e reiniciar o servidor apaga os debates em curso.

## O que já funciona

- Criar sala escolhendo tema, posição, número de rodadas e tempo por turno
- Entrar pela lista de salas abertas, por código de 6 caracteres ou por link de convite
- Turnos controlados pelo servidor, com cronômetro; tempo esgotado passa a vez
- Plateia ao vivo e votação de 60 segundos, um voto por sessão
- Recarregar a página ou perder a conexão não tira ninguém do debate: há 45 segundos para voltar

## Stack

React 19, Vite, TypeScript e Tailwind no client. Node, Express, Socket.IO e TypeScript no servidor.

## Rodar

Requer Node 24 ou mais recente.

```bash
# terminal 1
cd server && cp .env.example .env && npm install && npm run dev

# terminal 2
cd client && cp .env.development.example .env.development && npm install && npm run dev
```

Abra http://localhost:5173 em três abas. Cada aba é uma pessoa diferente, então dá para testar um debate inteiro sozinho.

```bash
cd server && npm test    # regra de negócio + fluxos por WebSocket real
```

## Arquitetura

O servidor é a fonte da verdade: o client envia intenções e desenha o estado que recebe.

```text
server/src/
├── server.ts                   lê o ambiente e abre a porta
├── app.ts                      monta Express + Socket.IO
└── modules/debates/
    ├── debate.types.ts         domínio
    ├── debate.store.ts         salas em memória
    ├── debate.service.ts       regras: turnos, votos, resultado (não conhece Socket.IO)
    ├── debate.validation.ts    confere o que chega da rede
    ├── debate.view.ts          decide o que pode sair do servidor
    ├── debate.events.ts        contrato dos eventos
    └── debate.handlers.ts      liga sockets, timers e serviço

client/src/
├── pages/        HomePage, LobbyPage (/debate), DebatePage (/debate/:debateId)
├── components/   CabecalhoArena, AcaoDaSala
├── hooks/        useDebate, useSalas, useConexao, useCronometro
└── services/     socket (única conexão), identidade (sessão da aba)
```

### Decisões

- **Sessão em vez de `socket.id`.** O `socket.id` muda a cada reconexão. Cada aba gera um identificador secreto, e o servidor nunca o repassa aos outros.
- **Erros são retorno, não exceção.** O serviço devolve `{ ok: true, debate } | { ok: false, erro }`, e o compilador obriga a tratar os dois casos.
- **O servidor envia o tempo restante, não o horário final.** O relógio do navegador pode estar errado; uma duração não depende dele.
- **Votos parciais ficam ocultos** até a apuração, para não influenciar a plateia.

### Limites conhecidos

- O voto é por aba. Sem login, uma pessoa pode votar mais de uma vez abrindo outras abas.
- O estado em memória permite uma única instância do servidor.

Publicação: [docs/deploy.md](docs/deploy.md).
