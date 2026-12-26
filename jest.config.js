/* eslint-disable @typescript-eslint/no-var-requires */
require('dotenv').config({ path: '.env.testing' });

// Vazio, e não ausente, para o .env da aplicação não preencher: a API precisa subir sem o Google.
process.env.GOOGLE_CLIENT_ID = '';

/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/src'],
};
