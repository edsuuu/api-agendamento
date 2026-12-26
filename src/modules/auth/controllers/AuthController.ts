import { randomBytes } from 'crypto';
import { CookieOptions, NextFunction, Request, Response } from 'express';
import passport from 'passport';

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

            if (session instanceof Error) {
                return ResponseHandler.error(res, 401, session.message);
            }

            const { user, pending, csrfToken } = session;
            this.setSessionCookie(res, session);

            return ResponseHandler.success(
                res,
                200,
                { user, pending, csrfToken },
                'Login feito com sucesso.',
            );
        } catch (error) {
            emitConsole(error);
            return ResponseHandler.error(res, 500);
        }
    }

    // O front abre auth/google?accountType=client ou accountType=business.
    public startGoogle(req: Request, res: Response, next: NextFunction): void {
        const state = randomBytes(32).toString('base64url');
        const accountType = String(req.query.accountType || 'client');

        res.cookie('google_state', `${state}.${accountType}`, {
            ...this.googleStateOptions(),
            maxAge: 10 * 60 * 1000,
        });

        passport.authenticate('google', { scope: ['profile', 'email'], state })(req, res, next);
    }

    public finishGoogle(req: Request, res: Response, next: NextFunction): Response | void {
        const [state, accountType] = String(req.cookies.google_state ?? '').split('.');

        res.clearCookie('google_state', this.googleStateOptions());

        if (!state || req.query.state !== state) {
            return ResponseHandler.error(res, 403, 'Login com Google expirado ou inválido.');
        }

        // Sem code, o passport começaria outra ida ao Google em vez de terminar esta.
        if (!req.query.code) {
            return this.redirectWithGoogleError(res);
        }

        passport.authenticate('google', { session: false }, (error: unknown, profile: unknown) =>
            this.authWithGoogle(req, res, accountType, error, profile),
        )(req, res, next);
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

    private async authWithGoogle(
        req: Request,
        res: Response,
        accountType: string,
        googleError: unknown,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        profile: any,
    ): Promise<void> {
        try {
            if (googleError || !profile) {
                throw googleError || new Error('O Google recusou o login');
            }

            const session = await this.authService.authWithGoogle(
                profile._raw,
                accountType,
                req.cookies.sid,
            );

            if (session instanceof Error) {
                throw session;
            }

            this.setSessionCookie(res, session);
            res.redirect(process.env.FRONTEND_URL as string);
        } catch (error) {
            emitConsole(error);
            this.redirectWithGoogleError(res);
        }
    }

    private setSessionCookie(res: Response, { token, maxAge }: INewSession): void {
        res.cookie('sid', token, { ...this.cookieOptions(), maxAge });
        res.setHeader('Cache-Control', 'no-store');
    }

    private redirectWithGoogleError(res: Response): void {
        const url = new URL(process.env.FRONTEND_URL as string);
        url.searchParams.set('erro', 'google');

        res.redirect(url.toString());
    }

    // Sempre lax: a volta do Google vem de outro site, e strict não mandaria o cookie.
    private googleStateOptions(): CookieOptions {
        return { ...this.cookieOptions(), path: '/api/v1/auth/google', sameSite: 'lax' };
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
