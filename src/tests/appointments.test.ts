import { randomUUID } from 'crypto';

import { sequelizeConnection } from '../config/db/database';
import { AppointmentsEntity } from '../modules/appointments/entities/AppointmentsEntity';
import { BusinessHoursEntity } from '../modules/appointments/entities/BusinessHoursEntity';
import { AppointmentStatus } from '../modules/appointments/interfaces/EnumAppointmentStatus';
import { AppointmentsRepository } from '../modules/appointments/repository/AppointmentsRepository';
import { BusinessEntity } from '../modules/business/entities/BusinessEntity';
import { ProceduresEntity } from '../modules/procedures/entities/ProceduresEntity';
import { Permissions } from '../modules/users/interfaces/EnumPermissions';

import { TestApp, TestResponse } from './support/TestApp';

type Session = Record<string, string>;
type Period = [weekday: number, opens_at: string, closes_at: string];

const testApp = new TestApp();
const monday = '2035-01-01';
const tuesday = '2035-01-02';
const invalidBody = { errors: [{ message: expect.any(String), campo: expect.any(String) }] };

const loginAs = async (
    permission: Permissions,
): Promise<{ session: Session; id: string | undefined }> => {
    const user = await testApp.createUser(permission);
    testApp.cookie = '';
    await testApp.login(user);

    return {
        session: { Cookie: testApp.cookie, 'X-CSRF-Token': testApp.csrfToken },
        id: user.dataValues.id,
    };
};

const createShop = async (
    periods: Period[] = [[1, '09:00', '12:00']],
    { duration = 60, state = 'SP' } = {},
): Promise<{ businessId: string; procedureId: string; owner: Session }> => {
    const { session, id } = await loginAs(Permissions.Costumer);
    const business = await BusinessEntity.create({ name: 'Barbearia', user_id: id, state });
    const businessId = business.dataValues.id;
    const procedure = await ProceduresEntity.create({
        name: 'Corte',
        description: 'Corte na tesoura',
        price: 50,
        duration,
        business_id: businessId,
    });

    await BusinessHoursEntity.bulkCreate(
        periods.map(([weekday, opens_at, closes_at]) => ({
            business_id: businessId,
            weekday,
            opens_at,
            closes_at,
        })),
    );

    return { businessId, procedureId: procedure.dataValues.id, owner: session };
};

const at = (time: string, date = monday, offset = '-03:00'): string =>
    `${date}T${time}:00${offset}`;

const book = (
    session: Session,
    procedure_id: string,
    starts_at: string,
    extra: object = {},
): Promise<TestResponse> =>
    testApp.request('POST', '/appointments', { procedure_id, starts_at, ...extra }, session);

const reschedule = (session: Session, id: string, starts_at: string): Promise<TestResponse> =>
    testApp.request('PUT', `/appointments/${id}`, { starts_at }, session);

const setStatus = (session: Session, id: string, status: string): Promise<TestResponse> =>
    testApp.request('PUT', `/appointments/${id}/status`, { status }, session);

const list = (session: Session, query: string): Promise<TestResponse> =>
    testApp.request('GET', `/appointments?${query}`, undefined, session);

const getSlots = async (procedureId: string, date = monday): Promise<string[]> => {
    const response = await testApp.request(
        'GET',
        `/appointments/slots?procedure_id=${procedureId}&date=${date}`,
    );
    expect(response.status).toBe(200);

    return response.body.resource;
};

const getTimes = async (procedureId: string, date = monday): Promise<string[]> =>
    (await getSlots(procedureId, date)).map((slot) => slot.slice(11, 16));

const moveToPast = (id: string): Promise<unknown> =>
    AppointmentsEntity.update(
        { starts_at: new Date(Date.now() - 60_000), ends_at: new Date(Date.now() + 60_000) },
        { where: { id } },
    );

const statusesOf = (responses: TestResponse[]): number[] =>
    responses.map(({ status }) => status).sort();

beforeAll(() => testApp.start());
beforeEach(() => testApp.clean());
afterEach(() => jest.restoreAllMocks());
afterAll(() => testApp.stop());

