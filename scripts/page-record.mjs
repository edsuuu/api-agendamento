// Grava uma sessão contra a API no ar e reescreve os blocos <!-- rec:nome --> da página.
// Com --check, falha se o que está na página diferir da gravação nova.
// Precisa do banco recém-criado e semeado: roda uma vez por banco.
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

import mysql from 'mysql2/promise';

const page = new URL('../page/index.html', import.meta.url);
const prefix = '/api/v1';
const api = `http://127.0.0.1:${process.env.PORT || 3000}`;
const password = 'senha-de-exemplo';
const derived = [];

const escapeHtml = (text) =>
    String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const mark = (text) =>
    derived.reduce(
        (html, value) => html.replaceAll(value, `<span class="sid">${value}</span>`),
        escapeHtml(text),
    );

async function send(method, path, { sid, csrf, body } = {}) {
    const headers = {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(sid && { Cookie: `sid=${sid}` }),
        ...(csrf && { 'X-CSRF-Token': csrf }),
    };
    const response = await fetch(`${api}${prefix}${path}`, {
        method,
        headers,
        body: body && JSON.stringify(body),
    });

    return {
        method,
        path: `${prefix}${path}`,
        headers,
        body,
        status: response.status,
        statusText: response.statusText,
        cookie: response.headers.getSetCookie()[0],
        retryAfter: response.headers.get('retry-after'),
        json: await response.json(),
    };
}

function expectStatus(exchange, status) {
    const { method, path, json } = exchange;
    assert.equal(exchange.status, status, `${method} ${path}: ${JSON.stringify(json)}`);

    return exchange;
}

function renderRequest({ method, path, headers, body }) {
    const lines = Object.entries(headers).map(([name, value]) => `${name}: ${value}`);
    const text = [` ${path}`, ...lines, ...(body ? ['', JSON.stringify(body, null, 2)] : [])];

    return `<b>${method}</b>${mark(text.join('\n'))}`;
}

function renderResponse({ status, statusText, cookie, retryAfter, json }) {
    const text = [
        '',
        ...(cookie ? [`Set-Cookie: ${cookie}`] : []),
        ...(retryAfter ? [`Retry-After: ${retryAfter}`] : []),
        '',
        JSON.stringify(json, null, 2),
    ];

    return `<b>HTTP/1.1 ${status} ${statusText}</b>${mark(text.join('\n'))}`;
}

function renderStep(who, { method, path, status, json }) {
    const kind = status >= 400 ? ' class="no"' : '';

    return `<li><span>${who}</span><code><b>${method}</b> ${path}</code><strong${kind}>${status}</strong><span>${escapeHtml(json.message)}</span></li>`;
}

async function login(email) {
    const exchange = expectStatus(
        await send('POST', '/auth', { body: { email, password } }),
        200,
    );
    const sid = exchange.cookie.match(/^sid=([^;]+)/)[1];

    return { exchange, sid, csrf: exchange.json.resource.csrfToken };
}

async function readTokenHash(sid) {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_DATABASENAME,
        allowPublicKeyRetrieval: true,
    });
    const hash = createHash('sha256').update(sid).digest('hex');
    const [rows] = await connection.query('SELECT token_hash FROM sessions WHERE token_hash = ?', [
        hash,
    ]);
    await connection.end();
    assert.equal(rows.length, 1, 'o SHA-256 do sid não está na tabela sessions');

    return rows[0].token_hash;
}

