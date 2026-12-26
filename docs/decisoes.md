# Decisões

Só o que é caro de desfazer. Cada uma: opções, escolha e motivo.

## 1. Onde a sessão mora

- Opções: `express-session` com loja no Sequelize (duas dependências); JWT no cookie com
  lista de revogados; tabela própria `sessions` com identificador aleatório.
- Escolha: tabela própria.
- Motivo: revoga apagando a linha, renova criando outra, e usa só `crypto` da biblioteca
  padrão. JWT com lista de revogados é guardar estado do mesmo jeito, com mais código.

## 2. O que fica no banco

- Opções: o identificador puro ou o SHA-256 dele.
- Escolha: o SHA-256.
- Motivo: quem ler a tabela não consegue se passar por ninguém. Custa uma linha.

## 3. Proteção contra CSRF

- Opções: `csurf` (abandonado); cookie duplo legível pelo front; conferência de `Origin`
  mais token derivado da sessão enviado em cabeçalho.
- Escolha: `Origin` mais `X-CSRF-Token = HMAC(SESSION_SECRET, identificador)`.
- Motivo: não guarda nada a mais, muda a cada login e funciona com front em outro domínio,
  onde o cookie duplo não é legível.

## 4. SameSite

- Opções: fixo em `lax`; fixo em `none`; configurável.
- Escolha: variável `COOKIE_SAMESITE`, padrão `lax`.
- Motivo: não se sabe onde o front vai ficar. Em outro domínio, `lax` quebra o login.

## 5. Limite de tentativas

- Opções: `express-rate-limit`; tabela no MySQL; contagem em memória.
- Escolha: contagem em memória, por IP e e-mail e por IP.
- Motivo: uma classe só, sem dependência nem migration. Teto conhecido: uma instância só e
  zera ao reiniciar. Passa para tabela ou Redis quando houver mais de uma instância.

## 6. Retorno do Google

- Opções: devolver JSON; gravar o cookie e redirecionar para o front.
- Escolha: gravar o cookie e redirecionar para `FRONTEND_URL`.
- Motivo: a volta do Google é navegação do navegador; não há quem leia JSON ali.

## 7. O que falta no cadastro de quem veio do Google

- Opções: guardar marcas na sessão; calcular do banco.
- Escolha: calcular (`pending` em `GET /auth/session`).
- Motivo: sem coluna nova e nunca fica desatualizado.

## 8. Lockfile

- Opções: continuar ignorando; versionar.
- Escolha: versionar `package-lock.json`.
- Motivo: sem ele não há `npm ci`, nem auditoria, nem build igual no CI.

## 9. Testes

- Opções: `supertest`; `fetch` do Node contra o app numa porta livre.
- Escolha: `fetch`.
- Motivo: já vem no Node. O apoio de teste guarda o cookie em poucas linhas.
- Banco: MySQL de serviço no GitHub Actions; local só com `.env.testing` apontando para um
  banco de nome terminado em `_test`.

## 10. Escopo de "terminar os módulos"

- Opções: só os cinco módulos com código; mais planos e assinaturas; mais agendamento.
- Escolha: os cinco módulos com código (auth, users, business, procedures, segments).
- Motivo: planos, assinaturas e agendamento não têm regra escrita em lugar nenhum.
  Inventar regra de cobrança ou de agenda não é terminar, é criar. Ficam em pendências.

## 11. Interfaces

- Regra do time: interface só com duas implementações. Regra do projeto: manter a estrutura
  do `createModulo.js`, que gera interface para controller, service e repository.
- Escolha: seguir o projeto dentro dos módulos; nada de interface para middleware e apoio.

## 12. Senha mínima

- O código testa 3 e a mensagem diz 6 (`ValidationsUser.ts:46`).
- Escolha: 6, o valor que o usuário já lê.

## 13. O plano não vai para o repositório público antes das correções

- `docs/plano.md` lista falhas exploráveis com arquivo e linha.
- Escolha: ficou só na pasta de trabalho até as correções entrarem na branch. Entrou na etapa 5.

## 14. Google já na sessão desde a etapa 1

- Opções: deixar o Google assinando JWT até a etapa 2; levar para a mesma sessão agora.
- Escolha: agora, pelo mesmo `createSession` do login.
- Motivo: o middleware não lê mais JWT, então aquele token não abriria nada. O primeiro
  acesso, que valia 1 dia, passa a valer os 5 dias dos demais logins do Google. Na etapa 2
  continuam `state` aleatório, redirecionamento, `pending` e tirar `jsonwebtoken` do pacote.

## 15. MySQL 8 sem TLS

- O `mysql2` atual recusa buscar a chave pública do servidor sem TLS.
- Escolha: liberar só com `DB_HOST` igual a `127.0.0.1` ou `localhost`.
- Motivo: na própria máquina não há rede no meio. Banco remoto precisa de TLS.

## 16. Sem `SESSION_SECRET` a API não sobe

- Motivo: falhar na subida é melhor do que falhar em cada login.

## 17. Tentativa conta na chegada

