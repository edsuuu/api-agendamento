# Plano: sessão em cookie, módulos terminados e projeto testado

Branch `work/modules`, comparada com `origin/master/production`.
Decisões caras de desfazer estão em `docs/decisoes.md`.

**Situação: as cinco etapas estão feitas.** O texto abaixo é o plano como foi escrito antes do
código; onde a execução saiu diferente, vale `docs/decisoes.md`. O que falta está em
[Pendências](#pendências). Os números de linha se referem ao código de antes das correções.

## Objetivo

1. Trocar o JWT no corpo da resposta por sessão em cookie, guardada e revogável no servidor.
2. Corrigir os defeitos reais dos módulos que já existem e terminar o que ficou pela metade.
3. Deixar o projeto com lockfile, dependências sem falha conhecida, testes de integração
   contra MySQL de verdade no GitHub Actions e README com as rotas.

O projeto é só API. Não tem tela, então não há desenho de tela, design system nem
workflow de Playwright neste plano.

## Fluxo

A (chão: lockfile, boot, erro em JSON, teste contra banco, CI) → B (sessão em cookie de
ponta a ponta, o maior risco) → C (endurecer: CSRF, limite de tentativas, Google) →
D (corrigir defeitos dos módulos) → E (terminar os módulos) → F (README, auditoria, revisão).

A e B formam a etapa 1 porque o protótipo da sessão só prova alguma coisa com teste rodando.

Resultado esperado: `POST /api/v1/auth` devolve `Set-Cookie: sid=...; HttpOnly` e nenhum
token no corpo; `POST /api/v1/auth/logout` apaga a sessão no banco e o cookie antigo passa
a dar 401; o CI da branch fica verde com os testes batendo num MySQL de serviço.

## Defeitos achados

Lidos no código antes de qualquer execução. Corrigidos ao longo das cinco etapas; o
que sobrou está em [Pendências](#pendências).

### Autenticação e segurança

| # | Onde | Defeito |
|---|------|---------|
| S1 | `src/modules/auth/controllers/AuthController.ts:29` e `:67` | Token volta no corpo da resposta, inclusive no retorno do Google. |
| S2 | `src/middleware/AuthLoginRequired.ts:18` | JWT sem estado: não há como revogar. Sair não invalida nada. |
| S3 | `src/middleware/AuthLoginRequired.ts:35` | Devolve o objeto de erro do `jsonwebtoken` como mensagem. |
| S4 | `src/modules/auth/services/AuthService.ts:25` e `:40` | Mensagens diferentes para e-mail inexistente e senha errada: enumeração de contas. |
| S5 | `src/modules/auth/routes/authRoute.ts:33` | Login sem limite de tentativas. |
| S6 | `src/modules/auth/routes/authRoute.ts:22-26` | O `state` do OAuth carrega o tipo de conta e não um valor aleatório: sem proteção contra CSRF de login. |
| S7 | `src/config/authProviders/passport.ts:8-10` | Sem `GOOGLE_CLIENT_ID` a estratégia lança erro na criação e a API não sobe. As variáveis `GOOGLE_*` e `BASE_URL` nem estão no `.env.EXAMPLE`. A URL de retorno aponta para `/auth/google/callback`, mas a rota real é `/api/v1/auth/google/callback`. Não executado; lido do código. |
| S8 | `src/modules/auth/services/AuthService.ts:50` | `String(getIdBusiness)` vira o texto `"undefined"` para quem não tem comércio. |
| S9 | `src/app.ts:3` | `helmet` instalado e comentado. |
| S10 | `src/app.ts:34-41` | Sem tratamento de erro. `next(error)` e erro de CORS caem no padrão do Express: HTML com stack fora de produção. |
| S11 | `src/config/db/database.ts:29` | `logging: console.log` fixo: todo SQL vai para o log, também em produção. |
| S12 | `src/modules/business/services/BusinessService.ts:24` | Sem comércio (admin), devolve a linha inteira do usuário, com hash da senha e `api_key`. |
| S13 | `.env.EXAMPLE` | `TOKEN_SECRET` com valor preenchido em vez de texto de exemplo. |
| S14 | `src/database/seeders/20241027135321-create-users.js` | Cria administradores com senha fixa e conhecida. Rodar em produção abre a porta. |
| S15 | `.gitignore:3` | `package-lock.json` ignorado: instalação não reproduzível, `npm ci` e `npm audit` impossíveis. |

### Módulo procedures

| # | Onde | Defeito |
|---|------|---------|
| P1 | `controller/ProceduresController.ts:50-56` com `service/ProceduresService.ts:27-33` e `:44-50` | O controller passa `(duration, price)`, o service declara `(price, duration)` e repassa `(duration, price)`. **Preço e duração são gravados trocados.** |
| P2 | `controller/ProceduresController.ts:41-42` | `price.toString() !== Number(price).toFixed(2)` recusa `50` e `49.9`. Só passa número com exatamente duas casas que não terminam em zero. |
| P3 | `controller/ProceduresController.ts:79-96`, `:122-126`, `:197-201`, `:229` e os `where: { id }` dos dois repositórios | Editar e apagar procedimento ou categoria não confere o dono. Qualquer comércio mexe no dado de outro. |
| P4 | `controller/ProceduresController.ts:90-95` | `String(undefined)` grava o texto `"undefined"` em nome e descrição quando o campo não vem. |
| P5 | `service/ProceduresService.ts:104-105` | Sem nada para mudar, devolve `true` no lugar do procedimento. |
| P6 | `middleware/ProceduresMiddleware.ts:29` e `:77` | `name.length` com `name` ausente estoura `TypeError` e vira 500. |
| P7 | `router/ProceduresRouter.ts:46-58` | Rotas de edição sem validação nenhuma. |
| P8 | `service/ProceduresService.ts:152`, `:193-206`; `controller/ProceduresController.ts:159`, `:213`, `:237` | Mensagens de categoria falando em procedimento; criação de categoria responde 200. |
| P9 | `controller/ProceduresController.ts:39` | Admin passa na permissão sem ter comércio e cai em erro de chave estrangeira. |

### Módulos users, business e segments

| # | Onde | Defeito |
|---|------|---------|
| U1 | `src/modules/users/services/UserService.ts:82-121` | Cria usuário, comércio e vínculo sem transação. Falha no meio deixa usuário órfão e o e-mail preso. |
| U2 | `src/database/migrations/20241013011450-users.js:12` contra `entities/UserEntity.ts:16` | Coluna `name` com 20 caracteres, entidade com 128. Nome maior (comum no Google) falha no MySQL estrito. |
| U3 | `src/modules/users/middleware/ValidationsUser.ts:33-46` e `:94-120` | `campo.length` com campo ausente estoura e vira 500. Vazio só é barrado se for `''`. |
| U4 | `src/modules/users/middleware/ValidationsUser.ts:46` e `:120` | Testa `< 3` e avisa que o mínimo é 6. |
| U5 | `src/modules/users/services/UserService.ts:168` | `bcrypt.hashSync` com custo 12 trava o processo a cada cadastro. |
| U6 | `src/modules/segments/controller/SegmentsController.ts:56` | `String(undefined)`: `/segments/types` sem filtro devolve lista vazia. |
| U7 | `src/modules/segments/repositories/SegmentsRepository.ts:32-39` e `SegmentsTypesRepository.ts:50-57` | Não encontrado vira 500. |
| U8 | `src/middleware/AuthPermission.ts:12-17` | `includes` em texto compara pedaço de palavra. Funciona por acaso. |
| U9 | `src/config/logger/Logger.ts:24` e `:35` | A data do log é fixada na subida: depois da meia-noite continua gravando na pasta do dia anterior. |
| U10 | `docker-compose.yml:9` contra `.env.EXAMPLE:5` | Nome do banco diferente nos dois arquivos. |
| U11 | `README.md` | Vazio. |
| U12 | todo o `src` | 40 `console.log` de depuração, alguns imprimindo dados do usuário (`AuthController.ts:45-54`, `BusinessService.ts:35`). Código porco: sai. |

### Dependências

Executado: `npm install --package-lock-only --ignore-scripts` numa cópia do `package.json`
em pasta temporária e depois `npm audit`. Resultado: 31 falhas no total; **4 em produção**
(`npm audit --omit=dev`): `tar` (crítica) e `@mapbox/node-pre-gyp` (alta), as duas trazidas
pelo `bcrypt` 5; `uuid` (moderada), direta e também dentro do `sequelize`.
As outras 27 são de ferramenta de desenvolvimento (jest, eslint, nodemon, sequelize-cli).

- `bcrypt` 6.0.0 não usa mais `node-pre-gyp`: resolve `tar`.
- `uuid` direto: sai. `crypto.randomUUID()` da biblioteca padrão faz o mesmo.
- `uuid` dentro do `sequelize` 6.37.8: sem correção publicada. A falha é em `v3/v5/v6` com
  buffer; o Sequelize usa `v1/v4`. Fica registrada como aceita.
- `jsonwebtoken` e `@types/jsonwebtoken` saem junto com o JWT. `@types/sequelize` (v4) está
  errado para o Sequelize 6 e sai.

### Módulos pela metade

- **auth**: o primeiro acesso pelo Google marca no token que falta senha, telefone e nome do
  comércio (`AuthService.ts:102-150`), mas não existe rota para completar nada disso.
- **users**: só cria. Falta alterar os próprios dados e a senha.
- **business**: só lê o perfil. Falta criar (para quem veio do Google) e alterar.
- **segments**: só lê. `createSegment` e `createSegmentType` existem nos repositórios sem rota.
- **procedures**: a coluna `photo` nunca é gravada; a categoria é aceita sem conferir o
  comércio; não há busca de um procedimento.

## Desenho da sessão

- Tabela `sessions`: guarda o SHA-256 do identificador, o usuário e a validade. O
  identificador são 32 bytes aleatórios; só o cliente o tem inteiro.
- Cookie `sid`: `HttpOnly`, `Path=/`, `Secure` em produção, `SameSite` vindo de
  `COOKIE_SAMESITE` (padrão `lax`; `none` obriga `Secure`).
- Validade: 4 horas (`SESSION_TTL_HOURS`) ou 5 dias com `stay_connected`, a regra que o
  JWT já tinha.
- Entrar sempre cria identificador novo. Se a requisição chegou com um cookie de sessão
  válido, a sessão antiga é apagada.
- Sair apaga a linha e limpa o cookie. Trocar a senha apaga as outras sessões do usuário.
- A cada requisição o middleware busca sessão e usuário no banco e monta o mesmo
  `res.locals.user = { id, businessId, permission }` de hoje. Os controllers não mudam.
- CSRF: em método que altera dado, `Origin` presente e fora da lista de CORS dá 403; rota
  autenticada exige `X-CSRF-Token` igual a `HMAC-SHA256(SESSION_SECRET, identificador)`. O
  valor vem no corpo do login e de `GET /auth/session`. Ele não autentica ninguém.
- Limite de tentativas: 5 falhas por IP e e-mail e 20 por IP a cada 15 minutos, em memória.

## Cenários que o pedido não citou

- Front em outro domínio: `SameSite=Lax` não manda o cookie em `fetch` entre sites. Por isso
  `COOKIE_SAMESITE` existe. Com `none`, a defesa é o token de CSRF mais a conferência de origem.
- API atrás de proxy: sem `trust proxy` o limite de tentativas enxerga um IP só. Variável
  `TRUST_PROXY`.
- Duas instâncias da API: o limite em memória não é compartilhado. Marcado com `ponytail:`.
- Sessão vencida: apagada no próximo login do mesmo usuário. Sem job de limpeza.
- Token JWT emitido antes da troca: para de valer no deploy. Todo mundo entra de novo.
- Conta criada pelo Google não tem senha: login por senha tem de falhar igual a senha errada.
- Usuário apagado com sessão aberta: a chave estrangeira em cascata derruba a sessão.
- Teste apontado para o banco errado: o apoio de teste se recusa a limpar tabela se o nome
  do banco não terminar em `_test`.

## Migrations novas

1. `create-sessions`: tabela `sessions` (`id` UUID, `token_hash` CHAR(64) único, `user_id`
   UUID com chave para `users` em cascata, `expires_at`, `created_at`, `updated_at`). Etapa 1.
2. `widen-users-name`: `users.name` de 20 para 128 caracteres, o tamanho que a entidade já
   declara. Só alarga, não perde dado. Etapa 3.

Nenhuma outra.

## Etapas

### Etapa 1: chão de testes e sessão em cookie de ponta a ponta

Ataca o maior risco: provar que login por cookie, rota protegida e saída funcionam contra
MySQL de verdade, no CI.

Arquivos:

- `.gitignore`: tirar `package-lock.json`; incluir `.env.testing`. Gerar e versionar o lockfile.
- `package.json`: `bcrypt` 6, tirar `uuid`, `@types/uuid` e `@types/sequelize`, incluir
  `cookie-parser` e `@types/cookie-parser`; `test` vira `jest --runInBand`.
- Trocar `uuid` por `randomUUID` de `crypto` em `AuthService.ts`, `UserService.ts` e nos seeders.
- `src/config/authProviders/passport.ts` e `auth/routes/authRoute.ts`: só registrar o Google
  se `GOOGLE_CLIENT_ID` existir; sem ele as rotas do Google respondem 503 (S7).
- `src/app.ts`: `helmet`, `cookie-parser`, `trust proxy`, 404 e erro em JSON no fim (S9, S10).
- `src/config/db/database.ts`: SQL no log só em desenvolvimento (S11).
- `src/database/migrations/<data>-create-sessions.js`.
- `src/modules/auth/`: `entities/SessionEntity.ts`, `repository/SessionRepository.ts`,
  `interfaces/ISessionRepository.ts`; `AuthService` cria e apaga sessão; `AuthController`
  ganha `session` e `logout` e para de devolver token.
- `src/middleware/AuthLoginRequired.ts`: lê o cookie, busca a sessão, monta `res.locals.user`.
- `.env.EXAMPLE`: sai `TOKEN_SECRET` e `TOKEN_EXPIRATION` (S13); entram `SESSION_SECRET`
  (texto de exemplo), `SESSION_TTL_HOURS`, `COOKIE_SAMESITE`, `TRUST_PROXY`.
- `src/tests/support/TestApp.ts`: sobe o app em porta livre, usa `fetch` e guarda o cookie;
  limpa tabelas só em banco `_test`. `src/tests/auth.test.ts`. `jest.config.js` carrega
  `.env.testing`. `tsconfig.json` exclui `src/tests` do build.
- `.github/workflows/ci.yml`: serviço MySQL com senha derivada do número da execução,
  `npm ci`, `npm run build`, `npm run migration-all`, `npm test`.

Comportamento:

- `POST /api/v1/auth` certo: 200, `Set-Cookie: sid` com `HttpOnly`, corpo com `user` e
  `csrfToken`, sem `token`.
- `GET /api/v1/auth/session`: 200 com o usuário; sem cookie, 401.
- `POST /api/v1/auth/logout`: 200; o mesmo cookie depois dá 401.

Prova:

- `npm run build` sem erro.
- Push da branch e `gh run watch <id> -R edsuuu/api-agendamento -i 30` verde.
- `auth.test.ts` cobre: cookie com as marcas certas, corpo sem token, linha em `sessions`
  com hash diferente do cookie, novo login troca o identificador e mata o antigo, logout
  apaga a linha, sessão vencida dá 401, API sobe sem variáveis do Google.

### Etapa 2: endurecer a autenticação e levar o Google para a sessão

Arquivos:

- `src/middleware/CsrfProtection.ts`: conferência de `Origin` em POST, PUT, PATCH e DELETE.
  `AuthLoginRequired.ts` passa a exigir `X-CSRF-Token` nesses métodos.
- `src/middleware/LoginRateLimiter.ts`: contagem em memória com comentário `ponytail:`.
- `auth/services/AuthService.ts`: uma mensagem só, "E-mail ou senha inválidos", comparando
  contra um hash fixo quando o e-mail não existe (S4); `businessId` nulo de verdade (S8);
  o fluxo do Google devolve o usuário e quem cria a sessão é o mesmo caminho do login.
- `auth/routes/authRoute.ts` e `AuthController.ts`: `state` aleatório guardado em cookie
  `HttpOnly` de 10 minutos junto do tipo de conta, conferido na volta (S6); a volta grava o
  cookie de sessão e redireciona para `FRONTEND_URL`; nada de token em JSON (S1). URL de
  retorno corrigida para `/api/v1/auth/google/callback` (S7).
- `GET /auth/session` passa a devolver `pending: { password, phone, business }`, calculado
  do banco. Substitui as marcas que iam dentro do JWT.
- `package.json`: saem `jsonwebtoken` e `@types/jsonwebtoken`.
- `.env.EXAMPLE`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BASE_URL`, `FRONTEND_URL`.
- `src/tests/auth.test.ts` cresce.

Comportamento:

- POST autenticado sem `X-CSRF-Token` ou com valor errado: 403. `Origin` fora da lista: 403.
- Sexta tentativa errada para o mesmo IP e e-mail em 15 minutos: 429 com `Retry-After`.
- E-mail inexistente e senha errada respondem igual, 401.

Prova:

- Testes novos para cada linha acima, mais: login certo zera a contagem do e-mail; conta
  sem senha não entra por senha.
- `grep -rn "jsonwebtoken\|TOKEN_SECRET" src package.json` sem resultado.
- CI verde.
- Não testado por máquina: a ida e volta real com o Google (precisa de credencial do dono).
  O teste cobre só a recusa de `state` errado e o 503 sem configuração.

### Etapa 3: corrigir os defeitos dos módulos existentes

Sem mudar regra de negócio. Teste primeiro: cada defeito ganha um teste que falha antes.

Arquivos:

- `procedures/controller/ProceduresController.ts`, `service/ProceduresService.ts`,
  `repository/ProceduresRepository.ts`, `repository/ProcedureCatergoryRepository.ts` e as
  interfaces: ordem dos argumentos (P1); preço aceito com até duas casas (P2); toda
  alteração e exclusão filtra por `business_id` da sessão e responde 404 para dado de outro
  comércio (P3); campo ausente fica ausente (P4); devolve o procedimento (P5); sem comércio,
  400 "Usuário não possui comércio" (P9); mensagens e 201 (P8).
- `procedures/middleware/ProceduresMiddleware.ts` e `router/ProceduresRouter.ts`: campo
  ausente dá 400; edição validada (P6, P7).
- `users/middleware/ValidationsUser.ts`: campo ausente dá 400; mínimo de senha 6, o valor
  que a mensagem já anuncia (U3, U4).
- `users/services/UserService.ts`: transação em `createUserBusiness`, com os repositórios
  recebendo a transação; `bcrypt.hash` assíncrono (U1, U5).
- `src/database/migrations/<data>-widen-users-name.js` (U2).
- `business/services/BusinessService.ts`: nunca devolver `password` nem `api_key` (S12).
- `segments/controller/SegmentsController.ts` e repositórios: sem filtro lista tudo; não
  encontrado dá 404 (U6, U7).
- `middleware/AuthPermission.ts`: comparação por igualdade (U8).
- `config/logger/Logger.ts`: data lida na hora de gravar (U9).
- `docker-compose.yml`: mesmo nome de banco do `.env.EXAMPLE` (U10).
- `database/seeders/20241027135321-create-users.js`: recusa rodar com `NODE_ENV=production` (S14).
- Tirar os `console.log` de depuração (U12). Erro continua indo para o `Logger`.
- `src/tests/modules.test.ts`.

Prova:

- Teste: criar procedimento com `price: 50, duration: 30` e ler de volta `price` 50 e
  `duration` 30.
- Teste: comércio A tenta editar e apagar procedimento e categoria do comércio B e recebe
  404; o dado de B continua igual.
- Teste: `PUT` só com `price` não muda `name`.
- Teste: cadastro de comércio com `segment_type_id` inexistente não deixa usuário criado.
- Teste: perfil de admin não traz `password` nem `api_key`.
- Teste: corpo vazio nas rotas de criação dá 400 em JSON, nunca 500.
- `grep -rn "console.log" src` só em `Logger.ts`, `app.ts` e `ConsoleDevelopment.ts`.
- CI verde.

### Etapa 4: terminar os módulos

Rotas novas, todas com sessão e token de CSRF. Caminhos antigos não mudam.

| Rota | Quem | O que faz |
|------|------|-----------|
| `PUT /api/v1/users/me` | logado | Altera `name`, `number_phone`, `photo`. |
| `PUT /api/v1/users/me/password` | logado | Troca a senha. Pede a atual se a conta tiver uma. Apaga as outras sessões. |
| `POST /api/v1/business` | `costumer` sem comércio | Cria o comércio com `name` e `segment_type_id`, em transação. Fecha o cadastro de quem veio do Google. |
| `PUT /api/v1/business` | dono | Altera `name`, `documents`, `address`, `city`, `state`, `zip`, `photo`, nos formatos e tamanhos que a entidade e a migration já definem. |
| `POST /api/v1/segments` | admin | Cria segmento (usa o `createSegment` que já existe). |
| `POST /api/v1/segments/types` | admin | Cria tipo de segmento (usa o `createSegmentType` que já existe). |
| `GET /api/v1/procedures/id/:id` | público | Um procedimento. |

Também: `photo` (URL de até 150 caracteres) aceito ao criar e editar procedimento;
`procedures_categories_id` só é aceito se a categoria for do mesmo comércio.

Arquivos: controller, service, repository, interfaces, middleware e router de `users`,
`business`, `segments` e `procedures`, no formato que o `createModulo.js` gera. Nenhum
módulo novo e nenhuma migration nova. `src/tests/modules.test.ts` cresce.

Prova:

- Teste do caminho do Google sem Google: usuário `costumer` sem senha e sem comércio
  inserido direto no banco, sessão criada, `pending` tudo verdadeiro; depois de
  `PUT /users/me`, `PUT /users/me/password` e `POST /business`, `pending` tudo falso e
  `businessId` preenchido na mesma sessão.
- Teste: troca de senha com a atual errada dá 400; depois da troca, a segunda sessão do
  mesmo usuário dá 401 e a senha nova entra.
- Teste: `POST /business` duas vezes dá 400 na segunda.
- Teste: `client` em `POST /segments` recebe 403; admin recebe 201.
- Teste: categoria de outro comércio no procedimento dá 400.
- CI verde.

### Etapa 5: fechamento

Não há tela neste projeto, então a revisão de telas não se aplica.

Arquivos:

- `README.md`: o que é, como subir (Docker, `.env`, migrations, seeds), como rodar os testes
  com `.env.testing`, como a sessão funciona para quem escreve o front (`credentials:
  'include'`, `X-CSRF-Token`, `pending`), tabela de todas as rotas com método, caminho,
  quem pode, corpo e respostas, variáveis de ambiente.
- `docs/decisoes.md`: conferir com o que foi feito de verdade.
- `src/docs/annotations.txt`: riscar o que foi entregue.
- `package.json` e lockfile: o que `npm audit` ainda apontar com correção sem quebra.

Prova:

- `npm audit --omit=dev` mostrando só o `uuid` interno do Sequelize, com a saída citada.
- `npm run build` e `npx eslint src --ext .ts` sem erro.
- CI verde no último commit, com o número da execução.
- Cada rota do README conferida contra `src/routers/index.ts` e os routers dos módulos.
- `git diff origin/master/production...HEAD` relido atrás de segredo, e-mail, nome completo
  e caminho de máquina.
- `git remote -v` e `git branch --show-current` antes do push; só `work/modules`, sem force.

## Pendências

### Antes de publicar

- Definir `SESSION_SECRET` (sem ela a API não sobe), `NODE_ENV=production`, `COOKIE_SAMESITE` e,
  atrás de proxy, `TRUST_PROXY`.
- Rodar as duas migrations novas: `create-sessions` e `widen-users-name`. Desfazer a segunda falha
  se já houver nome com mais de 20 caracteres.
- Testar a conexão com o banco de produção. Se ele fica em outra máquina, com `DB_TLS=true`
  (decisão 36).
- Ajustar o front: `credentials: 'include'`, `X-CSRF-Token`, nada de token no corpo, 201 ao criar
  categoria e 404 para dado inexistente ou de outro comércio. Todos entram de novo.
- Para ligar o Google: as quatro variáveis e o endereço de retorno autorizado no console. A ida e
  volta real não foi testada; os testes simulam a resposta do Google.
- Conferir se as contas de exemplo existem em produção e, se existirem, apagar ou trocar a senha.

### Para o dono decidir

- Planos e assinaturas têm tabela e nenhuma regra escrita (preço, validade, teste grátis).
  Não foram inventados.
- Agenda: não há profissionais, só uma agenda por comércio (decisão 40), nem limite de quantos
  horários um cliente pode ter marcados.
- O login com Google entra em conta existente só pelo e-mail, sem conferir `email_verified`.
  Recomendado: exigir e-mail verificado.
- O admin não edita nem apaga procedimento e categoria de comércio alheio (decisão 21).
- Não dá para apagar foto, documento, endereço ou celular, só trocar (decisão 25).
- Apagar categoria apaga os procedimentos dela (`onDelete: CASCADE` numa coluna que aceita nulo).
  Parece engano, mas é regra de dado.
- Apagar a própria conta e o comércio, alterar e apagar segmentos: sem regra para os vínculos.
- O cadastro responde "Email já existe", o que revela quem tem conta.

### Técnicas

- `business.user_id` não é único no banco. `POST /business` trava o usuário e cobre a API, mas um
  índice único seria a garantia; a migration falha se já houver duplicata.
- Os limites de login e de troca de senha ficam em memória: valem para uma instância e zeram ao
  reiniciar.
- O nome repetido de procedimento e categoria é conferido pela API, sem índice único no banco: dois
  pedidos ao mesmo tempo ainda podem repetir.
- As rotas de cadastro aceitam qualquer texto em `photo`.
- CPF e CNPJ são conferidos pelo formato, não pelo dígito verificador.
- A coluna `api_key` é gerada e nunca usada.
- Falhas moderadas do `uuid` no Sequelize e das ferramentas de desenvolvimento (decisões 30 e 31).

## Checklist

- [x] Lockfile versionado e `npm ci` funcionando no CI
- [x] API sobe sem variáveis do Google
- [x] Migration `create-sessions`
- [x] Login grava cookie `HttpOnly` e não devolve token
- [x] Logout apaga a sessão no banco
- [x] Novo login troca o identificador
- [x] CSRF: origem e `X-CSRF-Token`
- [x] Limite de tentativas com 429, no login e na troca de senha
- [x] Google grava sessão e redireciona; `state` aleatório
- [x] `jsonwebtoken` e `uuid` fora do `package.json`
- [x] Preço e duração gravados no lugar certo
- [x] Dono conferido em toda alteração de procedimento e categoria
- [x] Cadastro de comércio em transação
- [x] Migration `widen-users-name`
- [x] Perfil sem hash de senha
- [x] Rotas novas de users, business, segments e procedures
- [x] README com todas as rotas
- [x] `npm audit --omit=dev` conferido
- [x] CI verde no último commit
