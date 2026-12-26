import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';

import { emitConsole } from '../../utils/ConsoleDevelopment';

export const configurePassport = (): void => {
    if (!process.env.GOOGLE_CLIENT_ID) {
        return;
    }

    passport.use(
        new GoogleStrategy(
            {
                clientID: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
                callbackURL: `${process.env.BASE_URL}/api/v1/auth/google/callback`,
            },
            async (_accessToken, _refreshToken, profile, done) => {
                try {
                    // retorna o perfil e pega na controller é importado na router de auth
                    return done(null, profile);
                } catch (error) {
                    emitConsole(error);
                    return done(error, undefined);
                }
            },
        ),
    );
};
