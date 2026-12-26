import bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import fs from 'fs';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { DatabaseError } from 'sequelize';

import { configurePassport } from '../config/authProviders/passport';
import { LoginRateLimiter } from '../middleware/LoginRateLimiter';
import { SessionEntity } from '../modules/auth/entities/SessionEntity';
import { BusinessEntity } from '../modules/business/entities/BusinessEntity';
import { UserEntity } from '../modules/users/entities/UserEntity';
import { Permissions } from '../modules/users/interfaces/EnumPermissions';

import { TestApp } from './support/TestApp';

const HOUR = 60 * 60;

const testApp = new TestApp();

beforeAll(() => testApp.start());
beforeEach(() => testApp.clean());
afterEach(() => jest.restoreAllMocks());
afterAll(() => testApp.stop());

describe('sessão em cookie', () => {
    it('entra gravando o cookie e sem devolver token no corpo', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const response = await testApp.login(user);

        expect(response.status).toBe(200);
        expect(response.setCookie).toMatch(/^sid=[\w-]{43};/);
        expect(response.setCookie).toContain('HttpOnly');
        expect(response.setCookie).toContain('SameSite=Lax');
        expect(response.setCookie).toContain('Path=/');
        expect(response.setCookie).toContain(`Max-Age=${4 * HOUR};`);
        expect(response.setCookie).not.toContain('Secure');

        expect(response.body.resource).toEqual({
            user: {
                id: user.dataValues.id,
                name: 'Pessoa de teste',
                permission: 'client',
                businessId: null,
            },
            pending: { password: false, phone: true, business: false },
            csrfToken: expect.stringMatching(/^[0-9a-f]{64}$/),
        });

        const sid = testApp.cookie.replace('sid=', '');
        expect(JSON.stringify(response.body)).not.toContain(sid);
    });

    it('guarda no banco só o SHA-256 do identificador', async () => {
        await testApp.login(await testApp.createUser(Permissions.Client));

        const sid = testApp.cookie.replace('sid=', '');
        const sessions = await SessionEntity.findAll();

        expect(sessions).toHaveLength(1);
        expect(sessions[0].dataValues.token_hash).not.toBe(sid);
        expect(sessions[0].dataValues.token_hash).toBe(
            createHash('sha256').update(sid).digest('hex'),
        );
    });

    it('marca Secure em produção e dura 5 dias com stay_connected', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const environment = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';

        try {
            const response = await testApp.login(user, { stay_connected: true });

            expect(response.setCookie).toContain('Secure');
            expect(response.setCookie).toContain(`Max-Age=${5 * 24 * HOUR};`);
        } finally {
            process.env.NODE_ENV = environment;
        }
    });

    it('devolve o usuário e o comércio da sessão, com o mesmo csrfToken do login', async () => {
        const user = await testApp.createUser(Permissions.Costumer);
        const business = await BusinessEntity.create({
            name: 'Comércio de teste',
            user_id: user.dataValues.id,
        });

        const login = await testApp.login(user);
        const session = await testApp.request('GET', '/auth/session');

        expect(session.status).toBe(200);
        expect(session.body.resource).toEqual(login.body.resource);
        expect(session.body.resource.user.businessId).toBe(business.dataValues.id);
    });

    it('abre rota protegida de outro módulo só com o cookie', async () => {
        const user = await testApp.createUser(Permissions.Costumer);

        expect((await testApp.request('GET', '/business/profile')).status).toBe(401);

        await BusinessEntity.create({
            name: 'Comércio de teste',
            user_id: user.dataValues.id,
        });
        await testApp.login(user);

        const profile = await testApp.request('GET', '/business/profile');

        expect(profile.status).toBe(200);
        expect(profile.body.resource.id).toBe(user.dataValues.id);
    });

    it('novo login troca o identificador e o antigo para de valer', async () => {
        const user = await testApp.createUser(Permissions.Client);

        await testApp.login(user);
        const oldCookie = testApp.cookie;
        await testApp.login(user);
        const newCookie = testApp.cookie;

        expect(newCookie).not.toBe(oldCookie);
        expect((await testApp.request('GET', '/auth/session')).status).toBe(200);

        testApp.cookie = oldCookie;
        expect((await testApp.request('GET', '/auth/session')).status).toBe(401);
        expect(await SessionEntity.count()).toBe(1);
    });

    it('login em outro aparelho não derruba a sessão que já existia', async () => {
        const user = await testApp.createUser(Permissions.Client);

        await testApp.login(user);
        const firstDevice = testApp.cookie;
        testApp.cookie = '';
        await testApp.login(user);

        testApp.cookie = firstDevice;
        expect((await testApp.request('GET', '/auth/session')).status).toBe(200);
    });

    it('sair apaga a linha, limpa o cookie e o mesmo cookie para de valer', async () => {
        await testApp.login(await testApp.createUser(Permissions.Client));
        const oldCookie = testApp.cookie;

        const logout = await testApp.request('POST', '/auth/logout');

        expect(logout.status).toBe(200);
        expect(logout.setCookie).toMatch(/^sid=;/);
        expect(logout.setCookie).toContain('Expires=Thu, 01 Jan 1970');
        expect(await SessionEntity.count()).toBe(0);

        testApp.cookie = oldCookie;
        expect((await testApp.request('GET', '/auth/session')).status).toBe(401);
    });

    it('sessão vencida dá 401 e some no próximo login', async () => {
        const user = await testApp.createUser(Permissions.Client);

        await testApp.login(user);
        await SessionEntity.update({ expires_at: new Date(Date.now() - 5000) }, { where: {} });

        expect((await testApp.request('GET', '/auth/session')).status).toBe(401);

        testApp.cookie = '';
        await testApp.login(user);
        expect(await SessionEntity.count()).toBe(1);
    });

    it('apagar o usuário derruba a sessão dele', async () => {
        const user = await testApp.createUser(Permissions.Client);

        await testApp.login(user);
        await user.destroy();

        expect((await testApp.request('GET', '/auth/session')).status).toBe(401);
        expect(await SessionEntity.count()).toBe(0);
    });

    it.each(['', 'sid=', 'sid=inventado', 'sid=j%3A%7B%22a%22%3A1%7D'])(
        'recusa o cookie "%s"',
        async (cookie) => {
            testApp.cookie = cookie;
            expect((await testApp.request('GET', '/auth/session')).status).toBe(401);
        },
    );

    it('não aceita mais o cabeçalho Authorization', async () => {
        await testApp.login(await testApp.createUser(Permissions.Client));
        const sid = testApp.cookie.replace('sid=', '');
        testApp.cookie = '';

        const response = await testApp.request('GET', '/auth/session', undefined, {
            Authorization: `Bearer ${sid}`,
        });

        expect(response.status).toBe(401);
    });

    it('senha errada dá 401 sem cookie', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const response = await testApp.login(user, { password: 'outra-senha' });

        expect(response.status).toBe(401);
        expect(response.setCookie).toBe('');
        expect(await SessionEntity.count()).toBe(0);
    });
});

