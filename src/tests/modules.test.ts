import { createHash, randomUUID } from 'crypto';
import { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { Logger } from '../config/logger/Logger';
import { authPermission } from '../middleware/AuthPermission';
import { SessionEntity } from '../modules/auth/entities/SessionEntity';
import { BusinessEntity } from '../modules/business/entities/BusinessEntity';
import { BusinessSegmentsTypesEntity } from '../modules/business/entities/BusinessSegmentsTypes';
import { ProcedureCategoryEntity } from '../modules/procedures/entities/ProcedureCategoryEntity';
import { ProceduresEntity } from '../modules/procedures/entities/ProceduresEntity';
import { SegmentsEntity } from '../modules/segments/entities/SegmentsEntity';
import { SegmentsTypesEntity } from '../modules/segments/entities/SegmentsTypesEntity';
import { UserEntity } from '../modules/users/entities/UserEntity';
import { Permissions } from '../modules/users/interfaces/EnumPermissions';
import { LogLevel } from '../types/LogLevel';

import { TestApp, TestResponse } from './support/TestApp';

const testApp = new TestApp();

const haircut = { name: 'Corte', description: 'Corte na tesoura', price: 50, duration: 30 };

const createBusiness = async (user: UserEntity): Promise<string> => {
    const business = await BusinessEntity.create({
        name: 'Comércio de teste',
        user_id: user.dataValues.id,
    });

    return business.dataValues.id;
};

const loginWithBusiness = async (): Promise<string> => {
    const user = await testApp.createUser(Permissions.Costumer);
    const businessId = await createBusiness(user);
    await testApp.login(user);

    return businessId;
};

const createSegmentType = async (): Promise<SegmentsTypesEntity> => {
    const segment = await SegmentsEntity.create({ name: 'Beleza' });

    return SegmentsTypesEntity.create({ name: 'Barbearia', segment_id: segment.dataValues.id });
};

beforeAll(() => testApp.start());
beforeEach(() => testApp.clean());
afterEach(() => jest.restoreAllMocks());
afterAll(() => testApp.stop());

describe('procedimentos', () => {
    it('grava preço e duração cada um no seu campo', async () => {
        const businessId = await loginWithBusiness();
        const created = await testApp.request('POST', '/procedures/create', haircut);

        expect(created.status).toBe(201);
        expect(created.body.resource).toMatchObject(haircut);

        const list = await testApp.request('GET', `/procedures/${businessId}`);

        expect(list.body.resource).toHaveLength(1);
        expect(Number(list.body.resource[0].price)).toBe(50);
        expect(list.body.resource[0].duration).toBe(30);
    });

    it.each([
        [50, 201],
        [49.9, 201],
        [10.55, 201],
        [0, 201],
        [10.555, 400],
        [-1, 400],
        ['50', 400],
    ])('criar com preço %p responde %i', async (price, status) => {
        await loginWithBusiness();
        const response = await testApp.request('POST', '/procedures/create', { ...haircut, price });

        expect(response.status).toBe(status);
        expect(await ProceduresEntity.count()).toBe(status === 201 ? 1 : 0);
    });

    it('editar só o preço não mexe no resto', async () => {
        const business_id = await loginWithBusiness();
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;
        const response = await testApp.request('PUT', `/procedures/edit/${id}`, { price: 49.9 });

        expect(response.status).toBe(200);
        expect((await ProceduresEntity.findByPk(id))?.dataValues).toMatchObject({
            ...haircut,
            price: '49.90',
            procedures_categories_id: null,
        });
    });

    it('editar sem nenhum campo devolve o procedimento', async () => {
        const business_id = await loginWithBusiness();
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;
        const response = await testApp.request('PUT', `/procedures/edit/${id}`, {});

        expect(response.status).toBe(200);
        expect(response.body.resource).toMatchObject({ id, name: 'Corte' });
    });

    it('editar aceita o preço em texto, como a listagem devolve', async () => {
        const business_id = await loginWithBusiness();
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;
        const response = await testApp.request('PUT', `/procedures/edit/${id}`, {
            price: '35.50',
            duration: '45',
        });

        expect(response.status).toBe(200);
        expect((await ProceduresEntity.findByPk(id))?.dataValues).toMatchObject({
            price: '35.50',
            duration: 45,
        });
    });

    it.each([
        { name: 'ab' },
        { name: null },
        { name: {} },
        { description: 1 },
        { price: 10.555 },
        { price: -1 },
        { price: 'abc' },
        { duration: 0 },
        { duration: null },
        { procedures_categories_id: 1 },
    ])('editar com %j dá 400 e não grava', async (body) => {
        const business_id = await loginWithBusiness();
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;
        const response = await testApp.request('PUT', `/procedures/edit/${id}`, body);

        expect(response.status).toBe(400);
        expect(response.body.errors).toHaveLength(1);
        expect((await ProceduresEntity.findByPk(id))?.dataValues).toMatchObject({
            ...haircut,
            price: '50.00',
        });
    });

    it('apaga o próprio procedimento', async () => {
        const business_id = await loginWithBusiness();
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;

        expect((await testApp.request('DELETE', `/procedures/delete/${id}`)).status).toBe(200);
        expect(await ProceduresEntity.count()).toBe(0);
        expect((await testApp.request('DELETE', `/procedures/delete/${id}`)).status).toBe(404);
    });
});

describe('categorias', () => {
    it('cria com 201, edita e apaga falando em categoria', async () => {
        await loginWithBusiness();
        const created = await testApp.request('POST', '/procedures/create/category', {
            name: 'Cabelo',
        });
        const { id } = created.body.resource;

        expect(created.status).toBe(201);

        const repeated = await testApp.request('POST', '/procedures/create/category', {
            name: 'Cabelo',
        });
        const edited = await testApp.request('PUT', `/procedures/category/edit/${id}`, {
            name: 'Barba',
        });
        const invalid = await testApp.request('PUT', `/procedures/category/edit/${id}`, {});
        const deleted = await testApp.request('DELETE', `/procedures/delete/category/${id}`);

        expect(repeated.status).toBe(400);
        expect(repeated.body.message).toBe('Já existe uma categoria com esse nome');
        expect(edited.status).toBe(200);
        expect(edited.body.resource.name).toBe('Barba');
        expect(edited.body.message).toBe('Categoria atualizada com sucesso.');
        expect(invalid.status).toBe(400);
        expect(deleted.status).toBe(200);
        expect(deleted.body.message).toBe('Categoria deletada com sucesso.');
        expect(await ProcedureCategoryEntity.count()).toBe(0);
    });
});

describe('falha do banco em procedimentos', () => {
    it.each([
        [ProceduresEntity, 'Erro ao buscar procedimentos', ''],
        [ProcedureCategoryEntity, 'Erro ao buscar categorias', 'category/'],
    ])('a listagem de %p responde 500 com "%s"', async (entity, message, path) => {
        jest.spyOn(entity, 'findAll').mockRejectedValueOnce(new Error('detalhe interno'));

        const response = await testApp.request('GET', `/procedures/${path}${randomUUID()}`);

        expect(response.status).toBe(500);
        expect(response.body).toEqual({ status: 500, message });
    });
});

describe('nome repetido na edição', () => {
    it.each([
        {
            entity: ProceduresEntity,
            url: '/procedures/edit',
            message: 'Já existe um procedimento com esse nome',
        },
        {
            entity: ProcedureCategoryEntity,
            url: '/procedures/category/edit',
            message: 'Já existe uma categoria com esse nome',
        },
    ])('$url confere só o próprio comércio e ignora o próprio registro', async (route) => {
        const { entity, url, message } = route;
        const otherBusiness = await createBusiness(await testApp.createUser(Permissions.Costumer));
        const business_id = await loginWithBusiness();
        const create = async (name: string, owner: string): Promise<string> =>
            (await entity.create({ ...haircut, name, business_id: owner })).dataValues.id;
        const rename = (id: string, name: string): Promise<TestResponse> =>
            testApp.request('PUT', `${url}/${id}`, { name });

        const id = await create('Corte', business_id);
        await create('Barba', business_id);
        const otherId = await create('Luzes', otherBusiness);

        const repeated = await rename(id, 'Barba');

        expect(repeated.status).toBe(400);
        expect(repeated.body.message).toBe(message);
        expect((await entity.findByPk(id))?.dataValues.name).toBe('Corte');
        expect((await rename(id, 'Corte')).status).toBe(200);
        expect((await rename(id, 'CORTE')).body.resource.name).toBe('CORTE');
        expect((await rename(id, 'Luzes')).status).toBe(200);
        expect((await rename(otherId, 'Barba')).status).toBe(404);
    });
});

describe('dono do dado', () => {
    it('comércio A não edita nem apaga procedimento e categoria do comércio B', async () => {
        const business_id = await createBusiness(await testApp.createUser(Permissions.Costumer));
        const category = await ProcedureCategoryEntity.create({ name: 'Cabelo', business_id });
        const procedure = await ProceduresEntity.create({ ...haircut, business_id });
        const categoryId = category.dataValues.id;
        const procedureId = procedure.dataValues.id;

        await loginWithBusiness();

        const responses = [
            await testApp.request('PUT', `/procedures/edit/${procedureId}`, { price: 1 }),
            await testApp.request('PUT', `/procedures/edit/${procedureId}`, {}),
            await testApp.request('DELETE', `/procedures/delete/${procedureId}`),
            await testApp.request('PUT', `/procedures/category/edit/${categoryId}`, {
                name: 'Invadida',
            }),
            await testApp.request('DELETE', `/procedures/delete/category/${categoryId}`),
        ];

        expect(responses.map(({ status }) => status)).toEqual([404, 404, 404, 404, 404]);
        expect((await ProceduresEntity.findByPk(procedureId))?.dataValues).toMatchObject({
            ...haircut,
            price: '50.00',
        });
        expect((await ProcedureCategoryEntity.findByPk(categoryId))?.dataValues.name).toBe(
            'Cabelo',
        );
    });

    it('quem não tem comércio recebe 400 ao criar', async () => {
        await testApp.login(await testApp.createUser(Permissions.Admin));

        for (const [url, body] of [
            ['/procedures/create', haircut],
            ['/procedures/create/category', { name: 'Cabelo' }],
        ] as const) {
            const response = await testApp.request('POST', url, body);

            expect(response.status).toBe(400);
            expect(response.body.message).toBe('Usuário não possui comércio');
        }
    });

    it('a permissão é comparada por igualdade', () => {
        const next = jest.fn();
        const res = { locals: { user: { permission: 'administrador' } } } as unknown as Response;
        res.status = jest.fn().mockReturnValue(res);
        res.json = jest.fn().mockReturnValue(res);

        authPermission([Permissions.Costumer])({} as Request, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });
});

describe('cadastro', () => {
    const person = {
        name: 'Pessoa de teste',
        email: 'pessoa@example.test',
        password: 'senha-de-teste',
        number_phone: '11999990000',
    };

    it.each([
        '/users/client',
        '/users/business',
        '/procedures/create',
        '/procedures/create/category',
    ])('corpo vazio em POST %s dá 400 em JSON', async (url) => {
        await loginWithBusiness();
        const response = await testApp.request('POST', url, {});

        expect(response.status).toBe(400);
        expect(response.contentType).toContain('application/json');
        expect(response.body.errors.length).toBeGreaterThan(0);
    });

    it('a mensagem diz que tipo de conta foi criado', async () => {
        const segment_type_id = (await createSegmentType()).dataValues.id;
        await testApp.login(await testApp.createUser(Permissions.Admin));
        const signUp = async (type: string): Promise<string> =>
            (
                await testApp.request('POST', `/users/${type}`, {
                    ...person,
                    email: `${type}@example.test`,
                    name_business: 'Barbearia de teste',
                    segment_type_id,
                })
            ).body.message;

        expect(await signUp('client')).toBe('Usuário cliente criado com sucesso');
        expect(await signUp('business')).toBe('Usuário comércio criado com sucesso');
        expect(await signUp('admin')).toBe('Usuário admin criado com sucesso');
    });

    it('campo com outro tipo dá 400', async () => {
        const response = await testApp.request('POST', '/users/client', {
            name: 1,
            email: {},
            password: ['senha-de-teste'],
            number_phone: 11999990000,
        });

        expect(response.status).toBe(400);
        expect(await UserEntity.count()).toBe(0);
    });

    it('a senha precisa de 6 caracteres e o celular pode faltar', async () => {
        const withoutPhone = { ...person, number_phone: undefined };
        const short = await testApp.request('POST', '/users/client', {
            ...withoutPhone,
            password: '12345',
        });
        const enough = await testApp.request('POST', '/users/client', {
            ...withoutPhone,
            password: '123456',
        });

        expect(short.status).toBe(400);
        expect(enough.status).toBe(201);
    });

    it('aceita nome com 60 caracteres', async () => {
        const name = 'a'.repeat(60);
        const response = await testApp.request('POST', '/users/client', { ...person, name });

        expect(response.status).toBe(201);
        expect((await UserEntity.findOne())?.dataValues.name).toBe(name);
    });

    it('cria usuário, comércio e vínculo, e a conta entra', async () => {
        const segmentType = await createSegmentType();
        const response = await testApp.request('POST', '/users/business', {
            ...person,
            name_business: 'Barbearia de teste',
            segment_type_id: segmentType.dataValues.id,
        });
        const login = await testApp.request('POST', '/auth', person);

        expect(response.status).toBe(201);
        expect(await BusinessSegmentsTypesEntity.count()).toBe(1);
        expect(login.status).toBe(200);
        expect(login.body.resource.user.businessId).not.toBeNull();
    });

    it('segmento inexistente ou falha no meio não deixa usuário nem comércio', async () => {
        const segmentType = await createSegmentType();
        const signUp = async (segment_type_id: string): Promise<number> =>
            (
                await testApp.request('POST', '/users/business', {
                    ...person,
                    name_business: 'Barbearia de teste',
                    segment_type_id,
                })
            ).status;

        expect(await signUp(randomUUID())).toBe(400);
        expect(await UserEntity.count()).toBe(0);

        jest.spyOn(BusinessSegmentsTypesEntity, 'create').mockRejectedValueOnce(
            new Error('falha simulada'),
        );

        expect(await signUp(segmentType.dataValues.id)).toBe(400);
        expect(await UserEntity.count()).toBe(0);
        expect(await BusinessEntity.count()).toBe(0);
        expect(await signUp(segmentType.dataValues.id)).toBe(201);
    });
});

describe('perfil do comércio', () => {
    it.each([Permissions.Admin, Permissions.Costumer])(
        'perfil de %s não traz senha nem api_key',
        async (permission) => {
            const user = await testApp.createUser(permission);
            await testApp.login(user);

            const withoutBusiness = await testApp.request('GET', '/business/profile');
            await createBusiness(user);
            const withBusiness = await testApp.request('GET', '/business/profile');

            expect(withoutBusiness.body.resource.business).toBeNull();
            expect(withBusiness.body.resource.business.name).toBe('Comércio de teste');

            for (const { status, body } of [withoutBusiness, withBusiness]) {
                expect(status).toBe(200);
                expect(body.resource.email).toBe(user.dataValues.email);
                expect(JSON.stringify(body)).not.toMatch(/password|api_key/);
            }
        },
    );
});

describe('segmentos', () => {
    it('lista os tipos com e sem filtro', async () => {
        const { segment_id } = (await createSegmentType()).dataValues;
        const other = await SegmentsEntity.create({ name: 'Saúde' });
        await SegmentsTypesEntity.create({ name: 'Clínica', segment_id: other.dataValues.id });

        const all = await testApp.request('GET', '/segments/types');
        const filtered = await testApp.request('GET', `/segments/types?segment_id=${segment_id}`);

        expect(all.status).toBe(200);
        expect(all.body.resource).toHaveLength(2);
        expect(filtered.body.resource).toHaveLength(1);
        expect(filtered.body.resource[0].name).toBe('Barbearia');
    });

    it('busca por id e responde 404 quando não existe', async () => {
        const { id, segment_id } = (await createSegmentType()).dataValues;

        for (const [url, status] of [
            [`/segments/id/${segment_id}`, 200],
            [`/segments/types/id/${id}`, 200],
            [`/segments/id/${randomUUID()}`, 404],
            [`/segments/types/id/${randomUUID()}`, 404],
        ] as const) {
            expect((await testApp.request('GET', url)).status).toBe(status);
        }
    });
});

describe('procedimento com foto e categoria', () => {
    const photo = 'https://fotos.example.test/corte.jpg';

    it('cria e edita com foto e categoria do mesmo comércio', async () => {
        const business_id = await loginWithBusiness();
        const category = await ProcedureCategoryEntity.create({ name: 'Cabelo', business_id });
        const extra = { photo, procedures_categories_id: category.dataValues.id };

        const created = await testApp.request('POST', '/procedures/create', {
            ...haircut,
            ...extra,
        });
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;
        const edited = await testApp.request('PUT', `/procedures/edit/${id}`, extra);

        expect(created.status).toBe(201);
        expect(created.body.resource).toMatchObject(extra);
        expect(edited.status).toBe(200);
        expect(edited.body.resource).toMatchObject({ ...haircut, price: '50.00', ...extra });
    });

    it('foto e categoria vazias ao criar ficam nulas', async () => {
        await loginWithBusiness();
        const created = await testApp.request('POST', '/procedures/create', {
            ...haircut,
            photo: '',
            procedures_categories_id: '',
        });

        expect(created.status).toBe(201);
        expect((await ProceduresEntity.findOne())?.dataValues).toMatchObject({
            photo: null,
            procedures_categories_id: null,
        });
    });

    it('categoria de outro comércio ou inexistente dá 400 e não grava', async () => {
        const otherBusiness = await createBusiness(await testApp.createUser(Permissions.Costumer));
        const category = await ProcedureCategoryEntity.create({
            name: 'Cabelo',
            business_id: otherBusiness,
        });
        const business_id = await loginWithBusiness();
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;

        for (const procedures_categories_id of [category.dataValues.id, randomUUID()]) {
            const created = await testApp.request('POST', '/procedures/create', {
                ...haircut,
                name: 'Barba',
                procedures_categories_id,
            });
            const edited = await testApp.request('PUT', `/procedures/edit/${id}`, {
                procedures_categories_id,
            });

            expect([created.status, edited.status]).toEqual([400, 400]);
            expect(edited.body.message).toBe('Categoria não encontrada');
        }

        const procedures = await ProceduresEntity.findAll();

        expect(procedures).toHaveLength(1);
        expect(procedures[0].dataValues.procedures_categories_id).toBeNull();
    });

    it.each(['corte.jpg', 'javascript:alert(1)', `${photo}?${'a'.repeat(150)}`, 1, null])(
        'foto %p dá 400 ao criar e ao editar',
        async (invalidPhoto) => {
            const business_id = await loginWithBusiness();
            const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;
            const created = await testApp.request('POST', '/procedures/create', {
                ...haircut,
                name: 'Barba',
                photo: invalidPhoto,
            });
            const edited = await testApp.request('PUT', `/procedures/edit/${id}`, {
                photo: invalidPhoto,
            });

            expect([created.status, edited.status]).toEqual([400, 400]);
            expect(edited.body.errors[0].campo).toBe('Foto');
            expect(await ProceduresEntity.count()).toBe(1);
        },
    );

    it('busca um procedimento sem sessão e responde 404 quando não existe', async () => {
        const business_id = await createBusiness(await testApp.createUser(Permissions.Costumer));
        const { id } = (await ProceduresEntity.create({ ...haircut, business_id })).dataValues;

        const found = await testApp.request('GET', `/procedures/id/${id}`);
        const missing = await testApp.request('GET', `/procedures/id/${randomUUID()}`);

        expect(found.status).toBe(200);
        expect(found.body.resource).toMatchObject({ id, ...haircut, price: '50.00' });
        expect(missing.status).toBe(404);
    });
});

describe('rotas novas exigem sessão e token de CSRF', () => {
    it.each([
        ['PUT', '/users/me'],
        ['PUT', '/users/me/password'],
        ['POST', '/business'],
        ['PUT', '/business'],
        ['POST', '/segments'],
        ['POST', '/segments/types'],
    ])('%s %s dá 401 sem sessão e 403 sem token', async (method, url) => {
        expect((await testApp.request(method, url, {})).status).toBe(401);

        await testApp.login(await testApp.createUser(Permissions.Admin));
        const response = await testApp.request(method, url, {}, { 'X-CSRF-Token': '' });

        expect(response.status).toBe(403);
        expect(response.body.message).toBe('Token de CSRF ausente ou inválido.');
    });
});

describe('fim do cadastro de quem veio do Google', () => {
    it('completa senha, celular e comércio na mesma sessão', async () => {
        const user = await UserEntity.create({
            name: 'Pessoa de teste',
            email: `${randomUUID()}@example.test`,
            permission: Permissions.Costumer,
            api_key: randomUUID(),
        });
        const token = randomUUID();
        await SessionEntity.create({
            token_hash: createHash('sha256').update(token).digest('hex'),
            user_id: user.dataValues.id,
            expires_at: new Date(Date.now() + 60_000),
        });
        testApp.cookie = `sid=${token}`;

        const before = (await testApp.request('GET', '/auth/session')).body.resource;
        testApp.csrfToken = before.csrfToken;

        const segmentType = await createSegmentType();
        const responses = [
            await testApp.request('PUT', '/users/me', { number_phone: '11999990000' }),
            await testApp.request('PUT', '/users/me/password', {
                new_password: TestApp.password,
            }),
            await testApp.request('POST', '/business', {
                name: 'Barbearia de teste',
                segment_type_id: segmentType.dataValues.id,
            }),
        ];
        const after = (await testApp.request('GET', '/auth/session')).body.resource;

        expect(before.pending).toEqual({ password: true, phone: true, business: true });
        expect(before.user.businessId).toBeNull();
        expect(responses.map(({ status }) => status)).toEqual([200, 200, 201]);
        expect(after.pending).toEqual({ password: false, phone: false, business: false });
        expect(after.user.businessId).toBe(responses[2].body.resource.id);
        expect(await BusinessSegmentsTypesEntity.count()).toBe(1);
        expect((await testApp.request('POST', '/procedures/create', haircut)).status).toBe(201);
        expect((await testApp.login(user)).status).toBe(200);
    });
});

describe('dados do próprio usuário', () => {
    it('altera só o que foi enviado e não devolve senha nem api_key', async () => {
        const user = await testApp.createUser(Permissions.Client);
        const { email, password } = user.dataValues;
        await testApp.login(user);
        const photo = 'https://fotos.example.test/pessoa.jpg';

        const response = await testApp.request('PUT', '/users/me', {
            photo,
            permission: 'admin',
            email: 'outro@example.test',
            password: 'invadida',
        });

        expect(response.status).toBe(200);
        expect(response.body.resource).toEqual({
            id: user.dataValues.id,
            name: 'Pessoa de teste',
            number_phone: null,
            photo,
        });
        expect((await user.reload()).dataValues).toMatchObject({
            photo,
            permission: 'client',
            email,
            password,
        });
        expect((await testApp.request('PUT', '/users/me', {})).status).toBe(200);
        expect((await testApp.request('PUT', '/users/me', { name: 'Novo nome' })).status).toBe(200);
        expect((await user.reload()).dataValues).toMatchObject({ name: 'Novo nome', photo });
    });

    it.each([
        [{ name: 'ab' }, 'Nome'],
        [{ name: 'a'.repeat(129) }, 'Nome'],
        [{ name: null }, 'Nome'],
        [{ number_phone: '123' }, 'Número de Telefone'],
        [{ number_phone: '' }, 'Número de Telefone'],
        [{ number_phone: '+55 (11) 99999-0000' }, 'Número de Telefone'],
        [{ number_phone: ['11999990000'] }, 'Número de Telefone'],
        [{ photo: 'javascript:alert(1)' }, 'Foto'],
    ])('PUT /users/me com %j dá 400 e não grava', async (body, campo) => {
        const user = await testApp.createUser(Permissions.Client);
        await testApp.login(user);
        const response = await testApp.request('PUT', '/users/me', body);

        expect(response.status).toBe(400);
        expect(response.body.errors).toEqual([{ message: expect.any(String), campo }]);
        expect((await user.reload()).dataValues).toMatchObject({
            name: 'Pessoa de teste',
            number_phone: null,
            photo: null,
        });
    });

    it('trocar a senha derruba as outras sessões e mantém a atual', async () => {
        const user = await testApp.createUser(Permissions.Client);
        await testApp.login(user);
        const other = { cookie: testApp.cookie, csrfToken: testApp.csrfToken };

        testApp.cookie = '';
        await testApp.login(user);

        const stranger = await testApp.createUser(Permissions.Client);
        await SessionEntity.create({
            token_hash: 'f'.repeat(64),
            user_id: stranger.dataValues.id,
            expires_at: new Date(Date.now() + 60_000),
        });

        const change = (body: object): Promise<TestResponse> =>
            testApp.request('PUT', '/users/me/password', body);
        const session = (Cookie?: string): Promise<TestResponse> =>
            testApp.request('GET', '/auth/session', undefined, Cookie ? { Cookie } : {});

        for (const body of [
            { current_password: 'senha-errada', new_password: 'senha-nova' },
            { new_password: 'senha-nova' },
            { current_password: [TestApp.password], new_password: 'senha-nova' },
            { current_password: TestApp.password, new_password: '12345' },
            { current_password: TestApp.password },
        ]) {
            expect((await change(body)).status).toBe(400);
        }

        expect((await session(other.cookie)).status).toBe(200);

        const changed = await change({
            current_password: TestApp.password,
            new_password: 'senha-nova',
        });

        expect(changed.status).toBe(200);
        expect(changed.body.resource).toBeNull();
        expect((await session(other.cookie)).status).toBe(401);
        expect((await session()).status).toBe(200);
        expect(await SessionEntity.count({ where: { user_id: stranger.dataValues.id } })).toBe(1);
        expect((await testApp.login(user)).status).toBe(401);
        expect((await testApp.login(user, { password: 'senha-nova' })).status).toBe(200);
    });

    it('a sexta senha atual errada dá 429 com Retry-After, só para aquela pessoa', async () => {
        const user = await testApp.createUser(Permissions.Client);
        await testApp.login(user);

        const change = (current_password: string, new_password: string): Promise<TestResponse> =>
            testApp.request('PUT', '/users/me/password', { current_password, new_password });

        expect((await change(TestApp.password, '12345')).status).toBe(400);
        expect((await change('senha-errada', 'senha-nova')).status).toBe(400);
        expect((await change(TestApp.password, TestApp.password)).status).toBe(200);

        for (let attempt = 1; attempt <= 5; attempt++) {
            expect((await change('senha-errada', 'senha-nova')).body.message).toBe(
                'Senha atual incorreta',
            );
        }

        const blocked = await change(TestApp.password, 'senha-nova');
        expect(blocked.status).toBe(429);
        expect(Number(blocked.retryAfter)).toBeGreaterThan(14 * 60);
        expect(Number(blocked.retryAfter)).toBeLessThanOrEqual(15 * 60);

        await testApp.login(await testApp.createUser(Permissions.Client));
        expect((await change(TestApp.password, 'senha-nova')).status).toBe(200);
    });
});

describe('comércio do próprio usuário', () => {
    const createOwnBusiness = async (): Promise<TestResponse> =>
        testApp.request('POST', '/business', {
            name: 'Barbearia de teste',
            segment_type_id: (await SegmentsTypesEntity.findOne())?.dataValues.id,
        });

    it('cria uma vez só, mesmo com pedidos ao mesmo tempo', async () => {
        await createSegmentType();
        await testApp.login(await testApp.createUser(Permissions.Costumer));

        const responses = await Promise.all([createOwnBusiness(), createOwnBusiness()]);
        const again = await createOwnBusiness();

        expect(responses.map(({ status }) => status).sort()).toEqual([201, 400]);
        expect(again.status).toBe(400);
        expect(again.body.message).toBe('Usuário já possui comércio');
        expect(await BusinessEntity.count()).toBe(1);
    });

    it('só costumer cria', async () => {
        await createSegmentType();

        for (const permission of [Permissions.Client, Permissions.Admin]) {
            await testApp.login(await testApp.createUser(permission));
            expect((await createOwnBusiness()).status).toBe(403);
        }

        expect(await BusinessEntity.count()).toBe(0);
    });

    it('dado inválido ou falha no meio não deixa comércio', async () => {
        const segment_type_id = (await createSegmentType()).dataValues.id;
        await testApp.login(await testApp.createUser(Permissions.Costumer));

        for (const body of [
            {},
            { name: 'ab', segment_type_id },
            { name: 'Barbearia de teste', segment_type_id: {} },
            { name: 'Barbearia de teste', segment_type_id: randomUUID() },
        ]) {
            expect((await testApp.request('POST', '/business', body)).status).toBe(400);
        }

        jest.spyOn(BusinessSegmentsTypesEntity, 'create').mockRejectedValueOnce(
            new Error('falha simulada'),
        );

        expect((await createOwnBusiness()).status).toBe(500);
        expect(await BusinessEntity.count()).toBe(0);
    });

    it('o dono altera só o que enviou', async () => {
        const id = await loginWithBusiness();
        const data = {
            documents: '12.345.678/0001-90',
            address: 'Rua de teste, 10',
            city: 'São Paulo',
            state: 'SP',
            zip: '01000-000',
            photo: 'https://fotos.example.test/loja.jpg',
        };

        const response = await testApp.request('PUT', '/business', { ...data, user_id: null });

        expect(response.status).toBe(200);
        expect(response.body.resource).toMatchObject({ id, name: 'Comércio de teste', ...data });
        expect(response.body.resource.user_id).not.toBeNull();

        await testApp.request('PUT', '/business', { name: 'Outro nome' });

        expect((await BusinessEntity.findByPk(id))?.dataValues).toMatchObject({
            ...data,
            name: 'Outro nome',
        });
    });

    it.each([
        [{ zip: '01000000' }, 'CEP'],
        [{ documents: '12345678900' }, 'Documento'],
        [{ documents: null }, 'Documento'],
        [{ name: 'ab' }, 'Nome'],
        [{ address: 'a'.repeat(61) }, 'Endereço'],
        [{ city: {} }, 'Cidade'],
        [{ state: 'São Paulo' }, 'Estado'],
        [{ photo: 'loja.jpg' }, 'Foto'],
    ])('PUT /business com %j dá 400 e não grava', async (body, campo) => {
        const id = await loginWithBusiness();
        const before = (await BusinessEntity.findByPk(id))?.dataValues;
        const response = await testApp.request('PUT', '/business', { city: 'Santos', ...body });

        expect(response.status).toBe(400);
        expect(response.body.errors).toEqual([{ message: expect.any(String), campo }]);
        expect((await BusinessEntity.findByPk(id))?.dataValues).toEqual(before);
    });

    it('documento de outro comércio dá 400', async () => {
        const documents = '123.456.789-00';
        await BusinessEntity.create({ name: 'Outro comércio', documents });
        await loginWithBusiness();
        const response = await testApp.request('PUT', '/business', { documents });

        expect(response.status).toBe(400);
        expect(response.body.message).toBe('Documento já cadastrado');
    });

    it('client recebe 403 e quem não tem comércio recebe 400', async () => {
        await testApp.login(await testApp.createUser(Permissions.Client));
        expect((await testApp.request('PUT', '/business', { city: 'Santos' })).status).toBe(403);

        await testApp.login(await testApp.createUser(Permissions.Costumer));
        expect((await testApp.request('PUT', '/business', { city: 'Santos' })).status).toBe(400);
    });
});

describe('cadastro de segmentos', () => {
    it.each([Permissions.Client, Permissions.Costumer])('%s recebe 403', async (permission) => {
        await testApp.login(await testApp.createUser(permission));

        for (const url of ['/segments', '/segments/types']) {
            expect((await testApp.request('POST', url, { name: 'Beleza' })).status).toBe(403);
        }

        expect(await SegmentsEntity.count()).toBe(0);
    });

    it('admin cria segmento e tipo, e nome repetido dá 400', async () => {
        await testApp.login(await testApp.createUser(Permissions.Admin));

        const segment = await testApp.request('POST', '/segments', { name: 'Beleza' });
        const type = { name: 'Barbearia', segment_id: segment.body.resource.id };
        const segmentType = await testApp.request('POST', '/segments/types', type);

        expect(segment.status).toBe(201);
        expect(segmentType.status).toBe(201);
        expect(segmentType.body.resource).toMatchObject(type);

        const repeated = [
            await testApp.request('POST', '/segments', { name: 'Beleza' }),
            await testApp.request('POST', '/segments/types', type),
        ];

        expect(repeated.map(({ status }) => status)).toEqual([400, 400]);
        expect(repeated[0].body.message).toBe('Já existe um segmento com esse nome');
        expect(repeated[1].body.message).toBe('Já existe um tipo de segmento com esse nome');
    });

    it('nome vazio, longo demais ou segmento inexistente dá 400', async () => {
        const { segment_id } = (await createSegmentType()).dataValues;
        await testApp.login(await testApp.createUser(Permissions.Admin));

        for (const [url, body] of [
            ['/segments', {}],
            ['/segments', { name: '  ' }],
            ['/segments', { name: 'a'.repeat(21) }],
            ['/segments/types', { segment_id }],
            ['/segments/types', { name: 'a'.repeat(41), segment_id }],
            ['/segments/types', { name: 'Salão' }],
            ['/segments/types', { name: 'Salão', segment_id: {} }],
            ['/segments/types', { name: 'Salão', segment_id: randomUUID() }],
        ] as const) {
            expect((await testApp.request('POST', url, body)).status).toBe(400);
        }

        expect(await SegmentsEntity.count()).toBe(1);
        expect(await SegmentsTypesEntity.count()).toBe(1);
    });
});

describe('base', () => {
    it('o log troca de pasta quando o dia vira', () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'logs-'));
        jest.spyOn(console, 'log').mockImplementation();
        jest.useFakeTimers({ now: new Date(2026, 0, 31, 23, 59) });

        try {
            const logger = new Logger(directory);
            jest.setSystemTime(new Date(2026, 1, 1, 0, 1));
            logger.log('virou o dia', LogLevel.INFO);

            expect(fs.existsSync(path.join(directory, '2026', '02', '01', 'success.log'))).toBe(
                true,
            );
        } finally {
            jest.useRealTimers();
            fs.rmSync(directory, { recursive: true });
        }
    });

    it('os usuários de exemplo não entram em produção', async () => {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const seeder = require('../database/seeders/20241027135321-create-users');
        const bulkInsert = jest.fn();
        const environment = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';

        try {
            await expect(seeder.up({ bulkInsert })).rejects.toThrow('produção');
            expect(bulkInsert).not.toHaveBeenCalled();
        } finally {
            process.env.NODE_ENV = environment;
        }
    });
});
