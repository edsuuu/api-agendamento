import { Request, Response, NextFunction } from 'express';

import { ResponseHandler } from '../config/ResponseHTTP/ResponseHTTP';
import { SessionRepository } from '../modules/auth/repository/SessionRepository';
import { AuthService } from '../modules/auth/services/AuthService';
import { BusinessRepository } from '../modules/business/repository/BusinessRepository';
import { UserRepository } from '../modules/users/repository/UserRepository';

import { CsrfProtection } from './CsrfProtection';

const authService = new AuthService(
    new UserRepository(),
    new BusinessRepository(),
    new SessionRepository(),
);

export default async (
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<Response | void> => {
    try {
        const session = await authService.getSession(req.cookies.sid);

        if (!session) {
            return ResponseHandler.error(res, 401, 'Usuário não autenticado.');
        }

        if (!CsrfProtection.hasValidToken(req, session.csrfToken)) {
            return ResponseHandler.error(res, 403, 'Token de CSRF ausente ou inválido.');
        }

        const { id, businessId, permission } = session.user;

        res.locals.user = { id, businessId, permission };
        res.locals.session = session;

        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Pragma', 'no-cache');

        return next();
    } catch (error) {
        return next(error);
    }
};
