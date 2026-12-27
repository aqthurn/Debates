# Deploy

A Ágora roda em produção em duas partes:

```text
navegador ─┬─ https://agora.SEUDOMINIO.com.br      → AWS: CloudFront + S3 (site)
           └─ wss://api.agora.SEUDOMINIO.com.br    → Render (Express + Socket.IO)
```

Troque `SEUDOMINIO.com.br` pelo seu domínio em todo este guia.

## Por que essa divisão

- **O site é estático.** O `vite build` gera HTML, CSS e JS, que ficam no S3 e são entregues pelo CloudFront, com HTTPS por um certificado gratuito do ACM. Com o tráfego de um portfólio, o custo fica perto de zero.
- **O servidor precisa ficar ligado.** Um servidor sempre ligado (EC2) seria quase todo o custo, cerca de US$ 11/mês. No Render gratuito ele custa zero, com uma troca: **dorme depois de 15 min sem acesso e leva cerca de 1 min para acordar.** O client tenta reconectar sozinho até o servidor responder.
- **Subdomínios em vez do domínio raiz.** O DNS do Registro.br não aceita `CNAME` na raiz do domínio, e é isso que o CloudFront exige. Com subdomínios, tudo fica no Registro.br, sem custo extra.
- **Limite conhecido.** As salas vivem na memória do processo. Quando o servidor dorme ou reinicia, todas somem, e não dá para rodar duas instâncias sem um estado compartilhado (Redis, por exemplo). Para o MVP, isso é aceitável.

## Custos

| Peça | Custo |
|---|---|
| S3 + CloudFront + ACM | ~US$ 0 com tráfego de portfólio |
| Render (plano gratuito) | US$ 0 |
| DNS no Registro.br | já incluso no domínio |

**Atenção ao plano da AWS.** Uma conta no *Free plan* **fecha sozinha após 6 meses**, mesmo sem custo nenhum. Para o site continuar no ar, migre para o *Paid plan* antes disso. As faixas gratuitas continuam valendo no plano pago. Crie também um alerta de custo (passo 0).

## 0. Preparar a conta AWS

1. Ative **MFA** no usuário root e não use o root no dia a dia.
2. Crie um usuário administrador (IAM Identity Center ou IAM) e use esse usuário.
3. Em **Billing → Budgets**, crie um alerta de custo (US$ 1, por exemplo).
4. Instale a **AWS CLI** no WSL e rode `aws configure` (ou `aws configure sso`).

## 1. Ativar o modo avançado do DNS no Registro.br

No painel do Registro.br, abra o domínio → **DNS** → **Configurar zona DNS** e ative o **modo avançado**. É ele que permite criar registros `CNAME`. A ativação pode levar algumas horas para valer, então faça isso primeiro.

## 2. Servidor no Render

