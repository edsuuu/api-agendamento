// Confere a página num navegador e guarda os prints em page-screens/.
// Uso: node scripts/page-check.mjs chromium|firefox|webkit
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

import playwright from 'playwright';

const engine = process.argv[2] ?? 'chromium';
const base = '/api-agendamento/';
const root = new URL('../page/', import.meta.url).pathname;
const shots = 'page-screens';
const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain',
};

const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    const file = normalize(path.replace(base, '/')).replace(/\/$/, '/index.html');

    try {
        assert.ok(path.startsWith(base));
        const content = await readFile(join(root, file));
        response.writeHead(200, { 'Content-Type': types[extname(file)] }).end(content);
    } catch {
        response.writeHead(404).end();
    }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}${base}`;

const browser = await playwright[engine].launch();
const problems = [];

async function check(name, run) {
    try {
        await run();
        console.log(`ok      ${name}`);
    } catch (error) {
        problems.push(name);
        console.log(`FALHOU  ${name}\n${error.message}`);
    }
}

async function open(options = {}, init) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    const noise = [];
    page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) {
            noise.push(message.text());
        }
    });
    page.on('pageerror', (error) => noise.push(error.message));
    page.on('request', (request) => {
        if (!request.url().startsWith(url)) {
            noise.push(`pedido de fora: ${request.url()}`);
        }
    });
    page.on('response', (response) => {
        if (response.status() >= 400) {
            noise.push(`${response.status()} ${response.url()}`);
        }
    });

    if (init) {
        await page.addInitScript(init);
    }

    await page.goto(url, { waitUntil: 'load' });

    if (options.javaScriptEnabled !== false) {
        await page.evaluate(() => document.fonts.ready);
    }

    return { context, page, noise };
}

async function scrollThrough(page) {
    const height = await page.evaluate(() => document.documentElement.scrollHeight);

    for (let top = 0; top < height; top += 400) {
        await page.evaluate((y) => window.scrollTo(0, y), top);
        await page.waitForTimeout(40);
    }

    await page.waitForTimeout(1400);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(100);
}

const hiddenParts = () =>
    [...document.querySelectorAll('main *')]
        .filter((element) => {
            const { opacity, clipPath } = getComputedStyle(element);

            return (
                !element.matches('input, legend') &&
                (opacity !== '1' || !/^none$|^inset\((0|-)/.test(clipPath) || /100%/.test(clipPath))
            );
        })
        .map((element) => element.className || element.tagName);

const lowContrast = () => {
    const parse = (color) => color.match(/[\d.]+/g).map(Number);
    const channel = (value) =>
        value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
    const luminance = ([red, green, blue]) =>
        0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
    const background = (element) => {
        for (let node = element; node; node = node.parentElement) {
            const color = parse(getComputedStyle(node).backgroundColor);

            if (color[3] !== 0) {
                return color;
            }
        }

        return [255, 255, 255];
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const failures = [];
    let measured = 0;

    while (walker.nextNode()) {
        const element = walker.currentNode.parentElement;

        if (
            !walker.currentNode.data.trim() ||
            element.closest('script, [aria-hidden]') ||
            element.getClientRects().length === 0
        ) {
            continue;
        }

        const pair = [parse(getComputedStyle(element).color), background(element)].map(luminance);
        const ratio = (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05);
        measured++;

        if (ratio < 4.5) {
            failures.push(`${ratio.toFixed(2)} ${walker.currentNode.data.trim().slice(0, 40)}`);
        }
    }

    return { failures, measured };
};

await mkdir(shots, { recursive: true });

for (const colorScheme of ['light', 'dark']) {
    for (const width of [320, 375, 768, 1024, 1440]) {
        const height = { 320: 812, 375: 812, 768: 1024, 1024: 768, 1440: 900 }[width];
        const { context, page, noise } = await open({ viewport: { width, height }, colorScheme });
        const name = `${engine}-${width}-${colorScheme}`;

        await check(`${name}: primeira tela, sem rolagem lateral, sem erro`, async () => {
            await page.waitForTimeout(1200);
            await page.screenshot({ path: `${shots}/${name}-fold.png` });
            await scrollThrough(page);
            const size = await page.evaluate(() => [
                document.documentElement.scrollWidth,
                window.innerWidth,
            ]);
            assert.ok(size[0] <= size[1], `scrollWidth ${size[0]} > ${size[1]}`);
            assert.deepEqual(await page.evaluate(() => (
                [...document.querySelectorAll('.bar, .bar > *, .attempts, .attempts li')]
                    .filter((element) => element.scrollWidth > element.clientWidth)
                    .map((element) => element.textContent.trim())
            )), [], 'texto maior que a caixa');
            assert.deepEqual(await page.evaluate(hiddenParts), []);
            await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
            assert.deepEqual(noise, []);
        });

        await check(`${name}: contraste AA`, async () => {
            for (const id of ['without-token', 'with-token']) {
                await page.locator(`#${id}`).check();
                await page.waitForTimeout(600);
                const { failures, measured } = await page.evaluate(lowContrast);
                assert.ok(measured > 300, `só ${measured} textos medidos`);
                assert.deepEqual(failures, []);
            }
        });

        await check(`${name}: numeral de status com 40% da largura`, async () => {
            const narrow = await page.evaluate(() =>
                [...document.querySelectorAll('.numeral')]
                    .filter((numeral) => numeral.getClientRects().length > 0)
                    .map((numeral) => [
                        numeral.textContent,
                        numeral.getBoundingClientRect().width / window.innerWidth,
                    ])
                    .filter(([, ratio]) => ratio < 0.4),
            );
            assert.deepEqual(narrow, []);
        });

        await check(`${name}: filtro com alvo de 44 px e POST /business sem quebra`, async () => {
            const labels = await page.locator('.filter label').evaluateAll((elements) =>
                elements.map((element) => element.getBoundingClientRect().toJSON()),
            );
            assert.ok(labels.every((label) => label.height >= 44), 'rótulo com menos de 44 px');

            if (width === 375) {
                assert.equal(new Set(labels.map((label) => Math.round(label.y))).size, 2, 'linhas do filtro');
            }

            const lines = await page
                .locator('#rotas p code', { hasText: 'POST /business' })
                .evaluate((element) => element.getClientRects().length);
            assert.equal(lines, 1, 'linhas de POST /business');
        });

        await page.locator('#with-token').check();
        await page.waitForTimeout(600);
        await page.locator('.csrf').screenshot({ path: `${shots}/${name}-csrf-201.png` });
        await page.locator('#who-admin').check();
        await page.waitForTimeout(200);
        await page.locator('#rotas').screenshot({ path: `${shots}/${name}-admin.png` });
        await context.close();
    }
}

