import { AppointmentsEntity } from '../entities/AppointmentsEntity';

import { AppointmentStatus } from './EnumAppointmentStatus';
import { IAppointmentFilters, IAppointmentUser } from './IAppointment';

export interface IAppointmentsService {
    getSlots(idProcedure: string, date: string): Promise<string[]>;
    getAppointments(
        user: IAppointmentUser,
        filters: IAppointmentFilters,
    ): Promise<{ rows: AppointmentsEntity[]; count: number }>;
    createAppointment(
        user: IAppointmentUser,
        idProcedure: string,
        startsAt: Date,
        clientName: string,
    ): Promise<AppointmentsEntity>;
    reschedule(
        user: IAppointmentUser,
        idAppointment: string,
        startsAt: Date,
    ): Promise<AppointmentsEntity>;
    changeStatus(
        user: IAppointmentUser,
        idAppointment: string,
        status: AppointmentStatus,
    ): Promise<AppointmentsEntity>;
}
