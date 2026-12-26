export interface ISessionRepository {
    createSession(tokenHash: string, idUser: string, expiresAt: Date): Promise<void>;
    findIdUserByTokenHash(tokenHash: string): Promise<string | undefined>;
    deleteByTokenHash(tokenHash: string): Promise<void>;
    deleteExpiredByIdUser(idUser: string): Promise<void>;
}
