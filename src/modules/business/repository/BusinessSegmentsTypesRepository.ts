import { Transaction } from 'sequelize';

import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { BusinessSegmentsTypesEntity } from '../entities/BusinessSegmentsTypes';
import { IBusinessSegmentsTypesRepository } from '../interface/IBusinessSegmentsTypesRepository';

export class BusinessSegmentsTypesRepository implements IBusinessSegmentsTypesRepository {
    public constructor(
        private readonly businessSegmentsTypesEntity = BusinessSegmentsTypesEntity,
    ) {}

    public async createBondBusinessSegmentsTypes(
        businessId: string,
        segmentTypeId: string,
        transaction?: Transaction,
    ): Promise<BusinessSegmentsTypesEntity | Error> {
        try {
            const dataBusinessAndSegment = await this.businessSegmentsTypesEntity.create(
                {
                    fk_business_id: businessId,
                    fk_segment_type_id: segmentTypeId,
                },
                { transaction },
            );

            return dataBusinessAndSegment;
        } catch (error) {
            emitConsole(error);
            throw new Error('Error ao criar relacionamento business segment');
        }
    }
}