describe('horário de funcionamento', () => {
    const replace = (session: Session, periods: unknown): Promise<TestResponse> =>
        testApp.request('PUT', '/business-hours', { periods }, session);

    it('troca a semana inteira e aceita mais de um período por dia', async () => {
        const { businessId, owner } = await createShop();
        const periods = [
            { weekday: 1, opens_at: '13:00', closes_at: '24:00' },
            { weekday: 1, opens_at: '08:30', closes_at: '12:00' },
            { weekday: 0, opens_at: '10:00', closes_at: '14:00' },
        ];
        const replaced = await replace(owner, periods);

        expect(replaced.status).toBe(200);
        expect(replaced.body.resource).toEqual({
            time_zone: 'America/Sao_Paulo',
            periods: [periods[2], periods[1], periods[0]],
        });

        const read = await testApp.request('GET', `/business-hours/${businessId}`, undefined, {
            Cookie: '',
        });

        expect(read.body.resource).toEqual(replaced.body.resource);
        expect((await replace(owner, [])).body.resource.periods).toEqual([]);
    });

    it.each([
        ['nada', undefined],
        ['texto', 'segunda'],
        ['item nulo', [null]],
        ['dia 7', [{ weekday: 7, opens_at: '09:00', closes_at: '12:00' }]],
        ['dia em texto', [{ weekday: '1', opens_at: '09:00', closes_at: '12:00' }]],
        ['hora sem zero', [{ weekday: 1, opens_at: '9:00', closes_at: '12:00' }]],
        ['abre às 24:00', [{ weekday: 1, opens_at: '24:00', closes_at: '24:00' }]],
        ['fecha antes de abrir', [{ weekday: 1, opens_at: '22:00', closes_at: '02:00' }]],
        ['abre e fecha junto', [{ weekday: 1, opens_at: '09:00', closes_at: '09:00' }]],
        [
            'sobreposto',
            [
                { weekday: 1, opens_at: '11:59', closes_at: '18:00' },
                { weekday: 1, opens_at: '09:00', closes_at: '12:00' },
            ],
        ],
    ])('recusa %s e mantém o que havia', async (_name, periods) => {
        const { owner } = await createShop();
        const response = await replace(owner, periods);

        expect(response.status).toBe(400);
        expect(response.body).toEqual(invalidBody);
        expect(await BusinessHoursEntity.count()).toBe(1);
    });

    it('só o comércio altera, e só o dele', async () => {
        const first = await createShop();
        const second = await createShop();
        const { session: client } = await loginAs(Permissions.Client);
        const { session: admin } = await loginAs(Permissions.Admin);

        expect((await replace({ Cookie: '' }, [])).status).toBe(401);
        expect((await replace(client, [])).status).toBe(403);
        expect((await replace(admin, [])).status).toBe(400);
        expect((await replace(second.owner, [])).status).toBe(200);
        expect(await BusinessHoursEntity.count({ where: { business_id: first.businessId } })).toBe(
            1,
        );
        expect((await testApp.request('GET', `/business-hours/${randomUUID()}`)).status).toBe(404);
    });
});

