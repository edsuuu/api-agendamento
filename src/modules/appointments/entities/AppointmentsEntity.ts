import { Model, DataTypes } from 'sequelize';

import { sequelizeConnection } from '../../../config/db/database';
import { BusinessEntity } from '../../business/entities/BusinessEntity';
import { ProceduresEntity } from '../../procedures/entities/ProceduresEntity';
import { UserEntity } from '../../users/entities/UserEntity';
import { AppointmentStatus } from '../interfaces/EnumAppointmentStatus';

class AppointmentsEntity extends Model {}

AppointmentsEntity.init(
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
        procedure_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: ProceduresEntity,
                key: 'id',
            },
        },
        client_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: UserEntity,
                key: 'id',
            },
        },
        client_name: {
            type: DataTypes.STRING(128),
            allowNull: false,
        },
        procedure_name: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },
        price: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
        },
        starts_on: {
            type: DataTypes.DATEONLY,
            allowNull: false,
        },
        starts_at: {
            type: DataTypes.DATE,
            allowNull: false,
        },
        ends_at: {
            type: DataTypes.DATE,
            allowNull: false,
        },
        status: {
            type: DataTypes.ENUM(...Object.values(AppointmentStatus)),
            allowNull: false,
            defaultValue: AppointmentStatus.Scheduled,
        },
    },
    {
        tableName: 'appointments',
        sequelize: sequelizeConnection,
        underscored: true,
    },
);

AppointmentsEntity.belongsTo(BusinessEntity, { foreignKey: 'business_id', as: 'business' });

export { AppointmentsEntity };