describe('proteção contra CSRF', () => {
    it.each([
        ['ausente', ''],
        ['errado', 'f'.repeat(64)],
        ['de outro tamanho', 'abc'],
    ])('POST autenticado com X-CSRF-Token %s dá 403 e não executa', async (_name, token) => {
        await testApp.login(await testApp.createUser(Permissions.Client));

        const response = await testApp.request('POST', '/auth/logout', undefined, {
            'X-CSRF-Token': token,
        });

        expect(response.status).toBe(403);
        expect(await SessionEntity.count()).toBe(1);
    });

    it.each([
        ['PUT', '/procedures/edit/1'],
        ['DELETE', '/procedures/delete/1'],
    ])('%s %s também exige o token', async (method, path) => {
        await testApp.login(await testApp.createUser(Permissions.Costumer));

        const response = await testApp.request(method, path, {}, { 'X-CSRF-Token': '' });

        expect(response.status).toBe(403);
        expect(response.body.message).toBe('Token de CSRF ausente ou inválido.');
    });

    it('recusa o token de outra sessão e aceita o que GET /auth/session devolve', async () => {
        const user = await testApp.createUser(Permissions.Client);

        const other = await testApp.login(user);
        testApp.cookie = '';
        await testApp.login(user);

        const refused = await testApp.request('POST', '/auth/logout', undefined, {
            'X-CSRF-Token': other.body.resource.csrfToken,
        });
        expect(refused.status).toBe(403);

        const session = await testApp.request('GET', '/auth/session', undefined, {
            'X-CSRF-Token': '',
        });
        expect(session.status).toBe(200);

        const accepted = await testApp.request('POST', '/auth/logout', undefined, {
            'X-CSRF-Token': session.body.resource.csrfToken,
        });
        expect(accepted.status).toBe(200);
    });

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
        '%s com Origin fora da lista dá 403 antes de qualquer rota',
        async (method) => {
            for (const origin of ['https://fora.test', 'null']) {
                const response = await testApp.request(method, '/nao-existe', undefined, {
                    Origin: origin,
                });

                expect(response.status).toBe(403);
                expect(response.body.message).toBe('Origem não permitida.');
            }
        },
    );

    it('aceita login e saída com Origin da lista', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const headers = { Origin: 'http://front.test' };

        const login = await testApp.request(
            'POST',
            '/auth',
            { email: user.dataValues.email, password: TestApp.password },
            headers,
        );
        expect(login.status).toBe(200);
        expect(login.exposedHeaders).toBe('Retry-After');

        const logout = await testApp.request('POST', '/auth/logout', undefined, {
            ...headers,
            'X-CSRF-Token': login.body.resource.csrfToken,
        });
        expect(logout.status).toBe(200);
    });
});

