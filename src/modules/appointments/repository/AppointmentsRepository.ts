import { Op, Transaction } from 'sequelize';

import { BusinessEntity } from '../../business/entities/BusinessEntity';
import { AppointmentsEntity } from '../entities/AppointmentsEntity';
import { AppointmentStatus } from '../interfaces/EnumAppointmentStatus';
import {
    IAppointmentChanges,
    IAppointmentFilters,
    IAppointmentScope,
    INewAppointment,
} from '../interfaces/IAppointment';
import { IAppointmentsRepository } from '../interfaces/IAppointmentsRepository';

const business = { model: BusinessEntity, as: 'business', attributes: ['id', 'name', 'state'] };

export class AppointmentsRepository implements IAppointmentsRepository {
    public constructor(private readonly appointmentsEntity = AppointmentsEntity) {}

    public async createAppointment(
        data: INewAppointment,
        transaction: Transaction,
    ): Promise<string> {
        const { dataValues } = await this.appointmentsEntity.create({ ...data }, { transaction });

        return dataValues.id;
    }

    public async getAppointment(
        idAppointment: string,
        scope: IAppointmentScope,
        transaction?: Transaction,
    ): Promise<AppointmentsEntity | null> {
        return this.appointmentsEntity.findOne({
            where: { id: idAppointment, ...scope },
            include: business,
            transaction,
        });
    }

    public async getAppointments(
        scope: IAppointmentScope,
        { from, to, page, perPage }: IAppointmentFilters,
    ): Promise<{ rows: AppointmentsEntity[]; count: number }> {
        return this.appointmentsEntity.findAndCountAll({
            where: { ...scope, starts_on: { [Op.between]: [from, to] } },
            include: business,
            order: ['starts_at', 'id'],
            limit: perPage,
            offset: (page - 1) * perPage,
        });
    }

    public async getOccupied(
        business_id: string,
        from: Date,
        to: Date,
        ignoredId?: string,
        transaction?: Transaction,
    ): Promise<AppointmentsEntity[]> {
        return this.appointmentsEntity.findAll({
            where: {
                business_id,
                status: { [Op.notIn]: [AppointmentStatus.Canceled, AppointmentStatus.NoShow] },
                starts_at: { [Op.lt]: to },
                ends_at: { [Op.gt]: from },
                ...(ignoredId && { id: { [Op.ne]: ignoredId } }),
            },
            transaction,
        });
    }

    public async updateAppointment(
        idAppointment: string,
        changes: IAppointmentChanges,
        transaction: Transaction,
    ): Promise<void> {
        await this.appointmentsEntity.update(changes, {
            where: { id: idAppointment },
            transaction,
        });
    }
}
