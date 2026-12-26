import { randomUUID } from 'crypto';
import { Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { Logger } from '../config/logger/Logger';
import { authPermission } from '../middleware/AuthPermission';
import { BusinessEntity } from '../modules/business/entities/BusinessEntity';
import { BusinessSegmentsTypesEntity } from '../modules/business/entities/BusinessSegmentsTypes';
import { ProcedureCategoryEntity } from '../modules/procedures/entities/ProcedureCategoryEntity';
import { ProceduresEntity } from '../modules/procedures/entities/ProceduresEntity';
import { SegmentsEntity } from '../modules/segments/entities/SegmentsEntity';
import { SegmentsTypesEntity } from '../modules/segments/entities/SegmentsTypesEntity';
import { UserEntity } from '../modules/users/entities/UserEntity';
import { Permissions } from '../modules/users/interfaces/EnumPermissions';
import { LogLevel } from '../types/LogLevel';

import { TestApp } from './support/TestApp';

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
