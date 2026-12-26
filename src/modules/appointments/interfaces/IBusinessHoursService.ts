import { IBusinessPeriod } from './IBusinessPeriod';

export interface IBusinessHours {
    time_zone: string;
    periods: IBusinessPeriod[];
}

export interface IBusinessHoursService {
    getHours(idBusiness: string): Promise<IBusinessHours | null>;
    replaceHours(idBusiness: string, periods: IBusinessPeriod[]): Promise<IBusinessHours | null>;
}
