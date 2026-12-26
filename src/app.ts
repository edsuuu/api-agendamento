import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express, { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import passport from 'passport';

import { CorsConfig } from './config/cors/CorsConfig';
import { sequelizeConnection } from './config/db/database';
import { Logger } from './config/logger/Logger';
import { ResponseHandler } from './config/ResponseHTTP/ResponseHTTP';
import { CsrfProtection } from './middleware/CsrfProtection';
import { Routers } from './routers';
import { IApp } from './types/IApp';
import { LogLevel } from './types/LogLevel';

dotenv.config();

const whitelistUrlPermitted: string[] = [
    process.env.WHITELIST1 as string,
    process.env.WHITELIST2 as string,
    process.env.WHITELIST3 as string,
];

export class App extends Logger implements IApp {
    public app: Express;
    private corsConfig: CorsConfig;
    private csrfProtection: CsrfProtection;

    public constructor(private readonly router = new Routers()) {
        super();

        if (!process.env.SESSION_SECRET) {
            throw new Error('Está faltando a variável de ambiente SESSION_SECRET');
        }

        this.corsConfig = new CorsConfig(whitelistUrlPermitted);
        this.csrfProtection = new CsrfProtection(whitelistUrlPermitted);
        this.connectionDatabase();
        this.app = express();
        this.middlewares();
    }

    private middlewares(): void {
        const trustProxy = process.env.TRUST_PROXY;

        if (trustProxy) {
            this.app.set('trust proxy', Number(trustProxy) || trustProxy);
        }

        this.app.use(helmet());
        this.app.use((req, res, next) => this.csrfProtection.checkOrigin(req, res, next));
        this.app.use(this.corsConfig.getCorsMiddleware());
        this.app.use(morgan('dev'));
        this.app.use(express.urlencoded({ extended: true }));
        this.app.use(express.json());
        this.app.use(cookieParser());
        this.app.use(passport.initialize());
        this.app.use(this.router.getRouter());
        this.app.use((_req, res) => ResponseHandler.error(res, 404, 'Rota não encontrada.'));
        this.app.use(this.handleError.bind(this));
    }

    // O Express só reconhece o tratador de erro pelos quatro parâmetros.
    private handleError(
        error: Error & { status?: number },
        _req: Request,
        res: Response,
        next: NextFunction,
    ): Response | void {
        if (res.headersSent) {
            return next(error);
        }

        if (error.status && error.status < 500) {
            return ResponseHandler.error(res, error.status, 'Requisição inválida.');
        }

        this.log(`[server]: ${error.stack}`, LogLevel.ERROR);
        return ResponseHandler.error(res, 500);
    }

    private async connectionDatabase(): Promise<void> {
        try {
            await sequelizeConnection.authenticate();
            console.log('\x1b[42m\x1b[30m%s\x1b[0m', '[server]: Connection database success.');
            this.log('[server]: Connection database success.', LogLevel.INFO);
        } catch (err) {
            console.error(
                '\x1b[41m\x1b[30m\x1b[1m%s\x1b[0m',
                '[server]: Error connecting database.',
                err,
            );
            this.log('[server]: Error connecting database.', LogLevel.ERROR);
        }
    }

    public server(port: number): void {
        this.app.listen(port, () => {
            console.log(
                '\x1b[42m\x1b[30m%s\x1b[0m',
                `[server]: Server is running in http://localhost:${port}/api/v1`,
            );
        });

        this.log('[server]: Servidor Iniciado.', LogLevel.INFO);
    }
}
