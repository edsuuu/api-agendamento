import { Transaction } from 'sequelize';

export interface ISessionRepository {
    createSession(tokenHash: string, idUser: string, expiresAt: Date): Promise<void>;
    findIdUserByTokenHash(tokenHash: string): Promise<string | undefined>;
    deleteByTokenHash(tokenHash: string): Promise<void>;
    deleteOthersByIdUser(
        idUser: string,
        currentTokenHash: string,
        transaction?: Transaction,
    ): Promise<void>;
    deleteExpiredByIdUser(idUser: string): Promise<void>;
}
