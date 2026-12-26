import { sequelizeConnection } from '../../../config/db/database';
import { BusinessClock } from '../../../utils/BusinessClock';
import { IBusinessRepository } from '../../business/interface/IBusinessRepository';
import { IBusinessHoursRepository } from '../interfaces/IBusinessHoursRepository';
import { IBusinessHours, IBusinessHoursService } from '../interfaces/IBusinessHoursService';
import { IBusinessPeriod } from '../interfaces/IBusinessPeriod';

export class BusinessHoursService implements IBusinessHoursService {
    public constructor(
        private readonly businessHoursRepository: IBusinessHoursRepository,
        private readonly businessRepository: IBusinessRepository,
    ) {}

    public async getHours(idBusiness: string): Promise<IBusinessHours | null> {
        const business = await this.businessRepository.getBusinessById(idBusiness);

        if (!business) {
            return null;
        }

        return {
            time_zone: new BusinessClock(business.dataValues.state).timeZone,
            periods: await this.businessHoursRepository.getPeriods(idBusiness),
        };
    }

    // Trava o comércio: quem está marcando lê a semana inteira, a antiga ou a nova.
    public async replaceHours(
        idBusiness: string,
        periods: IBusinessPeriod[],
    ): Promise<IBusinessHours | null> {
        await sequelizeConnection.transaction(async (transaction) => {
            await this.businessRepository.lockBusiness(idBusiness, transaction);
            await this.businessHoursRepository.replacePeriods(idBusiness, periods, transaction);
        });

        return this.getHours(idBusiness);
    }
}
