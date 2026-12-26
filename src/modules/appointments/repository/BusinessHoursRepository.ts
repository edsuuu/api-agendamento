import { Transaction } from 'sequelize';

import { BusinessHoursEntity } from '../entities/BusinessHoursEntity';
import { IBusinessHoursRepository } from '../interfaces/IBusinessHoursRepository';
import { IBusinessPeriod } from '../interfaces/IBusinessPeriod';

export class BusinessHoursRepository implements IBusinessHoursRepository {
    public constructor(private readonly businessHoursEntity = BusinessHoursEntity) {}

    public async getPeriods(
        business_id: string,
        transaction?: Transaction,
    ): Promise<IBusinessPeriod[]> {
        const rows = await this.businessHoursEntity.findAll({
            where: { business_id },
            order: ['weekday', 'opens_at'],
            transaction,
        });

        return rows.map(({ dataValues: { weekday, opens_at, closes_at } }) => ({
            weekday,
            opens_at: opens_at.slice(0, 5),
            closes_at: closes_at.slice(0, 5),
        }));
    }

    public async replacePeriods(
        business_id: string,
        periods: IBusinessPeriod[],
        transaction: Transaction,
    ): Promise<void> {
        await this.businessHoursEntity.destroy({ where: { business_id }, transaction });
        await this.businessHoursEntity.bulkCreate(
            periods.map(({ weekday, opens_at, closes_at }) => ({
                business_id,
                weekday,
                opens_at,
                closes_at,
            })),
            { transaction },
        );
    }
}
