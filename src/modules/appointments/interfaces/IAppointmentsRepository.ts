import { Transaction } from 'sequelize';

import { AppointmentsEntity } from '../entities/AppointmentsEntity';

import {
    IAppointmentChanges,
    IAppointmentFilters,
    IAppointmentScope,
    INewAppointment,
} from './IAppointment';

export interface IAppointmentsRepository {
    createAppointment(data: INewAppointment, transaction: Transaction): Promise<string>;
    getAppointment(
        idAppointment: string,
        scope: IAppointmentScope,
        transaction?: Transaction,
    ): Promise<AppointmentsEntity | null>;
    getAppointments(
        scope: IAppointmentScope,
        filters: IAppointmentFilters,
    ): Promise<{ rows: AppointmentsEntity[]; count: number }>;
    getOccupied(
        business_id: string,
        from: Date,
        to: Date,
        ignoredId?: string,
        transaction?: Transaction,
    ): Promise<AppointmentsEntity[]>;
    updateAppointment(
        idAppointment: string,
        changes: IAppointmentChanges,
        transaction: Transaction,
    ): Promise<void>;
}
