import { Request, Response } from 'express';

export interface ISegmentController {
    createSegment(req: Request, res: Response): Promise<Response<string, Record<string, string>>>;
    createSegmentType(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>>;
    getAllSegments(
        req: Request,
        res: Response,
    ): Promise<Response<string[], Record<string, string>>>;
    getSegmentById(req: Request, res: Response): Promise<Response<string, Record<string, string>>>;

    getAllSegmentTypes(
        req: Request,
        res: Response,
    ): Promise<Response<string[], Record<string, string>>>;

    getSegmentTypeById(
        req: Request,
        res: Response,
    ): Promise<Response<string, Record<string, string>>>;
}
