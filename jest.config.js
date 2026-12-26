/* eslint-disable @typescript-eslint/no-var-requires */
require('dotenv').config({ path: '.env.testing' });

// Vazio, e não ausente, para o .env da aplicação não preencher: a API precisa subir sem o Google.
process.env.GOOGLE_CLIENT_ID = '';
process.env.WHITELIST1 = 'http://front.test';
// Cada teste usa um IP próprio em X-Forwarded-For, para o limite de tentativas não passar de um para outro.
process.env.TRUST_PROXY = '1';

/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/src'],
};
