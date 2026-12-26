import { UniqueConstraintError } from 'sequelize';

import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { SegmentsTypesEntity } from '../entities/SegmentsTypesEntity';
import { ISegmentsTypesRepository } from '../intefaces/ISegmentsTypesRepository';

export class SegmentsTypesRepository implements ISegmentsTypesRepository {
    public constructor(private readonly segmentsTypeEntity = SegmentsTypesEntity) {}

    public async createSegmentType(
        nameSegment: string,
        segment_id: string,
    ): Promise<SegmentsTypesEntity | Error> {
        try {
            const segmentType = await this.segmentsTypeEntity.create({
                name: nameSegment,
                segment_id: segment_id,
            });
            return segmentType;
        } catch (error) {
            if (error instanceof UniqueConstraintError) {
                return new Error('Já existe um tipo de segmento com esse nome');
            }

            emitConsole(error);
            throw new Error('Error criar segment type');
        }
    }

    public async verifySegmentTypeExists(segmentTypeId: string): Promise<boolean> {
        try {
            const segmentType = await this.segmentsTypeEntity.findByPk(segmentTypeId);
            return !!segmentType;
        } catch (error) {
            emitConsole(error);
            throw new Error('Error ao verificar segment type');
        }
    }

    public async getSegmentTypes(
        segment_id: string | undefined,
    ): Promise<SegmentsTypesEntity[] | Error> {
        try {
            const segmentTypes = await this.segmentsTypeEntity.findAll({
                where: segment_id ? { segment_id } : {},
            });
            return segmentTypes;
        } catch (error) {
            emitConsole(error);
            throw new Error('Error ao buscar segment types');
        }
    }

    public async getSegmentTypeById(segmentTypeId: string): Promise<SegmentsTypesEntity | null> {
        try {
            return await this.segmentsTypeEntity.findByPk(segmentTypeId);
        } catch (error) {
            emitConsole(error);
            throw new Error('Error ao buscar segment type');
        }
    }
}
