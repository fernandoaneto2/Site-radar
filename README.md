# Radar de Oportunidades

Plataforma de prospecção comercial: encontra estabelecimentos no Google, **valida com evidências** se possuem site próprio e permite iniciar contato por **WhatsApp (Cloud API oficial)** ou **Gmail (OAuth 2.0)** — sempre após autorização expressa do usuário. Sem ligações telefônicas.

Stack: Next.js 15 · TypeScript · Tailwind CSS · Supabase (Postgres + Auth + RLS) · Google Places API (New) · Brave Search API · Gmail API · WhatsApp Cloud API.

## Como rodar

```bash
npm install
cp .env.example .env.local   # preencha as variáveis
npm run dev
```

1. **Supabase** — aplique `supabase/migrations/0001_init.sql` (SQL Editor). Variáveis: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Em Authentication, ative e-mail e configure a Site URL.
2. **ENCRYPTION_KEY** — `openssl rand -base64 32`. Criptografa (AES-256-GCM) tokens do WhatsApp e do Gmail.
3. **Google Places API (New)** — `GOOGLE_PLACES_API_KEY`. Telefone/website são SKU Enterprise: acompanhe o custo; há tetos diários em Configurações.
4. **Validação (busca na web)** — `BRAVE_API_KEY` (Brave Search API). O Google Programmable Search só serve em mecanismos antigos: a opção "pesquisar na web inteira" foi descontinuada (`GOOGLE_CSE_*` é legado). Sem busca configurada, o sistema **não** conclui "sem site confirmado".
5. **Gmail** — credenciais OAuth (aplicativo Web), redirect `{APP_URL}/api/integrations/gmail/callback`, API Gmail ativada. `GOOGLE_OAUTH_CLIENT_ID/SECRET`.
6. **WhatsApp** — cole *Phone number ID* e token permanente em **Integrações**. Webhook: `{APP_URL}/api/webhooks/whatsapp` (campo `messages`) com `WHATSAPP_VERIFY_TOKEN` e `WHATSAPP_APP_SECRET`.

Testes: `npm test` · Tipos: `npm run lint`.

## Como a validação funciona (conservadora)

`src/lib/radar/validate.ts` + `classify.ts` (regras puras, com testes):

1. Website do Google Places que seja rede social/agregador/diretório **não conta** como site.
2. Site declarado no Google → a página é buscada e conferida (nome, telefone, endereço, cidade, domínio) → **Possui site**.
3. Até 2 pesquisas por estabelecimento. Resultados são separados em redes sociais, diretórios e candidatos a site (página inicial verificada).
4. **Sem site confirmado** só se: ≥2 pesquisas com resultados, o negócio foi localizado na web e nenhum domínio próprio plausível apareceu. Senão: *Possivelmente sem site* ou *Não foi possível verificar*.
5. Cada resultado guarda status, confiança, evidências, fontes e data.

As mensagens só afirmam "não identifiquei um site próprio" quando o status é *confirmado*.

## Arquitetura

- **Pesquisa assíncrona**: `POST /api/radar/searches` + `after()`; progresso em `searches`, front faz polling.
- **Limites/custos**: `bump_usage()` atômico por usuário/dia; reaproveita validações recentes.
- **Duplicidade**: `unique(user_id, place_id)` + checagem por telefone; exclusão suave.
- **Envio**: `/api/messages/send` exige `authorized: true`, respeita lista de supressão e registra a interação.
- **Segurança**: RLS em todas as tabelas; credenciais criptografadas; `state` no OAuth; HMAC no webhook; bloqueio de SSRF.
- **LGPD**: lista de supressão, descadastro nos e-mails, exportação e eliminação de dados.

## Limitações

- WhatsApp: primeiro contato fora da janela de 24h exige **template aprovado** (Marketing). Celular BR é só indício de WhatsApp.
- Pesquisas grandes podem estourar o tempo da função serverless (`maxDuration = 300`); mova `runSearch` para uma fila se necessário.
- Places não fornece e-mail; respostas por e-mail são registradas manualmente.
- Revise os termos de cache/armazenamento do Places e a LGPD para o seu uso.
