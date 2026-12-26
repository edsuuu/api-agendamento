import { Transaction } from 'sequelize';

import { BusinessSegmentsTypesEntity } from '../entities/BusinessSegmentsTypes';

export interface IBusinessSegmentsTypesRepository {
    createBondBusinessSegmentsTypes(
        businessId: string,
        segmentTypeId: string,
        transaction?: Transaction,
    ): Promise<BusinessSegmentsTypesEntity | Error>;
}
