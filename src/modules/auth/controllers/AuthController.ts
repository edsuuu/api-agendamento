import { CookieOptions, Request, Response } from 'express';

import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { IAuthService } from '../interfaces/IAuthService';
import { INewSession } from '../interfaces/ISession';

export class AuthController {
    public constructor(private readonly authService: IAuthService) {}

    public async auth(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        const { email, password, stay_connected } = req.body;

        if (typeof email !== 'string' || typeof password !== 'string') {
            return ResponseHandler.error(res, 400, 'Informe o e-mail e a senha.');
        }

        try {
            const session = await this.authService.auth(
                email,
                password,
                Boolean(stay_connected),
                req.cookies.sid,
            );

            return this.respondWithSession(res, session);
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }

    // O front abre auth/google?accountType=client ou accountType=business, e o valor volta em state.
    public async authWithGoogle(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const { _raw } = req.user as any;

            const session = await this.authService.authWithGoogle(
                _raw,
                String(req.query.state),
                req.cookies.sid,
            );

            return this.respondWithSession(res, session);
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }

    public session(_req: Request, res: Response): Response<string, Record<string, string>> {
        return ResponseHandler.success(res, 200, res.locals.session, 'Sessão ativa.');
    }

    public async logout(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>> {
        try {
            await this.authService.logout(req.cookies.sid);
            res.clearCookie('sid', this.cookieOptions());

            return ResponseHandler.success(res, 200, null, 'Sessão encerrada.');
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }

    private respondWithSession(
        res: Response,
        session: INewSession | Error,
    ): Response<string, Record<string, string>> {
        if (session instanceof Error) {
            return ResponseHandler.error(res, 401, session.message);
        }

        const { token, maxAge, user, csrfToken } = session;

        res.cookie('sid', token, { ...this.cookieOptions(), maxAge });
        res.setHeader('Cache-Control', 'no-store');

        return ResponseHandler.success(res, 200, { user, csrfToken }, 'Login feito com sucesso.');
    }

    private cookieOptions(): CookieOptions {
        const sameSite = (process.env.COOKIE_SAMESITE || 'lax') as 'lax' | 'strict' | 'none';

        return {
            httpOnly: true,
            path: '/',
            sameSite,
            // O navegador recusa SameSite=None sem Secure.
            secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
        };
    }
}