await check('links e âncoras existem', async () => {
    const { context, page } = await open();
    const links = await page.evaluate(() =>
        [...document.querySelectorAll('[href], [src]')].map(
            (element) => element.getAttribute('href') ?? element.getAttribute('src'),
        ),
    );

    for (const link of links.filter((value) => !value.startsWith('http'))) {
        if (link.startsWith('#')) {
            assert.equal(await page.locator(`[id="${link.slice(1)}"]`).count(), 1, link);
        } else {
            assert.equal((await page.request.get(new URL(link, url).href)).status(), 200, link);
        }
    }

    await context.close();
});

await check('foco alcança os controles em ordem, com anel visível', async () => {
    const { context, page } = await open();
    const visited = [];

    for (let step = 0; step < 60; step++) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
            const element = document.activeElement;

            if (element === document.body) {
                return null;
            }

            const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(element);

            return {
                name: element.id || element.getAttribute('href'),
                ring: `${outlineStyle} ${outlineWidth}`,
                color: outlineColor,
            };
        });

        if (!focused || visited.some(({ name }) => name === focused.name && name === '#conteudo' && visited.length > 5)) {
            break;
        }

        assert.equal(focused.ring, 'solid 3px', focused.name);
        visited.push(focused);
    }

    const names = visited.map(({ name }) => name);
    console.log(`        ${names.join(' ')}`);
    const expected = ['#sessao', '#rotas', '#dados', '#limites', 'theme', 'without-token', 'who-all'];
    const positions = expected.map((name) => names.indexOf(name));
    assert.ok(!positions.includes(-1), `faltou: ${expected.filter((name) => !names.includes(name))}`);
    assert.deepEqual(positions, positions.toSorted((first, second) => first - second));
    assert.equal(visited.find(({ name }) => name === 'without-token').color, 'rgb(255, 255, 255)');

    await page.locator('#without-token').focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('#with-token').isChecked());
    await page.waitForTimeout(600);
    assert.match(
        await page.locator('#with-token').evaluate((input) => getComputedStyle(input).outlineStyle),
        /solid/,
    );
    await page.locator('.csrf').screenshot({ path: `${shots}/${engine}-focus.png` });
    await context.close();
});

