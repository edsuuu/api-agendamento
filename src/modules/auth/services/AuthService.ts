import bcrypt from 'bcrypt';
import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';

import { IBusinessRepository } from '../../business/interface/IBusinessRepository';
import { Permissions } from '../../users/interfaces/EnumPermissions';
import { IUser } from '../../users/interfaces/IUser';
import { IUserRepository } from '../../users/interfaces/IUserRepository';
import { IAuthService } from '../interfaces/IAuthService';
import { INewSession, ISession } from '../interfaces/ISession';
import { ISessionRepository } from '../interfaces/ISessionRepository';

const HOUR_IN_MS = 60 * 60 * 1000;

export class AuthService implements IAuthService {
    public constructor(
        private readonly userRepository: IUserRepository,
        private readonly businessRepository: IBusinessRepository,
        private readonly sessionRepository: ISessionRepository,
    ) {}

    public async auth(
        email: string,
        password: string,
        stay_connected: boolean,
        currentToken: unknown,
    ): Promise<INewSession | Error> {
        const user = await this.userRepository.getAllDataUser(email);

        if (!user) {
            return new Error('Email informado não existe.');
        }

        const isPasswordValid = await bcrypt.compare(password, String(user.password));

        if (!isPasswordValid) {
            return new Error('Senha inválida');
        }

        return this.createSession(user, stay_connected, currentToken);
    }

    public async authWithGoogle(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        profile: any,
        state: string,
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

        if (!['client', 'business'].includes(state)) {
            return new Error('Usuário não encontrado ou operação inválida');
        }

        const newUser = await this.userRepository.createUser(
            name,
            email,
            null,
            picture,
            null,
            randomUUID(),
            state === 'business' ? Permissions.Costumer : Permissions.Client,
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
        const businessId = await this.businessRepository.getIdBusinessWithIdUser(id);

        return {
            user: {
                id,
                name: String(user.name),
                permission: String(user.permission),
                businessId: businessId ?? null,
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
