import { Transaction } from 'sequelize';

import { IBusinessPeriod } from './IBusinessPeriod';

export interface IBusinessHoursRepository {
    getPeriods(business_id: string, transaction?: Transaction): Promise<IBusinessPeriod[]>;
    replacePeriods(
        business_id: string,
        periods: IBusinessPeriod[],
        transaction: Transaction,
    ): Promise<void>;
}
