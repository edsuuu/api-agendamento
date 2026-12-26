import { Transaction } from 'sequelize';

import { INewSession, ISession } from './ISession';

export interface IAuthService {
    auth(
        email: string,
        password: string,
        stay_connected: boolean,
        currentToken: unknown,
    ): Promise<INewSession | Error>;
    authWithGoogle(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        profile: any,
        accountType: string,
        currentToken: unknown,
    ): Promise<INewSession | Error>;
    getSession(token: unknown): Promise<ISession | null>;
    logout(token: string): Promise<void>;
    logoutOthers(idUser: string, currentToken: string, transaction?: Transaction): Promise<void>;
}