1. Faça o merge da branch de deploy na `master`. O Render publica a partir dela.
2. Em [render.com](https://render.com), entre com o GitHub e crie um **Web Service** apontando para o repositório:

   | Campo | Valor |
   |---|---|
   | Branch | `master` |
   | Root Directory | `server` |
   | Runtime | Node |
   | Build Command | `npm ci --include=dev && npm run build` |
   | Start Command | `npm start` |
   | Instance Type | Free |

   O `--include=dev` garante que o TypeScript, que é dependência de desenvolvimento, seja instalado para o build. O Render lê a versão do Node do campo `engines` do `server/package.json`.

3. Em **Environment**, adicione:

   ```
   CLIENT_URL=https://agora.SEUDOMINIO.com.br
   ```

   Não defina `PORT`: o Render injeta a porta sozinho, e o `server.ts` já lê `process.env.PORT`.

4. Depois do primeiro deploy, abra a URL `https://NOME.onrender.com`. Deve aparecer "API da Arena Rodando com TypeScript".
5. Em **Settings → Custom Domains**, adicione `api.agora.SEUDOMINIO.com.br`. O Render mostra o destino do `CNAME`.
6. No Registro.br, crie o registro:

   | Tipo | Nome | Valor |
   |---|---|---|
   | CNAME | `api.agora` | `NOME.onrender.com` |

   O Render verifica o domínio e emite o certificado HTTPS sozinho.

## 3. Certificado HTTPS do site (ACM)

1. No console da AWS, mude a região para **us-east-1 (N. Virginia)**. O CloudFront só aceita certificados dessa região.
2. **Certificate Manager → Request → Public certificate**, domínio `agora.SEUDOMINIO.com.br`, validação por **DNS**.
3. O ACM mostra um registro `CNAME` (nome começando com `_` e valor terminando em `.acm-validations.aws.`). Crie esse registro no Registro.br. No campo nome, use só a parte antes de `.SEUDOMINIO.com.br`.
4. Espere o status mudar para **Issued**.

## 4. Site no S3

1. Crie um bucket (ex.: `agora-client-<algo-único>`) com **Block all public access ligado**. Quem lê o bucket é o CloudFront, não o público.
2. Gere o build apontando para o servidor e envie:

   ```bash
   cd client
   npm ci
   VITE_API_URL=https://api.agora.SEUDOMINIO.com.br npm run build
   aws s3 sync dist/ s3://SEU-BUCKET --delete
   ```

   O `VITE_API_URL` é embutido no JS no momento do build. Se esquecer, o site tenta conectar no próprio domínio e o socket nunca conecta.

## 5. CloudFront

**Create distribution**:

1. **Origem:** o bucket do passo 4, com **Origin access control (OAC)**. Aceite quando o console oferecer atualizar a bucket policy.
2. **Comportamento padrão:** *Redirect HTTP to HTTPS*, cache policy `CachingOptimized`.
3. **Alternate domain name (CNAME):** `agora.SEUDOMINIO.com.br`.
4. **Custom SSL certificate:** o certificado do passo 3.
5. **Default root object:** `index.html`.
6. **Error pages:** crie respostas personalizadas para **403** e **404** → `/index.html`, código **200**. Assim, atualizar a página em `/debate` funciona, porque quem resolve a rota é o React Router.

Espere o status **Deployed**, anote o domínio `xxxx.cloudfront.net` e o ID da distribuição. No Registro.br:

| Tipo | Nome | Valor |
|---|---|---|
| CNAME | `agora` | `xxxx.cloudfront.net` |

## 6. Testar

1. Abra `https://api.agora.SEUDOMINIO.com.br` para acordar o servidor.
2. Abra `https://agora.SEUDOMINIO.com.br/debate` em **duas janelas**.
3. Crie uma sala em uma janela, entre pela outra, inicie o debate e envie um argumento: ele deve aparecer nas duas.
4. Em DevTools → Network → filtro **WS**: a conexão `/socket.io/` deve ter status **101**.
5. Atualize a página dentro da sala (`/debate/CODIGO`): ela deve carregar sem 404, e você deve manter sua posição.

## Atualizar depois de um merge na `master`

- **Servidor:** o Render publica sozinho a cada push na `master`.
- **Site:**

  ```bash
  cd client
  VITE_API_URL=https://api.agora.SEUDOMINIO.com.br npm run build
  aws s3 sync dist/ s3://SEU-BUCKET --delete
  aws cloudfront create-invalidation --distribution-id SEU-ID --paths "/*"
  ```

Próximo passo natural: um workflow do GitHub Actions que publique o site a cada push na `master`.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| Socket fica em "conectando" por ~1 min e depois conecta | Normal: o Render estava dormindo |
| Socket nunca conecta, e o DevTools mostra requisições para o próprio domínio do site | Build feito sem `VITE_API_URL` |
| Erro de CORS no console | `CLIENT_URL` no Render diferente do endereço do site (atenção a `https://` e à barra no fim) |
| CloudFront não aceita o domínio alternativo | Certificado fora de `us-east-1`, ou ainda não *Issued* |
| 404 ao atualizar `/debate` | Faltam as error pages 403/404 → `/index.html` |
| Site antigo depois do deploy | Faltou a invalidação do CloudFront |
| Registro `CNAME` não aparece | Modo avançado do DNS ainda não ativo no Registro.br, ou ainda propagando |
