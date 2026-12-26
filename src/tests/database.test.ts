import { QueryTypes, Sequelize } from 'sequelize';

const environment = { ...process.env };
let connections: Sequelize[] = [];

// A API e as migrations leem o ambiente ao carregar, cada uma no seu arquivo.
const connect = (DB_TLS: string, DB_TLS_VERIFY: string): void => {
    Object.assign(process.env, { DB_TLS, DB_TLS_VERIFY });

    jest.isolateModules(() => {
        /* eslint-disable @typescript-eslint/no-var-requires */
        const { sequelizeConnection } = require('../config/db/database');
        const migrationsConfig = require('../config/db/sequelize.config.js');

        connections = [sequelizeConnection, new Sequelize({ ...migrationsConfig, logging: false })];
    });
};

const getCipher = async (connection: Sequelize): Promise<string> => {
    const [{ Value }] = await connection.query<{ Value: string }>(
        'SHOW SESSION STATUS LIKE :name',
        { replacements: { name: 'Ssl_cipher' }, type: QueryTypes.SELECT },
    );

    return Value;
};

afterEach(async () => {
    await Promise.all(connections.map((connection) => connection.close()));
    process.env = { ...environment };
});

describe('TLS com o banco', () => {
    it.each(['', 'false'])('com DB_TLS "%s" a conexão segue sem TLS', async (value) => {
        connect(value, '');

        expect(await Promise.all(connections.map(getCipher))).toEqual(['', '']);
    });

    it('com DB_TLS recusa certificado que não é de confiança', async () => {
        connect('true', '');

        for (const connection of connections) {
            await expect(connection.authenticate()).rejects.toThrow(/self-signed certificate/);
        }
    });

    it('com DB_TLS_VERIFY=false cifra sem conferir o certificado', async () => {
        connect('true', 'false');

        for (const cipher of await Promise.all(connections.map(getCipher))) {
            expect(cipher).not.toBe('');
        }
    });
});
