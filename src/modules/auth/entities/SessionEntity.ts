import { Model, DataTypes } from 'sequelize';

import { sequelizeConnection } from '../../../config/db/database';
import { UserEntity } from '../../users/entities/UserEntity';

class SessionEntity extends Model {}

SessionEntity.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        token_hash: {
            type: DataTypes.CHAR(64),
            allowNull: false,
            unique: true,
        },
        user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: UserEntity,
                key: 'id',
            },
        },
        expires_at: {
            type: DataTypes.DATE,
            allowNull: false,
        },
    },
    {
        tableName: 'sessions',
        sequelize: sequelizeConnection,
        underscored: true,
    },
);

export { SessionEntity };
