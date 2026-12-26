import { Router } from 'express';
import passport from 'passport';

import { configurePassport } from '../../../config/authProviders/passport';
import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { BusinessRepository } from '../../business/repository/BusinessRepository';
import { UserRepository } from '../../users/repository/UserRepository';
import { AuthController } from '../controllers/AuthController';
import { SessionRepository } from '../repository/SessionRepository';
import { AuthService } from '../services/AuthService';

const authRoute = Router();

const userRepository = new UserRepository();
const businessRepository = new BusinessRepository();

const sessionRepository = new SessionRepository();

const authService = new AuthService(userRepository, businessRepository, sessionRepository);

const authController = new AuthController(authService);

configurePassport();

authRoute.use('/google', (_req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID) {
        return ResponseHandler.error(res, 503, 'Login com Google não configurado.');
    }

    return next();
});

authRoute.get('/google', (req, res, next) => {
    const accountType = (req.query.accountType as string) || 'client';
    passport.authenticate('google', {
        scope: ['profile', 'email'],
        state: accountType,
    })(req, res, next);
});

authRoute.get('/google/callback', passport.authenticate('google', { session: false }), (req, res) =>
    authController.authWithGoogle(req, res),
);

authRoute.post('/', (req, res) => authController.auth(req, res));

authRoute.get('/session', AuthLoginRequired, (req, res) => authController.session(req, res));

authRoute.post('/logout', AuthLoginRequired, (req, res) => authController.logout(req, res));

export { authRoute };
