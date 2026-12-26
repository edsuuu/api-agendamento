import { UniqueConstraintError } from 'sequelize';

import { emitConsole } from '../../../utils/ConsoleDevelopment';
import { SegmentsEntity } from '../entities/SegmentsEntity';
import { ISegmentRepository } from '../intefaces/ISegmentRepository';

export class SegmentsRepository implements ISegmentRepository {
    public constructor(private readonly segmentsEntity = SegmentsEntity) {}

    public async createSegment(nameSegment: string): Promise<SegmentsEntity | Error> {
        try {
            const segment = await this.segmentsEntity.create({
                name: nameSegment,
            });
            return segment;
        } catch (error) {
            if (error instanceof UniqueConstraintError) {
                return new Error('Já existe um segmento com esse nome');
            }

            emitConsole(error);
            throw new Error('Error criar segment');
        }
    }
    public async getAllSegments(): Promise<SegmentsEntity[] | Error> {
        try {
            const segments = await this.segmentsEntity.findAll();
            return segments;
        } catch (error) {
            emitConsole(error);
            throw new Error('Error buscar segmentos');
        }
    }

    public async getSegmentById(segmentId: string): Promise<SegmentsEntity | null> {
        try {
            return await this.segmentsEntity.findByPk(segmentId);
        } catch (error) {
            emitConsole(error);
            throw new Error('Error buscar segmento');
        }
    }
}