- Opções: contar a falha depois da resposta; contar na chegada e devolver se não foi 401.
- Escolha: na chegada.
- Motivo: contando depois, muitas senhas enviadas ao mesmo tempo passam todas antes da
  primeira falha ser registrada.

## 18. `google_state` sempre `SameSite=Lax`

- Motivo: a volta do Google vem de outro site. Com `strict` o cookie não iria e toda volta
  daria 403. Não segue `COOKIE_SAMESITE`.

## 19. Google sem as quatro variáveis responde 503

- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BASE_URL` e `FRONTEND_URL`. No
  `.env.EXAMPLE` as duas primeiras ficam vazias: um valor de mentira ligaria a rota e
  mandaria a pessoa para um erro do Google.
- `BASE_URL` é o endereço da API sem `/api/v1`.

## 20. `pending` também no corpo do login

- Motivo: é o mesmo objeto da sessão; o front não precisa de uma segunda chamada.

## 21. Admin sem comércio também recebe 404 ao editar e apagar

- Opções: admin mexe em dado de qualquer comércio; todos filtram pelo comércio da sessão.
- Escolha: todos filtram.
- Motivo: é o filtro pedido, sem exceção escondida. Se o admin precisar mexer em dado
  alheio, isso vira regra escrita com rota própria.

## 22. Preço e duração em texto passam na edição

- Motivo: a listagem devolve o preço como texto (`"50.00"`, DECIMAL do MySQL) e a edição já
  aceitava texto. Na criação continua só número, como era. Campo vazio na edição segue sem mudar nada.

## 23. Perfil sem comércio

- Admin e comércio incompleto recebem o mesmo formato dos demais, com `business: null`, no
  lugar da linha inteira do usuário (`photo` e `number_phone` deixam de vir nesse caso).

## 24. Celular segue opcional no cadastro

- Ausente passa, vazio dá 400, como já era. Campo de texto com outro tipo conta como vazio.

## 25. Campo enviado vazio nas rotas novas de edição

- Opções: ignorar, como a edição de procedimento faz; limpar o dado; recusar.
- Escolha: `PUT /users/me` e `PUT /business` respondem 400 para vazio ou `null`.
- Motivo: ignorar em silêncio faz o front achar que gravou, e limpar ninguém pediu. Hoje não
  há como apagar foto, documento ou endereço, só trocar.

## 26. Foto é sempre URL http ou https nas rotas novas

- Até 150 caracteres em procedimento e 255 em usuário e comércio, os tamanhos das colunas.
- Motivo: o valor vai parar num `src` do front; `javascript:` não pode passar.
- O cadastro antigo (`POST /users/...`) não valida a foto e não mudou.

## 27. Um comércio por usuário sem índice novo

- `POST /business` trava a linha do usuário (`SELECT ... FOR UPDATE`) antes de conferir.
- Motivo: `business.user_id` não é único no banco, e a etapa não podia ter migration. Dois
  pedidos ao mesmo tempo criam um só, com teste.

## 28. Admin não cria comércio por `POST /business`

- `authPermission` deixa o admin passar em tudo; esta rota confere `costumer` no controller,
  porque a regra é só para ele. Em `PUT /business` o admin sem comércio recebe 400.

## 29. Senha atual errada dá 400, não 401

- Motivo: a sessão continua válida; 401 faria o front mandar a pessoa para o login.

## 30. Falha do `uuid` dentro do Sequelize, aceita

- `npm audit --omit=dev` aponta `uuid` 8.3.2, trazido pelo `sequelize` 6.37.8 (GHSA-w5hq-g745-h8pq,
  moderada). Não há versão do Sequelize 6 corrigida; o `npm audit fix --force` voltaria para a 3.
- Opções: forçar outra versão do `uuid` com `overrides`; aceitar.
- Escolha: aceitar.
- Motivo: a falha está em `v3`, `v5` e `v6` quando recebem um buffer. O Sequelize só chama `v1()`
  e `v4()`, sem buffer. Trocar por baixo uma dependência do ORM arrisca mais do que protege.

## 31. Falhas das ferramentas de desenvolvimento, adiadas

- `npm audit` aponta mais 27 moderadas, todas de `glob` e `minimatch` dentro de jest, nodemon,
  sequelize-cli e typescript-eslint. `npm audit fix` não resolve nenhuma.
- Escolha: não forçar. Nenhuma vai para produção, e parte só some com o typescript-eslint 8.

## 32. O CI também sobe a API compilada

- Motivo: os testes carregam o TypeScript direto. Só `npm start` prova o `dist` e os seeders que o
  README manda usar.

## 33. O que vai para o log em produção

- Opções: o erro inteiro; nome, mensagem e pilha; o mesmo, com o código no lugar da mensagem
  quando o erro é do banco.
- Escolha: a última, em `logs/`, pelo `Logger`, com nível `ERROR`.
- Motivo: o erro do Sequelize carrega o SQL com os parâmetros, e a mensagem do MySQL repete o
  valor enviado. O código (`ER_DUP_ENTRY`) e a pilha bastam para achar a causa.

## 34. Limite na troca de senha

- Opções: por IP; por sessão; por usuário.
- Escolha: por usuário, com as mesmas 5 falhas em 15 minutos do login.
- Motivo: sessão roubada não pode testar senhas, e trocar de IP ou de sessão não zera a conta.
  Teto conhecido: quem tem a sessão também consegue bloquear a troca por 15 minutos.

## 35. E-mail de até 254 caracteres no login

- Motivo: é o maior endereço que cabe no padrão de e-mail. O valor vira chave na memória do
  limite de tentativas, então o maior é recusado com 400 antes de ser guardado.

## 36. TLS com o banco

- Opções: ligar sozinho quando `DB_HOST` é remoto; variável `DB_TLS`.
- Escolha: `DB_TLS`, desligada quando vazia. Ligada, confere a autoridade e o nome do servidor no
  certificado; `DB_TLS_VERIFY=false` deixa de conferir.
- Motivo: ligar sozinho mudaria quem já roda. O `mysql2` só confere o nome com `verifyIdentity`;
  sem ele, um certificado válido de qualquer outro servidor passaria.
- Autoridade própria do provedor entra por `NODE_EXTRA_CA_CERTS`, que é do Node; não há variável nossa.
- A opção está escrita em `database.ts` e em `sequelize.config.js`, como já era com
  `allowPublicKeyRetrieval`: o segundo é JavaScript e não vai para o `dist`. Um teste cobre os dois.

## 37. A página mostra uma sessão gravada, não prints

- Opções: prints de um cliente HTTP; exemplos escritos à mão; pedidos e respostas gravados.
- Escolha: gravados. `scripts/page-record.mjs` roda contra a API no GitHub Actions e reescreve os
  blocos `<!-- rec:nome -->` de `page/index.html`. O hash do identificador é lido da tabela `sessions`.
- Motivo: a API não tem tela, e exemplo escrito à mão envelhece sem ninguém notar. O workflow
  `page.yml` grava de novo em cada pull request que toca a API e falha se a resposta mudou.
- Quando falhar: baixe o artefato `page-recording`, confira e troque o `page/index.html`.
- O `sid` e o `csrfToken` da página são de uma sessão encerrada, num banco que não existe mais.

## 38. A página não copia os seis comandos de uma vez

- Opções: manter o botão, com healthcheck e `docker compose up -d --wait`; tirar o botão.
- Escolha: tirar, e avisar na linha do Docker para esperar o MySQL.
- Motivo: colados juntos, a migration roda antes de o MySQL aceitar conexão e o `SESSION_SECRET`
  fica com o valor de exemplo.

## 39. Dois pedidos para o mesmo horário

- Opções: índice único no início; checar e gravar sem trava; travar a linha do comércio.
- Escolha: toda mudança na agenda trava a linha do comércio (`SELECT ... FOR UPDATE`), relê o que está
  marcado e só então grava.
- Motivo: o MySQL não tem restrição de intervalo, e o índice único não vê dois atendimentos que se
  cruzam com inícios diferentes. Teto conhecido: as mudanças de um mesmo comércio andam em fila.

## 40. Uma agenda por comércio

- Opções: tabela de profissionais; a pessoa dona do comércio como o único profissional.
- Escolha: a segunda.
- Motivo: não existe profissional no banco, e só duas tabelas foram autorizadas. Atender duas pessoas
  ao mesmo tempo pede a tabela de profissionais e a trava por profissional.

## 41. Fuso tirado do estado do comércio

- Opções: coluna de fuso em `business`; fuso único; calcular pelo `state`.
- Escolha: calcular, com São Paulo quando não há estado.
- Motivo: sem coluna nova. Teto conhecido: Fernando de Noronha e o oeste do Amazonas ficam com o fuso
  do resto do estado. Trocar o estado muda a hora mostrada do que já está marcado, não o instante.

## 42. O dia do atendimento fica gravado

- `appointments.starts_on` guarda o dia no fuso do comércio, ao lado de `starts_at` em UTC.
- Motivo: a listagem do cliente mistura comércios de fusos diferentes, e filtrar por dia em UTC jogaria
  o atendimento da noite para o dia seguinte.

## 43. O agendamento guarda nome, preço e duração do momento

- Opções: ler do procedimento; copiar ao marcar.
- Escolha: copiar. `procedure_id` e `client_id` viram nulo se o registro for apagado.
- Motivo: `DELETE /procedures/delete/:id` e apagar categoria já existem; em cascata, levariam a agenda.

## 44. Só se marca o que a lista de horários mostra

- Escolha: `POST` e `PUT` recalculam os horários livres e exigem que o início esteja neles.
- Motivo: uma regra só para mostrar e para gravar. Passo fixo de 15 minutos, contado da abertura.

## 45. 409 na agenda

- Os outros módulos respondem 400 para recusa de regra. Aqui, horário tomado e estado que não permite a
  mudança respondem 409, com mensagem.
- Motivo: o front precisa separar dado malformado de horário que alguém acabou de marcar.

## 46. O comércio marca com o nome, sem procurar conta

- Opções: aceitar o e-mail ou o `id` de um cliente; aceitar só o nome.
- Escolha: só o nome.
- Motivo: procurar conta alheia revelaria quem tem cadastro. O agendamento não aparece para a pessoa
  se ela tiver conta.
