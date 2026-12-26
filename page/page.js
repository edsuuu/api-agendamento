const root = document.documentElement;

const observer = new IntersectionObserver(
    (entries) => {
        for (const { isIntersecting, target } of entries) {
            if (isIntersecting) {
                target.classList.add('is-in');
                observer.unobserve(target);
            }
        }
    },
    { rootMargin: '0px 0px -45% 0px' },
);

document.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));

const themeButton = document.querySelector('#theme');
const systemDark = matchMedia('(prefers-color-scheme: dark)');

function nextTheme() {
    const current = root.dataset.theme ?? (systemDark.matches ? 'dark' : 'light');

    return current === 'dark' ? 'light' : 'dark';
}

function labelTheme() {
    themeButton.textContent = nextTheme() === 'dark' ? 'Tema escuro' : 'Tema claro';
}

themeButton.addEventListener('click', () => {
    root.dataset.theme = nextTheme();
    labelTheme();

    try {
        localStorage.setItem('theme', root.dataset.theme);
    } catch {
        // Sem armazenamento, a escolha vale só para esta visita.
    }
});

systemDark.addEventListener('change', labelTheme);
labelTheme();

document.querySelector('#copy').addEventListener('click', async () => {
    const status = document.querySelector('#copy-status');
    const commands = [...document.querySelectorAll('#commands li > code')];

    try {
        await navigator.clipboard.writeText(commands.map((code) => code.textContent).join('\n'));
        status.textContent = 'Comandos copiados.';
    } catch {
        status.textContent = 'O navegador não deixou copiar. Selecione os comandos acima.';
    }
});
