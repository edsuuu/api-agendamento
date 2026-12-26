import { Op } from 'sequelize';

import { SessionEntity } from '../entities/SessionEntity';
import { ISessionRepository } from '../interfaces/ISessionRepository';

export class SessionRepository implements ISessionRepository {
    public constructor(private readonly sessionEntity = SessionEntity) {}

    public async createSession(tokenHash: string, idUser: string, expiresAt: Date): Promise<void> {
        await this.sessionEntity.create({
            token_hash: tokenHash,
            user_id: idUser,
            expires_at: expiresAt,
        });
    }

    public async findIdUserByTokenHash(tokenHash: string): Promise<string | undefined> {
        const session = await this.sessionEntity.findOne({
            where: { token_hash: tokenHash, expires_at: { [Op.gt]: new Date() } },
        });

        return session?.dataValues.user_id;
    }

    public async deleteByTokenHash(tokenHash: string): Promise<void> {
        await this.sessionEntity.destroy({ where: { token_hash: tokenHash } });
    }

    public async deleteExpiredByIdUser(idUser: string): Promise<void> {
        await this.sessionEntity.destroy({
            where: { user_id: idUser, expires_at: { [Op.lte]: new Date() } },
        });
    }
}