describe('limite de tentativas', () => {
    const wrong = { password: 'outra-senha' };

    it('a sexta senha errada dá 429 com Retry-After, até a janela de 15 minutos passar', async () => {
        const user = await testApp.createUser(Permissions.Client);

        for (let attempt = 1; attempt <= 5; attempt++) {
            expect((await testApp.login(user, wrong)).status).toBe(401);
        }

        const blocked = await testApp.login(user, wrong);
        expect(blocked.status).toBe(429);
        expect(Number(blocked.retryAfter)).toBeGreaterThan(14 * 60);
        expect(Number(blocked.retryAfter)).toBeLessThanOrEqual(15 * 60);

        const sameEmail = { ...wrong, email: ` ${String(user.dataValues.email).toUpperCase()}` };
        expect((await testApp.login(user, sameEmail)).status).toBe(429);
        expect((await testApp.login(user)).status).toBe(429);

        const later = Date.now() + 15 * 60 * 1000 + 1000;
        jest.spyOn(Date, 'now').mockReturnValue(later);
        expect((await testApp.login(user)).status).toBe(200);
    });

    it('login certo zera a contagem', async () => {
        const user = await testApp.createUser(Permissions.Client);

        for (let round = 1; round <= 2; round++) {
            for (let attempt = 1; attempt <= 4; attempt++) {
                expect((await testApp.login(user, wrong)).status).toBe(401);
            }

            expect((await testApp.login(user)).status).toBe(200);
        }
    });

    it('tentativas ao mesmo tempo não passam do limite', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const responses = await Promise.all(
            Array.from({ length: 12 }, () => testApp.login(user, wrong)),
        );

        expect(responses.filter(({ status }) => status === 401)).toHaveLength(5);
        expect(responses.filter(({ status }) => status === 429)).toHaveLength(7);
    });

    it('o mesmo IP para em 20 falhas, mesmo trocando de e-mail e acertando uma no meio', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const attempt = (index: number): Promise<{ status: number }> =>
            testApp.login(user, { ...wrong, email: `pessoa${index}@example.test` });

        await Promise.all(Array.from({ length: 19 }, (_item, index) => attempt(index)));
        expect((await testApp.login(user)).status).toBe(200);
        expect((await attempt(19)).status).toBe(401);
        expect((await attempt(20)).status).toBe(429);
    }, 30000);

    it('requisição sem os campos não conta como falha', async () => {
        for (let attempt = 1; attempt <= 6; attempt++) {
            expect((await testApp.request('POST', '/auth', {})).status).toBe(400);
        }
    });

    it('resposta 400 não deixa nada na memória, nem com e-mail gigante', async () => {
        const handle = jest.spyOn(LoginRateLimiter.prototype, 'handle');
        await testApp.request('POST', '/auth', {});

        const attempts: Map<string, unknown> = Reflect.get(handle.mock.contexts[0], 'attempts');
        attempts.clear();

        for (const body of [
            {},
            { email: 'pessoa@example.test' },
            { email: `${'a'.repeat(255)}@example.test`, password: 'x' },
        ]) {
            expect((await testApp.request('POST', '/auth', body)).status).toBe(400);
        }

        expect(attempts.size).toBe(0);
    });
});

describe('login que não denuncia quem tem conta', () => {
    it('e-mail inexistente, senha errada e conta sem senha respondem igual', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const withoutPassword = await testApp.createUser(Permissions.Client);
        await UserEntity.update(
            { password: null as unknown as undefined },
            { where: { id: withoutPassword.dataValues.id } },
        );
        const compare = jest.spyOn(bcrypt, 'compare');

        const responses = [
            await testApp.login(user, { email: 'ninguem@example.test' }),
            await testApp.login(user, { password: 'outra-senha' }),
            await testApp.login(withoutPassword),
            await testApp.login(withoutPassword, { password: 'null' }),
        ];

        for (const response of responses) {
            expect(response.status).toBe(401);
            expect(response.setCookie).toBe('');
            expect(response.body).toEqual({
                status: 401,
                message: 'E-mail ou senha inválidos',
            });
        }

        expect(compare).toHaveBeenCalledTimes(4);
        for (const index of [0, 2, 3]) {
            expect(bcrypt.getRounds(String(compare.mock.calls[index][1]))).toBe(12);
        }
    });
});

