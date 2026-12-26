import { AppointmentStatus } from './EnumAppointmentStatus';

export interface INewAppointment {
    business_id: string;
    procedure_id: string;
    client_id: string | null;
    client_name: string;
    procedure_name: string;
    price: string;
    starts_on: string;
    starts_at: Date;
    ends_at: Date;
}

export interface IAppointmentChanges {
    status: AppointmentStatus;
    starts_on?: string;
    starts_at?: Date;
    ends_at?: Date;
}

export type IAppointmentScope = { client_id: string } | { business_id: string | null };

export interface IAppointmentUser {
    id: string;
    name: string;
    permission: string;
    businessId: string | null;
}

export interface IAppointmentFilters {
    from: string;
    to: string;
    page: number;
    perPage: number;
}
