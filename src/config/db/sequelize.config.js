/* eslint-disable @typescript-eslint/no-var-requires */
// acesso ao banco pro sequelize rodar as migrations e seeders
require('dotenv').config();

const hasTls = !['', 'false'].includes(process.env.DB_TLS ?? '');

module.exports = {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASENAME,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'mysql',
    // Só na própria máquina: em banco remoto a chave viria pela rede e a senha exige TLS.
    dialectOptions: {
        allowPublicKeyRetrieval: ['127.0.0.1', 'localhost'].includes(process.env.DB_HOST),
        // O mysql2 só confere o nome do servidor no certificado com verifyIdentity.
        ssl: hasTls && {
            rejectUnauthorized: process.env.DB_TLS_VERIFY !== 'false',
            verifyIdentity: process.env.DB_TLS_VERIFY !== 'false',
        },
    },
};