await check('tema troca e fica guardado', async () => {
    const { context, page } = await open({ colorScheme: 'light' });
    const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(await ground(), 'rgb(243, 244, 241)');
    await page.locator('#theme').click();
    assert.equal(await ground(), 'rgb(13, 15, 18)');
    await page.reload();
    assert.equal(await ground(), 'rgb(13, 15, 18)');
    await context.close();
});

await check('sem JavaScript, tudo legível e os seletores funcionam', async () => {
    const { context, page } = await open({
        javaScriptEnabled: false,
        viewport: { width: 375, height: 812 },
    });
    const text = await page.locator('body').innerText();
    const routes = await page.locator('.routes [data-who] .path').allInnerTexts();
    const tables = await page.locator('.schema h3').allInnerTexts();

    for (const piece of ['200', '201', '401', '403', '404', '429', ...tables]) {
        assert.ok(text.includes(piece), piece);
    }

    assert.equal(routes.length, 29);
    assert.equal(tables.length, 10);
    assert.ok(text.includes('Agendamento não tem tabela nem rota'));
    assert.ok(text.includes('Planos e assinaturas têm tabela e nenhuma rota'));
    await page.screenshot({ path: `${shots}/${engine}-375-nojs.png`, fullPage: true });
    await page.locator('#with-token').check();
    assert.ok(await page.locator('.numeral.with').isVisible());
    assert.ok(!(await page.locator('.numeral.without').isVisible()));
    await page.locator('#who-admin').check();
    assert.equal(await page.locator('.routes [data-who]:visible').count(), 3);
    await context.close();
});

await check('movimento reduzido: sem animação e nada escondido', async () => {
    const { context, page } = await open({ reducedMotion: 'reduce' });
    const hidden = await page.evaluate(hiddenParts);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    assert.deepEqual(hidden, []);
    await page.screenshot({ path: `${shots}/${engine}-1440-reduced.png`, fullPage: true });
    await context.close();
});

await check('parada, a página não pede quadros', async () => {
    const { context, page } = await open({}, () => {
        const original = window.requestAnimationFrame.bind(window);
        window.frames_asked = 0;
        window.requestAnimationFrame = (callback) => {
            window.frames_asked++;

            return original(callback);
        };
    });
    await page.waitForTimeout(1500);
    const before = await page.evaluate(() => window.frames_asked);
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(() => window.frames_asked), before);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await context.close();
});

await check('nenhum caminho de máquina nem e-mail real em page/', async () => {
    const files = await readdir(root, { recursive: true });

    for (const file of files.filter((name) => /\.(html|css|js|svg)$/.test(name))) {
        const content = await readFile(join(root, file), 'utf8');
        assert.ok(!content.includes('/Users/'), file);
        const emails = content.match(/[\w.+-]+@[\w-]+\.\w[\w.]*/g) ?? [];
        assert.deepEqual(emails.filter((email) => !email.endsWith('@example.com')), [], file);
    }
});

await browser.close();
server.close();
console.log(problems.length === 0 ? 'Tudo certo.' : `${problems.length} falha(s).`);
process.exitCode = problems.length === 0 ? 0 : 1;
