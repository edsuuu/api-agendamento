import { SegmentsEntity } from '../entities/SegmentsEntity';
import { SegmentsTypesEntity } from '../entities/SegmentsTypesEntity';

export interface ISegmentsService {
    createSegment(name: string): Promise<SegmentsEntity | Error>;
    createSegmentType(name: string, segment_id: string): Promise<SegmentsTypesEntity | Error>;
    getAllSegments(): Promise<SegmentsEntity[] | Error>;
    getOneSegment(idSegment: string): Promise<SegmentsEntity | null>;
    getAllSegmentsTypes(segment_id: string | undefined): Promise<Error | SegmentsTypesEntity[]>;
    getOneSegmentType(idSegmentType: string): Promise<SegmentsTypesEntity | null>;
}
