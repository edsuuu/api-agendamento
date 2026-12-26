import { NextFunction, Request, Response } from 'express';

import { ResponseHandler } from '../config/ResponseHTTP/ResponseHTTP';

const WINDOW_IN_MS = 15 * 60 * 1000;
const MAX_BY_EMAIL = 5;
const MAX_BY_IP = 20;
const MAX_EMAIL_LENGTH = 254;

interface IAttempts {
    count: number;
    expiresAt: number;
}

// ponytail: contagem em memória. Vale para uma instância só e zera ao reiniciar;
// com mais de uma instância, passar para uma tabela ou para o Redis.
export class LoginRateLimiter {
    private readonly attempts = new Map<string, IAttempts>();

    // Conta na chegada e devolve se não foi falha: contar só depois da resposta deixaria
    // passar muitas tentativas enviadas ao mesmo tempo.
    public handle(req: Request, res: Response, next: NextFunction): Response | void {
        const email = String(req.body.email).trim().toLowerCase();

        if (email.length > MAX_EMAIL_LENGTH) {
            return ResponseHandler.error(res, 400, 'E-mail inválido.');
        }

        this.removeExpired();

        const ipKey = String(req.ip);
        const emailKey = `${ipKey} ${email}`;
        const blocked = [
            this.blockedUntil(ipKey, MAX_BY_IP),
            this.blockedUntil(emailKey, MAX_BY_EMAIL),
        ];
        const waitInSeconds = Math.ceil((Math.max(...blocked) - Date.now()) / 1000);

        if (waitInSeconds > 0) {
            res.setHeader('Retry-After', waitInSeconds);
            return ResponseHandler.error(
                res,
                429,
                `Muitas tentativas. Tente de novo em ${Math.ceil(waitInSeconds / 60)} min.`,
            );
        }

        this.increment(ipKey);
        this.increment(emailKey);

        res.on('finish', () => {
            if (res.statusCode === 401) {
                return;
            }

            this.decrement(ipKey);

            if (res.statusCode === 200) {
                this.attempts.delete(emailKey);
                return;
            }

            this.decrement(emailKey);
        });

        return next();
    }

    private blockedUntil(key: string, max: number): number {
        const attempts = this.attempts.get(key);

        return attempts && attempts.count >= max ? attempts.expiresAt : 0;
    }

    private increment(key: string): void {
        const attempts = this.attempts.get(key) ?? {
            count: 0,
            expiresAt: Date.now() + WINDOW_IN_MS,
        };

        attempts.count++;
        this.attempts.set(key, attempts);
    }

    private decrement(key: string): void {
        const attempts = this.attempts.get(key);

        if (!attempts) {
            return;
        }

        attempts.count--;

        if (attempts.count <= 0) {
            this.attempts.delete(key);
        }
    }

    private removeExpired(): void {
        for (const [key, { expiresAt }] of this.attempts) {
            if (expiresAt <= Date.now()) {
                this.attempts.delete(key);
            }
        }
    }
}
