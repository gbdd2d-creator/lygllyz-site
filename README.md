# Lygllyz Tabacaria 🦎

Site de tabacaria (smoke culture, verde + roxo) com carrinho, pedido pelo WhatsApp,
cartão de fidelidade (Smoke Club) e painel admin. 100% estático no site + funções
serverless na Vercel em `api/`.

## Como abrir localmente

```bash
npm run serve      # http://localhost:3000
```

> Login (Google) e fidelidade precisam das variáveis de ambiente e do Firebase configurado.

## Estrutura

| Caminho | O que é |
| --- | --- |
| `index.html` | Site (Início, Produtos, A Loja) |
| `fidelidade.html` | Cartão Smoke Club (Google / celular) |
| `privacidade.html` | Privacidade, termos e regras da fidelidade |
| `admin.html` | Painel: produtos + fidelidade (`/admin`, sem indexação) |
| `js/config.js` | Produtos, categorias, contato e frete (gerado pelo painel) |
| `js/app.js` | Lógica do site (carrinho, pedido, fidelidade) |
| `js/firebase-config.js` | Chaves públicas do Firebase (app Web) |
| `api/` | Funções serverless (admin, fidelidade, upload, config) |
| `firestore.rules` | Regras do Firestore (publicar no console) |

## Fidelidade — regra

- A cada **10 pedidos confirmados**, o **11º pedido tem 15% de desconto** e o ciclo recomeça.
- O pedido feito pelo site já entra como "pendente"; a loja confirma no painel em **Fidelidade**.
- Pedido pelo WhatsApp: o cliente informa o **número do cartão** e a loja clica em **+ Pedido**.
- Cliente antigo: o painel tem **Zerar dívida** para importar os pedidos anteriores ao site.

## Variáveis de ambiente (Vercel > Settings > Environment Variables)

| Variável | Para que serve |
| --- | --- |
| `ADMIN_PASSWORD` | Senha do painel `/admin` (antes ficava no HTML — trocada) |
| `GITHUB_TOKEN` | Fine-grained PAT com **Contents: Read and write** no repositório do site |
| `GITHUB_OWNER` / `GITHUB_REPO` / `GITHUB_BRANCH` | (opcional) padrão `gbdd2d-creator` / `lygllyz-site` / `main` |
| `FIREBASE_PROJECT_ID` | `lygllyz-tabacaria` |
| `FIREBASE_CLIENT_EMAIL` | conta de serviço do Firebase |
| `FIREBASE_PRIVATE_KEY` | chave privada da conta de serviço |

Depois de mudar variáveis, faça um novo deploy (`npm run deploy` ou `vercel --prod`).

## Firebase (uma vez só)

1. **Authentication > Sign-in method**: ative **Google** e **Telefone**.
   O telefone exige plano **Blaze** e **reCAPTCHA Enterprise**.
2. **Configurações > Geral > Seus apps > Web**: registre o app e cole `apiKey`/`appId`
   em `js/firebase-config.js`.
3. **Firestore Database > Criar banco** (modo produção) e publique as regras de `firestore.rules`.
4. Desative "Ativar CDN para a chave de API" (Configurações do projeto > Geral).

## Segurança

- O token do GitHub e a senha do admin **não ficam mais no navegador**: o painel fala com `/api`.
- A sessão do admin é um cookie `httpOnly` assinado, válido por 8 horas.
- O cartão de fidelidade só é lido pelo dono (regras do Firestore); toda escrita passa pelo servidor.

## Deploy

O push na `main` já publica na Vercel. `npm run deploy` também funciona
(não use os dois juntos para não gerar dois deploys).
