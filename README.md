# API de agendamento

API para comércios que atendem com hora marcada: contas de cliente e de comércio, segmentos,
categorias e procedimentos com preço, duração e foto. A agenda em si, os planos e as
assinaturas ainda não existem na API.

Feita com TypeScript, Express, Sequelize e MySQL. A entrada é por sessão em cookie.

Uma sessão gravada, do cadastro à saída, está em https://edsuuu.github.io/api-agendamento/.

## Como subir

Precisa de Node (os testes rodam no 24) e de Docker para o MySQL.

```sh
npm ci
cp .env.EXAMPLE .env       # troque o SESSION_SECRET: openssl rand -hex 32
docker compose up -d       # MySQL na porta 3306; espere ele aceitar conexão antes de seguir
npm run migration-all
npm run seed-all           # opcional: dados de exemplo, uma vez só
npm run dev
```

A API responde em `http://localhost:3001/api/v1`.

O MySQL só cria o banco na primeira subida. Quem já tinha o volume `~/saas_mysql` com o nome
antigo precisa criar o `saas_agendamento` à mão.

O `seed-all` cadastra segmentos, comércios e contas de exemplo. **As contas têm senha conhecida,
escrita em `src/database/seeders/`; por isso o seeder de usuários se recusa a rodar com
`NODE_ENV=production`.**

Para rodar compilado: `npm run build` e `npm start`.

Módulo novo nasce com `npm run modulo-create`, na mesma estrutura dos que já existem em
`src/modules`. Outros comandos de migration e seed estão em `src/docs/commands.md`.

## Testes

São testes de integração contra um MySQL de verdade. Eles **apagam os dados** do banco que
usam, então só rodam em banco com nome terminado em `_test`.

1. Crie o banco:
   `docker exec saas__mysql mysql -uroot -proot -e "CREATE DATABASE saas_agendamento_test"`
2. Copie o `.env` para `.env.testing` e troque `DB_DATABASENAME` para `saas_agendamento_test`.
3. Crie as tabelas: `DB_DATABASENAME=saas_agendamento_test npm run migration-all`
4. Rode: `npm test`

No GitHub, `.github/workflows/ci.yml` faz tudo isso a cada envio para a `master/production` ou uma
branch `work/**` e em cada pull request.

## Sessão, para quem escreve o front

O login grava um cookie `sid` que o JavaScript não lê (`HttpOnly`). Não há token no corpo nem
cabeçalho `Authorization`.

- **Toda chamada** leva `credentials: 'include'`, e o endereço do front precisa estar em
  `WHITELIST1`, `WHITELIST2` ou `WHITELIST3`.
- **Todo POST, PUT, PATCH e DELETE com sessão** leva o cabeçalho `X-CSRF-Token` com o
  `csrfToken` que vem no login e em `GET /auth/session`. Ele muda a cada login.
- **Ao abrir a página**, chame `GET /auth/session`: 200 traz a pessoa, 401 manda para o login.
- **Validade:** `SESSION_TTL_HOURS` (4 horas por padrão), ou 5 dias com `stay_connected` e na
  entrada pelo Google.
- **Sair** apaga a sessão no servidor. **Trocar a senha** derruba as outras sessões da pessoa.

```js
const api = 'http://localhost:3001/api/v1';

const login = await fetch(`${api}/auth`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, stay_connected: false }),
});
const { resource } = await login.json();

await fetch(`${api}/users/me`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': resource.csrfToken },
    body: JSON.stringify({ name: 'Nome novo' }),
});
```

O `resource` do login e de `GET /auth/session`:

```json
{
    "user": { "id": "…", "name": "…", "permission": "costumer", "businessId": null },
    "pending": { "password": true, "phone": true, "business": true },
    "csrfToken": "…"
}
```

`pending` diz o que falta no cadastro, o que é comum em quem entrou pelo Google. Cada item tem a
rota que o resolve:

| `pending`  | Rota que completa        |
| ---------- | ------------------------ |
| `password` | `PUT /users/me/password` |
| `phone`    | `PUT /users/me`          |
| `business` | `POST /business`         |

**Login bloqueado (429).** São 5 senhas erradas para o mesmo IP e e-mail, ou 20 para o mesmo IP,
em 15 minutos. O cabeçalho `Retry-After` traz os segundos de espera, e o front consegue lê-lo. A
contagem fica na memória: vale para uma instância e zera quando a API reinicia.

**Troca de senha bloqueada (429).** São 5 senhas atuais erradas para a mesma pessoa em 15 minutos,
de qualquer IP ou sessão, com o mesmo `Retry-After`. Acertar zera a contagem.

**Google.** Não é `fetch`: leve a pessoa para `/api/v1/auth/google?accountType=client` (ou
`business`). Na volta, a API grava o cookie e redireciona para `FRONTEND_URL`, com `?erro=google`
se algo falhar. O tipo de conta só vale para quem ainda não tem cadastro.

## Rotas

