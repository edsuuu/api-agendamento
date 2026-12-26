import { Router } from 'express';

import { configurePassport } from '../../../config/authProviders/passport';
import { ResponseHandler } from '../../../config/ResponseHTTP/ResponseHTTP';
import AuthLoginRequired from '../../../middleware/AuthLoginRequired';
import { LoginRateLimiter } from '../../../middleware/LoginRateLimiter';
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

const loginRateLimiter = new LoginRateLimiter();

configurePassport();

authRoute.use('/google', (_req, res, next) => {
    const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, BASE_URL, FRONTEND_URL } = process.env;

    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !BASE_URL || !FRONTEND_URL) {
        return ResponseHandler.error(res, 503, 'Login com Google não configurado.');
    }

    return next();
});

authRoute.get('/google', (req, res, next) => authController.startGoogle(req, res, next));

authRoute.get('/google/callback', (req, res, next) => authController.finishGoogle(req, res, next));

authRoute.post(
    '/',
    (req, res, next) => loginRateLimiter.handle(req, res, next),
    (req, res) => authController.auth(req, res),
);

authRoute.get('/session', AuthLoginRequired, (req, res) => authController.session(req, res));

authRoute.post('/logout', AuthLoginRequired, (req, res) => authController.logout(req, res));

export { authRoute };
