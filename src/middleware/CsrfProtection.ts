import { timingSafeEqual } from 'crypto';
import { NextFunction, Request, Response } from 'express';

import { ResponseHandler } from '../config/ResponseHTTP/ResponseHTTP';

const UNSAFE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

export class CsrfProtection {
    public constructor(private readonly whitelist: string[]) {}

    public checkOrigin(req: Request, res: Response, next: NextFunction): Response | void {
        const { origin } = req.headers;

        if (UNSAFE_METHODS.includes(req.method) && origin && !this.whitelist.includes(origin)) {
            return ResponseHandler.error(res, 403, 'Origem não permitida.');
        }

        return next();
    }

    public static hasValidToken(req: Request, csrfToken: string): boolean {
        if (!UNSAFE_METHODS.includes(req.method)) {
            return true;
        }

        const received = Buffer.from(req.get('X-CSRF-Token') ?? '');
        const expected = Buffer.from(csrfToken);

        return received.length === expected.length && timingSafeEqual(received, expected);
    }
}
