import { createHash } from 'crypto';

import { SessionEntity } from '../modules/auth/entities/SessionEntity';
import { BusinessEntity } from '../modules/business/entities/BusinessEntity';
import { Permissions } from '../modules/users/interfaces/EnumPermissions';

import { TestApp } from './support/TestApp';

const HOUR = 60 * 60;

const testApp = new TestApp();

beforeAll(() => testApp.start());
beforeEach(() => testApp.clean());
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
});