describe('horários livres', () => {
    it('respeita os períodos e a duração, de 15 em 15 minutos', async () => {
        const { procedureId } = await createShop([
            [1, '09:00', '10:30'],
            [1, '14:00', '15:00'],
        ]);

        expect(await getSlots(procedureId)).toEqual([
            at('09:00'),
            at('09:15'),
            at('09:30'),
            at('14:00'),
        ]);
        expect(await getSlots(procedureId, tuesday)).toEqual([]);
    });

    it('junta períodos que se encostam', async () => {
        const { procedureId } = await createShop([
            [1, '09:00', '09:30'],
            [1, '09:30', '10:15'],
        ]);

        expect(await getTimes(procedureId)).toEqual(['09:00', '09:15']);
    });

    it('serviço maior que o período não tem horário', async () => {
        const { procedureId } = await createShop([[1, '09:00', '12:00']], { duration: 181 });

        expect(await getSlots(procedureId)).toEqual([]);
    });

    it('duração quebrada arredonda para cima', async () => {
        const { procedureId } = await createShop([[1, '09:00', '09:45']], { duration: 30.5 });

        expect(await getTimes(procedureId)).toEqual(['09:00']);
    });

    it('tira só o que está ocupado, e devolve o que foi cancelado', async () => {
        const { procedureId, owner } = await createShop([[1, '09:00', '12:00']]);
        const booked = await book(owner, procedureId, at('10:00'), { client_name: 'Nina Sales' });

        expect(await getTimes(procedureId)).toEqual(['09:00', '11:00']);

        await setStatus(owner, booked.body.resource.id, AppointmentStatus.Canceled);

        expect(await getTimes(procedureId)).toHaveLength(9);
    });

    it('o que está marcado num comércio não ocupa o outro', async () => {
        const first = await createShop();
        const second = await createShop();
        await book(first.owner, first.procedureId, at('10:00'), { client_name: 'Nina Sales' });

        expect(await getTimes(second.procedureId)).toHaveLength(9);
    });

    it('hoje, só o que ainda não passou', async () => {
        const { procedureId } = await createShop();
        jest.spyOn(Date, 'now').mockReturnValue(Date.parse(at('10:15')));

        expect(await getTimes(procedureId)).toEqual(['10:30', '10:45', '11:00']);
    });

    it.each([
        'date=2035-01-01',
        'procedure_id=x',
        'procedure_id=x&date=2035-02-30',
        'procedure_id=x&date=01/01/2035',
        'procedure_id=x&date=0001-01-01',
        'procedure_id[]=x&date=2035-01-01',
    ])('recusa %s', async (query) => {
        expect((await testApp.request('GET', `/appointments/slots?${query}`)).status).toBe(400);
    });

    it('procedimento que não existe dá 404', async () => {
        const path = `/appointments/slots?procedure_id=${randomUUID()}&date=${monday}`;

        expect((await testApp.request('GET', path)).status).toBe(404);
    });
});

describe('fuso do negócio e virada do dia', () => {
    it.each([
        ['SP', '-03:00', 'America/Sao_Paulo', '12:00'],
        ['am', '-04:00', 'America/Manaus', '13:00'],
        ['AC', '-05:00', 'America/Rio_Branco', '14:00'],
    ])('em %s, 09:00 é às 09:00 de lá', async (state, offset, time_zone, utc) => {
        const { procedureId, owner } = await createShop([[1, '09:00', '10:00']], { state });

        expect(await getSlots(procedureId)).toEqual([at('09:00', monday, offset)]);

        const booked = await book(owner, procedureId, `${monday}T${utc}:00Z`, {
            client_name: 'Nina Sales',
        });

        expect(booked.status).toBe(201);
        expect(booked.body.resource).toMatchObject({
            starts_at: at('09:00', monday, offset),
            ends_at: at('10:00', monday, offset),
            time_zone,
        });
    });

    it('atendimento passa da meia-noite e ocupa o começo do dia seguinte', async () => {
        const { procedureId, owner } = await createShop([
            [1, '23:00', '24:00'],
            [2, '00:00', '01:30'],
        ]);

        expect(await getTimes(procedureId)).toEqual(['23:00', '23:15', '23:30', '23:45']);
        expect(await getTimes(procedureId, tuesday)).toEqual(['00:00', '00:15', '00:30']);

        const booked = await book(owner, procedureId, at('23:30'), { client_name: 'Nina Sales' });

        expect(booked.body.resource.ends_at).toBe(at('00:30', tuesday));
        expect(await getTimes(procedureId)).toEqual([]);
        expect(await getTimes(procedureId, tuesday)).toEqual(['00:30']);
    });

    it('a listagem usa o dia do comércio, não o de UTC', async () => {
        const { procedureId, owner } = await createShop([[1, '22:00', '24:00']]);
        const booked = await book(owner, procedureId, at('22:30'), { client_name: 'Nina Sales' });
        const row = await AppointmentsEntity.findByPk(booked.body.resource.id);

        expect(row?.dataValues.starts_at.toISOString()).toBe('2035-01-02T01:30:00.000Z');
        expect((await list(owner, `from=${monday}&to=${monday}`)).body.resource.total).toBe(1);
        expect((await list(owner, `from=${tuesday}&to=${tuesday}`)).body.resource.total).toBe(0);
    });
});