async function record() {
    const types = expectStatus(await send('GET', '/segments/types'), 200);
    const barber = types.json.resource.find(({ name }) => name === 'Barbearia');

    const register = (name, email, business) =>
        send('POST', '/users/business', {
            body: { name, email, password, name_business: business, segment_type_id: barber.id },
        });

    const registered = expectStatus(
        await register('Rafa Monteiro', 'rafa@example.com', 'Barbearia Aurora'),
        201,
    );

    const { exchange: logged, sid, csrf } = await login('rafa@example.com');
    const hash = await readTokenHash(sid);
    const hmac = createHmac('sha256', process.env.SESSION_SECRET).update(sid).digest('hex');
    assert.equal(csrf, hmac, 'o csrfToken não é o HMAC do sid');
    derived.push(sid, hash, csrf);

    const procedure = {
        name: 'Corte de cabelo',
        description: 'Máquina ou tesoura',
        duration: 30,
        price: 50,
    };
    const refused = expectStatus(
        await send('POST', '/procedures/create', { sid, body: procedure }),
        403,
    );
    const created = expectStatus(
        await send('POST', '/procedures/create', { sid, csrf, body: procedure }),
        201,
    );

    expectStatus(await register('Lia Prado', 'lia@example.com', 'Barbearia Boreal'), 201);
    const lia = await login('lia@example.com');
    derived.push(lia.sid, lia.csrf);
    const other = expectStatus(
        await send('PUT', `/procedures/edit/${created.json.resource.id}`, {
            sid: lia.sid,
            csrf: lia.csrf,
            body: { price: 1 },
        }),
        404,
    );
    const { businessId } = logged.json.resource.user;
    expectStatus(await send('GET', `/procedures/${businessId}`), 200);

    expectStatus(
        await send('POST', '/users/client', {
            body: { name: 'Nina Sales', email: 'nina@example.com', password },
        }),
        201,
    );
    const attempts = [];

    for (const status of [401, 401, 401, 401, 401, 429]) {
        const body = { email: 'nina@example.com', password: 'senha-errada' };
        attempts.push(expectStatus(await send('POST', '/auth', { body }), status));
    }

    const limited = attempts.at(-1);

    const before = expectStatus(await send('GET', '/auth/session', { sid }), 200);
    const logout = expectStatus(await send('POST', '/auth/logout', { sid, csrf }), 200);
    const after = expectStatus(await send('GET', '/auth/session', { sid }), 401);

    const phone = await login('rafa@example.com');
    const laptop = await login('rafa@example.com');
    const changed = expectStatus(
        await send('PUT', '/users/me/password', {
            sid: phone.sid,
            csrf: phone.csrf,
            body: { current_password: password, new_password: 'outra-senha-de-exemplo' },
        }),
        200,
    );
    const kept = expectStatus(await send('GET', '/auth/session', { sid: phone.sid }), 200);
    const dropped = expectStatus(await send('GET', '/auth/session', { sid: laptop.sid }), 401);

    const google = expectStatus(await send('GET', '/auth/google'), 503);

    const { GITHUB_REPOSITORY, GITHUB_RUN_ID, RECORDED_SHA = '' } = process.env;
    const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

    return {
        'opening-request': `<b>POST</b> ${logged.path} ${escapeHtml(JSON.stringify(logged.body)).replaceAll(',', ',<wbr>')}`,
        cookie: `Set-Cookie: ${mark(logged.cookie)}`,
        'status-register': registered.status,
        'status-login': logged.status,
        'status-refused': refused.status,
        'status-created': created.status,
        'status-other': other.status,
        'status-limit': limited.status,
        'status-before': before.status,
        'status-after': after.status,
        segment: `<b>GET</b> ${types.path}\n${barber.name}: ${barber.id}`,
        'register-request': renderRequest(registered),
        'register-response': renderResponse(registered),
        'login-request': renderRequest(logged),
        'login-response': renderResponse(logged),
        sid,
        hash,
        csrf,
        'refused-request': renderRequest(refused),
        'refused-response': renderResponse(refused),
        'created-request': renderRequest(created),
        'created-response': renderResponse(created),
        'other-request': renderRequest(other),
        'other-response': renderResponse(other),
        attempts: attempts
            .map(
                ({ status, json }, index) =>
                    `<li style="--i: ${index}"><span>${index + 1}ª</span><strong>${status}</strong><span>${escapeHtml(json.message)}</span></li>`,
            )
            .join('\n'),
        'limit-response': renderResponse(limited),
        struck: `${sid}<i aria-hidden="true">${sid}</i>`,
        'logout-steps': [
            renderStep('Antes', before),
            renderStep('Saída', logout),
            renderStep('Mesmo cookie', after),
        ].join('\n'),
        'password-steps': [
            renderStep('Celular', changed),
            renderStep('Celular', kept),
            renderStep('Notebook', dropped),
        ].join('\n'),
        google: `${renderRequest(google)}\n\n${renderResponse(google)}`,
        meta: `Gravado em ${today} no commit ${RECORDED_SHA.slice(0, 7)}, <a href="https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}">nesta execução do GitHub Actions</a>.`,
    };
}

const blockPattern = /<!-- rec:([\w-]+) -->([\s\S]*?)<!-- \/rec -->/g;

const maskVariable = (text) =>
    text
        .replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, 'UUID')
        .replace(/\b[\da-f]{64}\b/g, 'HASH')
        .replace(/(?<![\w-])[\w-]{43}(?![\w-])/g, 'SID')
        .replace(/Expires=[^;]+/g, 'Expires=DATA')
        .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'DATA')
        .replace(/Retry-After: \d+/g, 'Retry-After: SEGUNDOS');

const blocks = await record();
const current = await readFile(page, 'utf8');
const used = new Set();
const changed = new Set();

const next = current.replace(blockPattern, (_match, name, content) => {
    assert.ok(name in blocks, `bloco sem gravação: ${name}`);
    const value = String(blocks[name]);
    used.add(name);

    if (name !== 'meta' && maskVariable(content) !== maskVariable(value)) {
        changed.add(name);
    }

    return `<!-- rec:${name} -->${value}<!-- /rec -->`;
});

assert.deepEqual(
    Object.keys(blocks).filter((name) => !used.has(name)),
    [],
    'gravação sem bloco na página',
);

await writeFile(page, next);
console.log(`${used.size} blocos gravados; diferentes da página: ${[...changed].join(', ') || 'nenhum'}`);

if (process.argv.includes('--check') && changed.size > 0) {
    process.exitCode = 1;
}