Todos os caminhos começam com `/api/v1`. O corpo é JSON, e `?` marca campo opcional.

Resposta certa: `{ "status", "message", "resource" }`. Erro: `{ "status", "message" }`. Erro de
validação (400): `{ "errors": [{ "message", "campo" }] }`.

Quem pode:

- **todos**: sem sessão.
- **logado**: qualquer sessão.
- **comércio**: conta com permissão `costumer`. O admin passa pela permissão, mas só mexe em dado
  do próprio comércio.
- **admin**: conta com permissão `admin`.

Além do que cada tabela lista, valem para todas: 400 para JSON malformado, 401 sem sessão, 403
sem permissão, com `Origin` fora da lista ou sem `X-CSRF-Token` válido, 404 para rota que não
existe e 500 para erro inesperado.

### Entrada

| Método | Caminho                 | Quem   | Envia                                  | Responde                                                                                                                             |
| ------ | ----------------------- | ------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/`                     | todos  |                                        | 200 com um texto fixo, para saber se a API está no ar                                                                                |
| POST   | `/auth`                 | todos  | `email`, `password`, `stay_connected?` | 200 com a sessão e o cookie; 400 sem e-mail ou senha, ou e-mail com mais de 254 caracteres; 401 dados errados; 429 tentativas demais |
| GET    | `/auth/session`         | logado |                                        | 200 com a sessão                                                                                                                     |
| POST   | `/auth/logout`          | logado |                                        | 200, apaga a sessão e o cookie                                                                                                       |
| GET    | `/auth/google`          | todos  | na URL: `accountType?`                 | 302 para o Google; 503 sem configuração                                                                                              |
| GET    | `/auth/google/callback` | todos  | quem chama é o Google                  | 302 para `FRONTEND_URL`; 403 se o pedido expirou ou não saiu deste navegador; 503 sem configuração                                   |

### Usuários

| Método | Caminho              | Quem   | Envia                                                                                      | Responde                                                             |
| ------ | -------------------- | ------ | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| POST   | `/users/client`      | todos  | `name`, `email`, `password`, `number_phone?`, `photo?`                                     | 201 com `id`, `name`, `email`, `permission`; 400                     |
| POST   | `/users/business`    | todos  | `name`, `email`, `password`, `name_business`, `segment_type_id`, `number_phone?`, `photo?` | 201 com `id`, `name`, `email`, `permission`; 400                     |
| POST   | `/users/admin`       | admin  | `name`, `email`, `password`, `number_phone?`, `photo?`                                     | 201 com `id`, `name`, `email`, `permission`; 400                     |
| PUT    | `/users/me`          | logado | `name?`, `number_phone?`, `photo?`                                                         | 200 com `id`, `name`, `number_phone`, `photo`; 400                   |
| PUT    | `/users/me/password` | logado | `new_password`, `current_password` (dispensada se a conta não tem senha)                   | 200; 400 com senha atual errada ou nova curta; 429 tentativas demais |

Nome tem de 3 a 128 caracteres, `name_business` no mínimo 3, senha no mínimo 6, e o celular é
brasileiro, de até 15 caracteres. O cadastro não abre sessão: depois dele, faça o login.
`segment_type_id` é o `id` de um item de `GET /segments/types`.

### Comércio

| Método | Caminho             | Quem                         | Envia                                                                  | Responde                                                                                              |
| ------ | ------------------- | ---------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| GET    | `/business/profile` | comércio e admin             |                                                                        | 200 com `id`, `name`, `email`, `permission` e `business` (`null` para quem não tem); 400 para cliente |
| POST   | `/business`         | comércio (o admin não passa) | `name`, `segment_type_id`                                              | 201 com `id` e `name`; 400 se já tem comércio ou se o segmento não existe                             |
| PUT    | `/business`         | comércio                     | `name?`, `documents?`, `address?`, `city?`, `state?`, `zip?`, `photo?` | 200 com o comércio; 400 com formato errado, documento já cadastrado ou conta sem comércio             |

`documents` é CPF ou CNPJ com pontuação, `zip` é `00000-000`, `state` tem 2 letras e `address` vai
até 60 caracteres.

Em `PUT /users/me` e `PUT /business`, só muda o que for enviado. Campo vazio ou `null` dá 400: dá
para trocar um dado, não para apagar.

### Segmentos

| Método | Caminho                  | Quem  | Envia                         | Responde                                              |
| ------ | ------------------------ | ----- | ----------------------------- | ----------------------------------------------------- |
| GET    | `/segments`              | todos |                               | 200 com a lista                                       |
| GET    | `/segments/id/:id`       | todos |                               | 200; 404                                              |
| GET    | `/segments/types`        | todos | na URL: `segment_id?`         | 200 com a lista, inteira ou só a do segmento          |
| GET    | `/segments/types/id/:id` | todos |                               | 200; 404                                              |
| POST   | `/segments`              | admin | `name` (até 20 caracteres)    | 201; 400 com nome repetido                            |
| POST   | `/segments/types`        | admin | `name` (até 40), `segment_id` | 201; 400 com nome repetido ou segmento que não existe |

### Procedimentos e categorias

`:business` é o `id` do comércio. Ao editar ou apagar, dado de outro comércio responde 404, como
se não existisse.

| Método | Caminho                           | Quem     | Envia                                                                             | Responde                                                                      |
| ------ | --------------------------------- | -------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| GET    | `/procedures/:business`           | todos    |                                                                                   | 200 com os procedimentos do comércio                                          |
| GET    | `/procedures/id/:id`              | todos    |                                                                                   | 200; 404                                                                      |
| GET    | `/procedures/category/:business`  | todos    |                                                                                   | 200 com as categorias do comércio                                             |
| POST   | `/procedures/create`              | comércio | `name`, `description`, `duration`, `price`, `photo?`, `procedures_categories_id?` | 201; 400 com nome repetido, categoria de outro comércio ou conta sem comércio |
| PUT    | `/procedures/edit/:id`            | comércio | qualquer campo da criação                                                         | 200; 400 com nome repetido ou categoria de outro comércio; 404                |
| DELETE | `/procedures/delete/:id`          | comércio |                                                                                   | 200; 404                                                                      |
| POST   | `/procedures/create/category`     | comércio | `name`                                                                            | 201; 400 com nome repetido ou conta sem comércio                              |
| PUT    | `/procedures/category/edit/:id`   | comércio | `name`                                                                            | 200; 400 com nome repetido; 404                                               |
| DELETE | `/procedures/delete/category/:id` | comércio |                                                                                   | 200; 404. **Apaga também os procedimentos da categoria**                      |

O nome do procedimento tem de 3 a 100 caracteres, o da categoria de 3 a 50, e `duration` é maior
que zero. `price` vai com até 2 casas decimais e volta como texto (`"50.00"`). Na criação, `price`
e `duration` são números; na edição também podem ser texto, e campo vazio não muda nada.

`photo` é uma URL http ou https, com até 150 caracteres em procedimento e 255 em usuário e
comércio. As rotas de cadastro (`POST /users/...`) não conferem esse formato.

## Variáveis de ambiente

| Variável                                                          | Obrigatória      | Para que serve                                                                                                                 |
| ----------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`                                                            | não (3000)       | Porta da API. O `.env.EXAMPLE` usa 3001                                                                                        |
| `NODE_ENV`                                                        | sim em produção  | `production` liga o `Secure` do cookie, barra os usuários de exemplo e grava os erros em `logs/`; `development` mostra o SQL   |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASENAME` | sim              | Acesso ao MySQL                                                                                                                |
| `DB_TLS`                                                          | não              | `true` liga o TLS com o MySQL. Sem ela a conexão não é cifrada                                                                 |
| `DB_TLS_VERIFY`                                                   | não              | `false` deixa de conferir o certificado do banco. Só para teste                                                                |
| `WHITELIST1`, `WHITELIST2`, `WHITELIST3`                          | ao menos uma     | Endereços de front que podem chamar a API                                                                                      |
| `SESSION_SECRET`                                                  | sim              | Assina o `csrfToken`. Sem ela a API não sobe                                                                                   |
| `SESSION_TTL_HOURS`                                               | não (4)          | Horas até a sessão vencer                                                                                                      |
| `COOKIE_SAMESITE`                                                 | não (`lax`)      | `none` quando o front está em outro site; exige HTTPS                                                                          |
| `TRUST_PROXY`                                                     | atrás de proxy   | Quantos proxies há na frente, ou os endereços deles. Sem ela, todos parecem o mesmo IP e o limite de login bloqueia todo mundo |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                        | só para o Google | Credenciais do Google                                                                                                          |
| `BASE_URL`                                                        | só para o Google | Endereço da API, sem `/api/v1`. Autorize `BASE_URL/api/v1/auth/google/callback` no console do Google                           |
| `FRONTEND_URL`                                                    | só para o Google | Página do front que recebe a pessoa na volta                                                                                   |

## Antes de publicar

1. Definir `NODE_ENV=production`, `SESSION_SECRET`, `COOKIE_SAMESITE` e, atrás de proxy, `TRUST_PROXY`.
2. Com banco em outra máquina, definir `DB_TLS=true` antes das migrations: a API e as migrations
   usam a mesma opção. Sem TLS, a autenticação padrão do MySQL 8 só é aceita em `127.0.0.1` e
   `localhost`. `DB_HOST` precisa ser o nome que está no certificado, não o IP. Se o provedor usa
   autoridade própria, baixe o certificado dela e suba o Node com
   `NODE_EXTRA_CA_CERTS=/caminho/ca.pem` no ambiente do processo; no `.env` ela não tem efeito.
3. Rodar `npm run migration-all`.

O motivo das escolhas está em `docs/decisoes.md`; o que ficou de fora, no fim de `docs/plano.md`.