describe('marcar', () => {
    it('cliente marca para si, com o nome e o preço do momento', async () => {
        const { procedureId, businessId } = await createShop();
        const { session, id } = await loginAs(Permissions.Client);
        const booked = await book(session, procedureId, at('09:00'), {
            client_name: 'Outro nome',
            client_id: randomUUID(),
            status: AppointmentStatus.Confirmed,
        });

        expect(booked.status).toBe(201);
        expect(booked.body.resource).toEqual({
            id: expect.any(String),
            status: AppointmentStatus.Scheduled,
            starts_at: at('09:00'),
            ends_at: at('10:00'),
            time_zone: 'America/Sao_Paulo',
            client_name: 'Pessoa de teste',
            business: { id: businessId, name: 'Barbearia' },
            procedure: { id: procedureId, name: 'Corte', price: '50.00' },
        });
        expect((await AppointmentsEntity.findOne())?.dataValues.client_id).toBe(id);
    });

    it('comércio marca para quem não tem conta, informando o nome', async () => {
        const { procedureId, owner } = await createShop();

        expect((await book(owner, procedureId, at('09:00'))).status).toBe(400);
        expect(
            (await book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' })).body
                .resource.client_name,
        ).toBe('Nina Sales');
        expect((await AppointmentsEntity.findOne())?.dataValues.client_id).toBeNull();
    });

    it.each([
        ['fora do funcionamento', at('08:45')],
        ['terminando depois de fechar', at('11:15')],
        ['fora do intervalo de 15 minutos', at('09:07')],
        ['com segundos', `${monday}T09:00:30-03:00`],
        ['em dia fechado', at('09:00', tuesday)],
        ['no passado', at('09:00', '2024-01-01')],
    ])('%s dá 409', async (_name, starts_at) => {
        const { procedureId } = await createShop();
        const { session } = await loginAs(Permissions.Client);
        const response = await book(session, procedureId, starts_at);

        expect(response.status).toBe(409);
        expect(response.body.message).toBe('Horário indisponível');
        expect(await AppointmentsEntity.count()).toBe(0);
    });

    it.each([
        undefined,
        null,
        1,
        monday,
        `${monday}T09:00:00`,
        '2035-02-30T09:00:00-03:00',
        '0001-01-01T09:00:00Z',
        '9999-12-31T23:59:59-12:00',
        { a: 1 },
    ])('horário %p dá 400', async (starts_at) => {
        const { procedureId } = await createShop();
        const { session } = await loginAs(Permissions.Client);
        const response = await testApp.request(
            'POST',
            '/appointments',
            { procedure_id: procedureId, starts_at },
            session,
        );

        expect(response.status).toBe(400);
        expect(response.body).toEqual(invalidBody);
    });

    it('sem sessão, sem CSRF, sem comércio ou com procedimento de outro comércio não marca', async () => {
        const first = await createShop();
        const second = await createShop();
        const { session: admin } = await loginAs(Permissions.Admin);
        const extra = { client_name: 'Nina Sales' };
        const attempt = (session: Session): Promise<TestResponse> =>
            book(session, first.procedureId, at('09:00'), extra);

        expect((await attempt({ Cookie: '' })).status).toBe(401);
        expect((await attempt({ ...first.owner, 'X-CSRF-Token': '' })).status).toBe(403);
        expect((await attempt(admin)).status).toBe(400);
        expect((await attempt(second.owner)).status).toBe(404);
        expect((await book(first.owner, randomUUID(), at('09:00'), extra)).status).toBe(404);
        expect((await book(first.owner, { a: 1 } as never, at('09:00'), extra)).status).toBe(400);
        expect(await AppointmentsEntity.count()).toBe(0);
    });

    it('falha do banco responde 500 e solta a trava', async () => {
        const { procedureId, owner } = await createShop();
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        jest.spyOn(AppointmentsRepository.prototype, 'createAppointment').mockRejectedValueOnce(
            new Error('falha simulada'),
        );
        const attempt = (): Promise<TestResponse> =>
            book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' });
        const failed = await attempt();

        expect(failed.status).toBe(500);
        expect(failed.body.message).toBe('Erro ao marcar horário');
        expect((await attempt()).status).toBe(201);
    });

    it('apagar o procedimento não apaga o que está marcado', async () => {
        const { procedureId, owner } = await createShop();
        const booked = await book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' });
        const deleted = await testApp.request(
            'DELETE',
            `/procedures/delete/${procedureId}`,
            undefined,
            owner,
        );

        expect(deleted.status).toBe(200);

        const moved = await reschedule(owner, booked.body.resource.id, at('10:00'));

        expect(moved.status).toBe(200);
        expect(moved.body.resource).toMatchObject({
            ends_at: at('11:00'),
            procedure: { id: null, name: 'Corte', price: '50.00' },
        });
    });
});

describe('pedidos ao mesmo tempo', () => {
    it('dez clientes no mesmo horário: um marca, nove recebem 409', async () => {
        const { procedureId } = await createShop([
            [1, '09:00', '12:00'],
            [2, '09:00', '12:00'],
            [3, '09:00', '12:00'],
        ]);
        const clients: Session[] = [];

        for (let index = 0; index < 10; index++) {
            clients.push((await loginAs(Permissions.Client)).session);
        }

        for (const date of [monday, tuesday, '2035-01-03']) {
            const responses = await Promise.all(
                clients.map((session) => book(session, procedureId, at('09:00', date))),
            );

            expect(statusesOf(responses)).toEqual([201, ...Array(9).fill(409)]);
            expect(await AppointmentsEntity.count({ where: { starts_on: date } })).toBe(1);
        }
    });

    it('inícios diferentes que se cruzam: só um entra', async () => {
        const { procedureId, owner } = await createShop();
        const responses = await Promise.all(
            ['09:00', '09:15', '09:30', '09:45'].map((time) =>
                book(owner, procedureId, at(time), { client_name: 'Nina Sales' }),
            ),
        );

        expect(statusesOf(responses)).toEqual([201, 409, 409, 409]);
        expect(await AppointmentsEntity.count()).toBe(1);
    });

    it('marcar e remarcar disputam o mesmo horário: só um fica', async () => {
        const { procedureId, owner } = await createShop();
        const extra = { client_name: 'Nina Sales' };
        const first = await book(owner, procedureId, at('09:00'), extra);
        const second = await book(owner, procedureId, at('10:00'), extra);
        const responses = await Promise.all([
            reschedule(owner, first.body.resource.id, at('11:00')),
            reschedule(owner, second.body.resource.id, at('11:00')),
            book(owner, procedureId, at('11:00'), extra),
        ]);

        expect(responses.filter(({ status }) => status < 300)).toHaveLength(1);
        expect(responses.filter(({ status }) => status === 409)).toHaveLength(2);
        expect(
            await AppointmentsEntity.count({ where: { starts_at: new Date(at('11:00')) } }),
        ).toBe(1);
    });

    it('confirmar e cancelar juntos: a segunda mudança vê a primeira', async () => {
        const { procedureId, owner } = await createShop();
        const { id } = (await book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' }))
            .body.resource;
        const [confirmed, canceled] = await Promise.all([
            setStatus(owner, id, AppointmentStatus.Confirmed),
            setStatus(owner, id, AppointmentStatus.Canceled),
        ]);

        expect(canceled.status).toBe(200);
        expect([200, 409]).toContain(confirmed.status);
        expect((await AppointmentsEntity.findByPk(id))?.dataValues.status).toBe(
            AppointmentStatus.Canceled,
        );
    });

    it('quem chega espera a transação aberta e enxerga o que ela gravou', async () => {
        const { procedureId, businessId, owner } = await createShop();
        const transaction = await sequelizeConnection.transaction();
        let pending: Promise<TestResponse>;

        try {
            await BusinessEntity.findByPk(businessId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            pending = book(owner, procedureId, at('09:30'), { client_name: 'Nina Sales' });

            const outcome = await Promise.race([
                pending.then(() => 'respondeu'),
                new Promise((resolve) => setTimeout(resolve, 700, 'esperando')),
            ]);
            expect(outcome).toBe('esperando');

            await AppointmentsEntity.create(
                {
                    business_id: businessId,
                    client_name: 'Lia Prado',
                    procedure_name: 'Corte',
                    price: 50,
                    starts_on: monday,
                    starts_at: new Date(at('09:00')),
                    ends_at: new Date(at('10:00')),
                },
                { transaction },
            );
        } finally {
            await transaction.commit();
        }

        expect((await pending).status).toBe(409);
        expect(await AppointmentsEntity.count()).toBe(1);
    });
});

describe('mudanças de estado', () => {
    const { Scheduled, Confirmed, Completed, Canceled, NoShow } = AppointmentStatus;
    const targets = [Confirmed, Completed, Canceled, NoShow];
    const allowed: Record<string, string[]> = {
        [Scheduled]: targets,
        [Confirmed]: [Completed, Canceled, NoShow],
        [Completed]: [],
        [Canceled]: [],
        [NoShow]: [],
    };

    it.each(Object.keys(allowed))('de %s só vai para o que a regra permite', async (from) => {
        const { procedureId, owner } = await createShop();
        const { id } = (await book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' }))
            .body.resource;
        await moveToPast(id);

        for (const target of targets) {
            await AppointmentsEntity.update({ status: from }, { where: { id } });
            const response = await setStatus(owner, id, target);
            const isAllowed = allowed[from].includes(target);

            expect([target, response.status]).toEqual([target, isAllowed ? 200 : 409]);
            expect((await AppointmentsEntity.findByPk(id))?.dataValues.status).toBe(
                isAllowed ? target : from,
            );
        }

        await AppointmentsEntity.update({ status: from }, { where: { id } });
        expect((await reschedule(owner, id, at('11:00'))).status).toBe(
            [Scheduled, Confirmed].includes(from as AppointmentStatus) ? 200 : 409,
        );
    });

    it('concluir e marcar falta só depois da hora marcada', async () => {
        const { procedureId, owner } = await createShop();
        const { id } = (await book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' }))
            .body.resource;

        expect((await setStatus(owner, id, Completed)).status).toBe(409);
        expect((await setStatus(owner, id, NoShow)).status).toBe(409);
        await moveToPast(id);
        expect((await setStatus(owner, id, NoShow)).body.resource.status).toBe(NoShow);
    });

    it.each([undefined, 'scheduled', 'outro', ['canceled'], null])(
        'estado %p dá 400',
        async (status) => {
            const { owner } = await createShop();
            const response = await testApp.request(
                'PUT',
                `/appointments/${randomUUID()}/status`,
                { status },
                owner,
            );

            expect(response.status).toBe(400);
        },
    );

    it('remarcar volta o confirmado para marcado, solta o horário antigo e aceita cruzar consigo', async () => {
        const { procedureId, owner } = await createShop();
        const { id } = (await book(owner, procedureId, at('09:00'), { client_name: 'Nina Sales' }))
            .body.resource;
        await setStatus(owner, id, Confirmed);
        const moved = await reschedule(owner, id, at('09:30'));

        expect(moved.status).toBe(200);
        expect(moved.body.resource).toMatchObject({
            id,
            status: Scheduled,
            starts_at: at('09:30'),
            ends_at: at('10:30'),
        });

        await reschedule(owner, id, at('11:00'));
        expect(await getTimes(procedureId)).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00']);
        expect((await reschedule(owner, id, at('12:00'))).status).toBe(409);
        expect((await reschedule(owner, id, 'amanhã')).status).toBe(400);
        expect((await AppointmentsEntity.findByPk(id))?.dataValues.starts_at).toEqual(
            new Date(at('11:00')),
        );
    });
});

describe('quem pode o quê', () => {
    const { Confirmed, Completed, Canceled, NoShow } = AppointmentStatus;

    it('cliente remarca e cancela o próprio, e não confirma, conclui nem marca falta', async () => {
        const { procedureId } = await createShop();
        const { session } = await loginAs(Permissions.Client);
        const { id } = (await book(session, procedureId, at('09:00'))).body.resource;

        for (const status of [Confirmed, Completed, NoShow]) {
            expect((await setStatus(session, id, status)).status).toBe(403);
        }

        expect((await reschedule(session, id, at('10:00'))).status).toBe(200);
        expect((await setStatus(session, id, Canceled)).status).toBe(200);
    });

    it('depois que o horário começa, o cliente não remarca nem cancela', async () => {
        const { procedureId, owner } = await createShop();
        const { session } = await loginAs(Permissions.Client);
        const { id } = (await book(session, procedureId, at('09:00'))).body.resource;
        await moveToPast(id);

        expect((await reschedule(session, id, at('10:00'))).status).toBe(409);
        expect((await setStatus(session, id, Canceled)).status).toBe(409);
        expect((await setStatus(owner, id, Canceled)).status).toBe(200);
    });

    it('outro comércio e outro cliente recebem 404 e não veem nada na lista', async () => {
        const first = await createShop();
        const second = await createShop();
        const { session: client } = await loginAs(Permissions.Client);
        const { session: stranger } = await loginAs(Permissions.Client);
        const { id } = (await book(client, first.procedureId, at('09:00'))).body.resource;
        const period = `from=${monday}&to=${monday}`;

        for (const session of [second.owner, stranger]) {
            expect((await reschedule(session, id, at('10:00'))).status).toBe(404);
            expect((await setStatus(session, id, Canceled)).status).toBe(404);
            expect((await list(session, period)).body.resource).toMatchObject({
                items: [],
                total: 0,
            });
        }

        for (const session of [first.owner, client]) {
            expect((await list(session, period)).body.resource.items).toMatchObject([
                { id, starts_at: at('09:00'), status: AppointmentStatus.Scheduled },
            ]);
        }

        const { session: admin } = await loginAs(Permissions.Admin);

        expect((await list(admin, period)).status).toBe(400);
        expect((await setStatus(admin, id, Canceled)).status).toBe(400);
        expect((await list({ Cookie: '' }, period)).status).toBe(401);
        expect((await setStatus({ Cookie: '' }, id, Canceled)).status).toBe(401);
    });
});

describe('listagem por período', () => {
    it('pagina em ordem de horário, sem repetir nem pular', async () => {
        const { procedureId, owner } = await createShop([
            [1, '09:00', '12:00'],
            [2, '09:00', '12:00'],
        ]);

        for (const starts_at of [at('09:00', tuesday), at('11:00'), at('09:00'), at('10:00')]) {
            await book(owner, procedureId, starts_at, { client_name: 'Nina Sales' });
        }

        const period = `from=${monday}&to=${tuesday}`;
        const pages = await Promise.all(
            [1, 2, 3].map((page) => list(owner, `${period}&page=${page}&per_page=3`)),
        );
        const startsOf = ({ body }: TestResponse): string[] =>
            body.resource.items.map(({ starts_at }: { starts_at: string }) => starts_at);

        expect(pages.map(startsOf)).toEqual([
            [at('09:00'), at('10:00'), at('11:00')],
            [at('09:00', tuesday)],
            [],
        ]);
        expect(pages[0].body.resource).toMatchObject({ page: 1, per_page: 3, total: 4 });
        expect((await list(owner, `from=${tuesday}&to=${tuesday}`)).body.resource).toMatchObject({
            page: 1,
            per_page: 20,
            total: 1,
        });
    });

    it.each([
        '',
        `from=${monday}`,
        `from=${tuesday}&to=${monday}`,
        `from=${monday}&to=2035-13-01`,
        `from=${monday}&to=${monday}&page=0`,
        `from=${monday}&to=${monday}&page=a`,
        `from=${monday}&to=${monday}&per_page=101`,
        `from=${monday}&to=${monday}&page=1&page=2`,
    ])('recusa "%s"', async (query) => {
        const { owner } = await createShop();

        expect((await list(owner, query)).status).toBe(400);
    });
});
