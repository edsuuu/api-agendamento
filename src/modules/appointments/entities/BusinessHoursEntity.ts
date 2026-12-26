import { Model, DataTypes } from 'sequelize';

import { sequelizeConnection } from '../../../config/db/database';
import { BusinessEntity } from '../../business/entities/BusinessEntity';

class BusinessHoursEntity extends Model {}

BusinessHoursEntity.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        business_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: BusinessEntity,
                key: 'id',
            },
        },
        weekday: {
            type: DataTypes.TINYINT,
            allowNull: false,
        },
        opens_at: {
            type: DataTypes.TIME,
            allowNull: false,
        },
        closes_at: {
            type: DataTypes.TIME,
            allowNull: false,
        },
    },
    {
        tableName: 'business_hours',
        sequelize: sequelizeConnection,
        underscored: true,
    },
);

export { BusinessHoursEntity };