describe('cadastro incompleto', () => {
    it('calcula do banco o que falta em cada sessão', async () => {
        const user = await testApp.createUser(Permissions.Costumer);
        await testApp.login(user);

        const pending = async (): Promise<object> =>
            (await testApp.request('GET', '/auth/session')).body.resource.pending;

        expect(await pending()).toEqual({ password: false, phone: true, business: true });

        await user.update({ number_phone: '11999990000' });
        await BusinessEntity.create({ name: 'Comércio de teste', user_id: user.dataValues.id });
        expect(await pending()).toEqual({ password: false, phone: false, business: false });

        await UserEntity.update(
            { password: null as unknown as undefined },
            { where: { id: user.dataValues.id } },
        );
        expect(await pending()).toEqual({ password: true, phone: false, business: false });
    });
});

// A conversa com o Google é simulada: a ida e volta real depende da credencial do dono.
describe('entrada pelo Google', () => {
    const callback = '/auth/google/callback?code=codigo&state=';
    const profile = {
        _raw: JSON.stringify({
            name: 'Pessoa do Google',
            picture: 'https://example.test/foto.png',
            email: 'google@example.test',
        }),
    };

    beforeAll(() => {
        process.env.GOOGLE_CLIENT_ID = 'cliente-de-teste';
        process.env.GOOGLE_CLIENT_SECRET = 'valor-de-teste';
        process.env.BASE_URL = 'http://api.test';
        process.env.FRONTEND_URL = 'http://front.test/entrar';
        configurePassport();
    });

    afterAll(() => {
        process.env.GOOGLE_CLIENT_ID = '';
    });

    const start = async (query = ''): Promise<{ cookie: string; state: string }> => {
        const response = await testApp.request('GET', `/auth/google${query}`);
        const state = new URL(response.location).searchParams.get('state') as string;

        return { cookie: response.setCookie.split(';')[0], state };
    };

    const answerWith = (method: 'success' | 'error', value: unknown): void => {
        jest.spyOn(GoogleStrategy.prototype, 'authenticate').mockImplementation(function (
            this: GoogleStrategy,
        ) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (this as any)[method](value);
        });
    };

    it('sai com state aleatório guardado em cookie HttpOnly de 10 minutos', async () => {
        const response = await testApp.request('GET', '/auth/google?accountType=business');
        const location = new URL(response.location);
        const state = location.searchParams.get('state') as string;

        expect(response.status).toBe(302);
        expect(location.host).toBe('accounts.google.com');
        expect(location.searchParams.get('redirect_uri')).toBe(
            'http://api.test/api/v1/auth/google/callback',
        );
        expect(state).toMatch(/^[\w-]{43}$/);
        expect(response.setCookie).toContain(`google_state=${state}.business;`);
        expect(response.setCookie).toContain('Max-Age=600;');
        expect(response.setCookie).toContain('HttpOnly');
        expect(response.setCookie).toContain('SameSite=Lax');
        expect((await start()).state).not.toBe(state);
    });

    it('volta com state diferente, vazio ou sem cookie dá 403 sem abrir sessão', async () => {
        const { cookie, state } = await start();
        answerWith('success', profile);

        for (const [cookieSent, stateSent] of [
            [cookie, 'outro'],
            [cookie, ''],
            ['', state],
            ['', ''],
            ['', 'undefined'],
            ['google_state=', ''],
        ]) {
            const response = await testApp.request('GET', callback + stateSent, undefined, {
                Cookie: cookieSent,
            });

            expect(response.status).toBe(403);
        }

        expect(await SessionEntity.count()).toBe(0);
        expect(await UserEntity.count()).toBe(0);
    });

    it.each([
        ['client', { password: true, phone: true, business: false }],
        ['business', { password: true, phone: true, business: true }],
    ])('volta certa cria a conta %s, grava o cookie e vai para o front', async (type, pending) => {
        const { cookie, state } = await start(`?accountType=${type}`);
        answerWith('success', profile);

        const response = await testApp.request('GET', callback + state, undefined, {
            Cookie: cookie,
        });

        expect(response.status).toBe(302);
        expect(response.location).toBe('http://front.test/entrar');
        expect(response.setCookie).toMatch(/google_state=;/);
        expect(response.setCookie).toMatch(/sid=[\w-]{43}; Max-Age=432000;/);
        expect(response.body).not.toContain(testApp.cookie.replace('sid=', ''));

        const session = await testApp.request('GET', '/auth/session');
        expect(session.body.resource.user.permission).toBe(
            type === 'business' ? 'costumer' : 'client',
        );
        expect(session.body.resource.pending).toEqual(pending);
    });

    it('erro, recusa da pessoa ou tipo de conta inválido volta ao front com ?erro=google', async () => {
        for (const [query, path] of [
            ['', '/auth/google/callback?error=access_denied&state='],
            ['', '/auth/google/callback?state='],
            ['', callback],
            ['?accountType=admin', callback],
        ]) {
            const { cookie, state } = await start(query);

            if (query === '') {
                answerWith('error', new Error('falha do Google'));
            } else {
                answerWith('success', profile);
            }

            const response = await testApp.request('GET', path + state, undefined, {
                Cookie: cookie,
            });
            jest.restoreAllMocks();

            expect(response.status).toBe(302);
            expect(response.location).toBe('http://front.test/entrar?erro=google');
            expect(response.setCookie).not.toContain('sid=');
        }

        expect(await UserEntity.count()).toBe(0);
    });
});

