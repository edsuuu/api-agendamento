import bcrypt from 'bcrypt';
import { randomInt, randomUUID } from 'crypto';
import { Server } from 'http';
import { AddressInfo } from 'net';

import { App } from '../../app';
import { sequelizeConnection } from '../../config/db/database';
import { UserEntity } from '../../modules/users/entities/UserEntity';
import { Permissions } from '../../modules/users/interfaces/EnumPermissions';

export interface TestResponse {
    status: number;
    contentType: string;
    setCookie: string;
    location: string;
    retryAfter: string;
    exposedHeaders: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    body: any;
}

export class TestApp {
    public static readonly password = 'senha-de-teste';
    public cookie = '';
    public csrfToken = '';
    private ip = '';
    private server!: Server;

    public async start(): Promise<void> {
        const { app } = new App();

        await new Promise<void>((resolve) => {
            this.server = app.listen(0, '127.0.0.1', resolve);
        });
    }

    public async stop(): Promise<void> {
        await new Promise((resolve) => this.server.close(resolve));
        await sequelizeConnection.close();
    }

    public async request(
        method: string,
        path: string,
        body?: unknown,
        headers: Record<string, string> = {},
    ): Promise<TestResponse> {
        const { port } = this.server.address() as AddressInfo;

        const response = await fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
            method,
            redirect: 'manual',
            headers: {
                'Content-Type': 'application/json',
                Cookie: this.cookie,
                'X-CSRF-Token': this.csrfToken,
                'X-Forwarded-For': this.ip,
                ...headers,
            },
            body: typeof body === 'string' ? body : JSON.stringify(body),
        });

        const setCookie = response.headers.get('set-cookie') ?? '';
        const sessionCookie = response.headers
            .getSetCookie()
            .find((cookie) => cookie.startsWith('sid='));

        if (sessionCookie) {
            this.cookie = sessionCookie.split(';')[0];
        }

        const text = await response.text();
        const contentType = response.headers.get('content-type') ?? '';

        return {
            status: response.status,
            contentType,
            setCookie,
            location: response.headers.get('location') ?? '',
            retryAfter: response.headers.get('retry-after') ?? '',
            exposedHeaders: response.headers.get('access-control-expose-headers') ?? '',
            body: contentType.includes('application/json') ? JSON.parse(text) : text,
        };
    }

    public async login(user: UserEntity, extra: object = {}): Promise<TestResponse> {
        const response = await this.request('POST', '/auth', {
            email: user.dataValues.email,
            password: TestApp.password,
            ...extra,
        });

        this.csrfToken = response.body.resource?.csrfToken ?? '';

        return response;
    }

    public async createUser(permission: Permissions): Promise<UserEntity> {
        return UserEntity.create({
            name: 'Pessoa de teste',
            email: `${randomUUID()}@example.test`,
            password: await bcrypt.hash(TestApp.password, 4),
            permission,
            api_key: randomUUID(),
        });
    }

    public async clean(): Promise<void> {
        const { database } = sequelizeConnection.config;

        if (!database?.endsWith('_test')) {
            throw new Error(`Recusado: o banco ${database} não termina em _test`);
        }

        for (const table of ['sessions', 'business', 'users', 'segments']) {
            await sequelizeConnection.getQueryInterface().bulkDelete(table, {});
        }

        this.cookie = '';
        this.csrfToken = '';
        this.ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
    }
}
