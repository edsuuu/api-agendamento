import { SegmentsEntity } from '../entities/SegmentsEntity';

export interface ISegmentRepository {
    createSegment(nameSegment: string): Promise<SegmentsEntity | Error>;
    getAllSegments(): Promise<SegmentsEntity[] | Error>;
    getSegmentById(segmentId: string): Promise<SegmentsEntity | null>;
}
