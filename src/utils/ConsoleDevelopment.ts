import { Logger } from '../config/logger/Logger';
import { LogLevel } from '../types/LogLevel';

const logger = new Logger();

// Em produção grava no Logger. Falha ao gravar (disco cheio, por exemplo) não pode impedir a
// resposta: quem chama está dentro de um catch.
export function emitConsole(error: unknown): void {
    if (process.env.NODE_ENV !== 'production') {
        console.error(error);
        return;
    }

    try {
        logger.log(describeError(error), LogLevel.ERROR);
    } catch (loggerError) {
        console.error(loggerError);
    }
}

// Do erro de banco vai só o código: a mensagem do MySQL repete valores do pedido, e o objeto do
// Sequelize carrega o SQL com os parâmetros.
function describeError(error: unknown): string {
    if (!(error instanceof Error)) {
        return `Erro fora do padrão (${typeof error})`;
    }

    const { parent } = error as Error & { parent?: { code?: string } };
    const frames = (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));

    return [`${error.name}: ${parent?.code ?? error.message}`, ...frames].join('\n');
}
