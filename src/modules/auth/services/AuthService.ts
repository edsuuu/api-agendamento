import bcrypt from 'bcrypt';
import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';
import { Transaction } from 'sequelize';

import { IBusinessRepository } from '../../business/interface/IBusinessRepository';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { IUser } from '../../users/interfaces/IUser';
import { IUserRepository } from '../../users/interfaces/IUserRepository';
import { IAuthService } from '../interfaces/IAuthService';
import { INewSession, ISession } from '../interfaces/ISession';
import { ISessionRepository } from '../interfaces/ISessionRepository';

const HOUR_IN_MS = 60 * 60 * 1000;

const INVALID_LOGIN = 'E-mail ou senha inválidos';
const UNKNOWN_PASSWORD_HASH = '$2b$12$WCbfQ4Dje7SATojCtPZSZeS0U/Vt5sTKmoersXkSac97WSTDVd7dO';

export class AuthService implements IAuthService {
    public constructor(
        private readonly userRepository: IUserRepository,
        private readonly businessRepository: IBusinessRepository,
        private readonly sessionRepository: ISessionRepository,
    ) {}

    // Sem conta ou sem senha, compara com um hash que ninguém conhece: a resposta leva o mesmo tempo.
    public async auth(
        email: string,
        password: string,
        stay_connected: boolean,
        currentToken: unknown,
    ): Promise<INewSession | Error> {
        const user = await this.userRepository.getAllDataUser(email);
        const isPasswordValid = await bcrypt.compare(
            password,
            user?.password || UNKNOWN_PASSWORD_HASH,
        );

        if (!user?.password || !isPasswordValid) {
            return new Error(INVALID_LOGIN);
        }

        return this.createSession(user, stay_connected, currentToken);
    }

    public async authWithGoogle(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        profile: any,
        accountType: string,
        currentToken: unknown,
    ): Promise<INewSession | Error> {
        if (typeof profile === 'string') {
            profile = JSON.parse(profile);
        }

        const { name, picture, email } = profile;

        const existingUser = await this.userRepository.findByEmail(email);

        if (existingUser) {
            return this.createSession(existingUser, true, currentToken);
        }

        if (!['client', 'business'].includes(accountType)) {
            return new Error('Usuário não encontrado ou operação inválida');
        }

        const newUser = await this.userRepository.createUser(
            name,
            email,
            null,
            picture,
            null,
            randomUUID(),
            accountType === 'business' ? Permissions.Costumer : Permissions.Client,
        );

        if (newUser instanceof Error) {
            return newUser;
        }

        return this.createSession(newUser as IUser, true, currentToken);
    }

    public async getSession(token: unknown): Promise<ISession | null> {
        if (typeof token !== 'string' || token === '') {
            return null;
        }

        const idUser = await this.sessionRepository.findIdUserByTokenHash(this.hashToken(token));

        if (!idUser) {
            return null;
        }

        const user = await this.userRepository.getDataByUser(idUser);

        if (!user) {
            return null;
        }

        return this.buildSession(user, token);
    }

    public async logout(token: string): Promise<void> {
        await this.sessionRepository.deleteByTokenHash(this.hashToken(token));
    }

    public async logoutOthers(
        idUser: string,
        currentToken: string,
        transaction?: Transaction,
    ): Promise<void> {
        await this.sessionRepository.deleteOthersByIdUser(
            idUser,
            this.hashToken(currentToken),
            transaction,
        );
    }

    private async createSession(
        user: IUser,
        stay_connected: boolean,
        currentToken: unknown,
    ): Promise<INewSession> {
        const idUser = String(user.id);
        const token = randomBytes(32).toString('base64url');
        const hours = stay_connected ? 5 * 24 : Number(process.env.SESSION_TTL_HOURS) || 4;
        const maxAge = hours * HOUR_IN_MS;
        const session = await this.buildSession(user, token);

        await this.sessionRepository.createSession(
            this.hashToken(token),
            idUser,
            new Date(Date.now() + maxAge),
        );
        await this.sessionRepository.deleteExpiredByIdUser(idUser);

        if (typeof currentToken === 'string') {
            await this.logout(currentToken);
        }

        return { ...session, token, maxAge };
    }

    private async buildSession(user: IUser, token: string): Promise<ISession> {
        const id = String(user.id);
        const permission = String(user.permission);
        const businessId = await this.businessRepository.getIdBusinessWithIdUser(id);

        return {
            user: {
                id,
                name: String(user.name),
                permission,
                businessId: businessId ?? null,
            },
            pending: {
                password: !user.password,
                phone: !user.number_phone,
                business: permission === Permissions.Costumer && !businessId,
            },
            csrfToken: createHmac('sha256', process.env.SESSION_SECRET as string)
                .update(token)
                .digest('hex'),
        };
    }

    private hashToken(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }
}