describe('respostas em JSON', () => {
    it('sobe sem as variáveis do Google e responde 503 nas rotas dele', async () => {
        expect(process.env.GOOGLE_CLIENT_ID).toBe('');
        expect((await testApp.request('GET', '/')).status).toBe(200);

        for (const path of ['/auth/google', '/auth/google/callback?code=x']) {
            const response = await testApp.request('GET', path);

            expect(response.status).toBe(503);
            expect(response.contentType).toContain('application/json');
        }
    });

    it.each([
        ['rota inexistente', 'GET', '/nao-existe', undefined, {}, 404],
        ['JSON quebrado', 'POST', '/auth', '{"email":', {}, 400],
        ['login sem campos', 'POST', '/auth', {}, {}, 400],
        ['login com objeto no e-mail', 'POST', '/auth', { email: {}, password: 'x' }, {}, 400],
        [
            'cadastro inválido',
            'POST',
            '/users/client',
            { name: 'ab', email: 'x', password: '', number_phone: '1' },
            {},
            400,
        ],
        ['origem fora da lista', 'GET', '/', undefined, { Origin: 'https://fora.test' }, 403],
    ])('%s responde JSON', async (_name, method, path, body, headers, status) => {
        const response = await testApp.request(
            method,
            path,
            body,
            headers as Record<string, string>,
        );

        expect(response.contentType).toContain('application/json');
        expect(response.status).toBe(status);
    });

    it('erro inesperado responde JSON sem contar o motivo', async () => {
        jest.spyOn(SessionEntity, 'findOne').mockRejectedValueOnce(new Error('detalhe interno'));
        testApp.cookie = 'sid=qualquer';

        const response = await testApp.request('GET', '/auth/session');

        expect(response.status).toBe(500);
        expect(response.body).toEqual({ status: 500, message: 'Erro ao processar requisição' });
    });

    it('em produção o erro vai para o log sem dado do pedido, e disco cheio não trava a resposta', async () => {
        const parent = Object.assign(new Error('Incorrect string value: valor-do-pedido'), {
            code: 'ER_TRUNCATED_WRONG_VALUE',
            sql: 'SELECT valor-do-pedido',
            parameters: ['valor-do-pedido'],
        });
        jest.spyOn(UserEntity, 'findOne').mockRejectedValueOnce(new DatabaseError(parent));
        jest.spyOn(console, 'error').mockImplementation();
        const write = jest.spyOn(fs, 'appendFileSync').mockImplementation(() => {
            throw new Error('disco cheio');
        });
        const environment = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';

        try {
            const response = await testApp.request('POST', '/auth', {
                email: 'pessoa@example.test',
                password: 'senha-do-pedido',
            });

            expect(response.status).toBe(500);
            expect(response.body).toEqual({ status: 500, message: 'Erro ao processar requisição' });
        } finally {
            process.env.NODE_ENV = environment;
        }

        const [file, line] = write.mock.calls[0];
        const written = JSON.stringify(write.mock.calls);

        expect(file).toContain('error_warnings.log');
        expect(line).toContain('[ERROR] SequelizeDatabaseError: ER_TRUNCATED_WRONG_VALUE\n    at ');
        expect(written).toContain('Erro ao buscar dados do usuário');
        expect(written).not.toMatch(/do-pedido|pessoa@example/);
    });
});
